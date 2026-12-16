"use client";

import { useEffect, useRef, useState } from "react";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { getClientAuth } from "@/lib/firebase/client";
import {
  SELFIE_CHALLENGE_LABELS,
  type SelfieChallenge,
  type SelfieSubmit,
} from "@/lib/business/selfie-schema";

// Must match the installed @mediapipe/tasks-vision version.
const WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

const MIN_FACE_WIDTH = 0.08; // share of the frame width between the eyes; below this the face is too far away
const CENTRED_YAW = 0.1;
const TURN_YAW = 0.22;
const BLINK_CLOSED = 0.6;
const BLINK_OPEN = 0.2;
const FRAME_WIDTH = 480;

type Phase = "loading" | "running" | "uploading" | "done" | "error";

/**
 * A live selfie: the camera opens, the person looks straight ahead, then does two random
 * challenges (blink, turn their head). Frames come from the live video only, and there is no
 * file picker. Each frame is uploaded as a private image, then `onCaptured` gets the nonce and frame ids.
 */
export function LiveSelfie({ onCaptured }: { onCaptured: (selfie: SelfieSubmit) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCapturedRef = useRef(onCaptured);
  useEffect(() => {
    onCapturedRef.current = onCaptured;
  });

  const [phase, setPhase] = useState<Phase>("loading");
  const [message, setMessage] = useState("Starting your camera…");
  const [challenges, setChallenges] = useState<SelfieChallenge[]>([]);
  const [step, setStep] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    let landmarker: FaceLandmarker | null = null;
    let raf = 0;

    const stop = () => {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((track) => track.stop());
      landmarker?.close();
    };

    (async () => {
      try {
        const token = await currentToken();
        const response = await fetch("/api/business/selfie/challenge", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await response.json().catch(() => ({}))) as {
          nonce?: string;
          challenges?: SelfieChallenge[];
          error?: string;
        };
        if (!response.ok || !data.nonce || !data.challenges) {
          throw new Error(data.error ?? "Could not start the selfie check.");
        }
        if (!active) return;
        const nonce = data.nonce;
        const queue = data.challenges;
        setChallenges(queue);

        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        const video = videoRef.current;
        if (!video || !active) return stop();
        video.srcObject = stream;
        await video.play().catch(() => undefined);

        const { FaceLandmarker: Landmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
        const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
        landmarker = await Landmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
          runningMode: "VIDEO",
          numFaces: 1,
          outputFaceBlendshapes: true,
        });
        if (!active) return stop();

        const frames: Array<Blob | null> = [];
        const encodes: Promise<void>[] = [];
        const capture = () => {
          const canvas = canvasRef.current;
          const current = videoRef.current;
          if (!canvas || !current) return;
          const scale = FRAME_WIDTH / (current.videoWidth || FRAME_WIDTH);
          canvas.width = FRAME_WIDTH;
          canvas.height = Math.round((current.videoHeight || 480) * scale);
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          ctx.drawImage(current, 0, 0, canvas.width, canvas.height);
          const slot = frames.length;
          frames.push(null);
          encodes.push(
            new Promise<void>((resolve) => {
              canvas.toBlob(
                (blob) => {
                  frames[slot] = blob;
                  resolve();
                },
                "image/jpeg",
                0.85,
              );
            }),
          );
        };

        let mode: "centre" | "challenge" | "finished" = "centre";
        let index = 0;
        let sawOpen = false;
        setPhase("running");
        setMessage("Look straight at the camera");

        const finish = async () => {
          mode = "finished";
          stop();
          setPhase("uploading");
          setMessage("Sending your selfie…");
          await Promise.all(encodes);
          const token2 = await currentToken();
          const publicIds: string[] = [];
          for (let i = 0; i < frames.length; i += 1) {
            const blob = frames[i];
            if (!blob) throw new Error("A frame did not capture. Try again.");
            publicIds.push(await uploadFrame(token2, nonce, i, blob));
          }
          if (!active) return;
          setPhase("done");
          setMessage("Selfie received");
          onCapturedRef.current({ nonce, frames: publicIds });
        };

        const tick = () => {
          if (!active || !landmarker || !videoRef.current) return;
          if (videoRef.current.readyState < 2) {
            raf = requestAnimationFrame(tick);
            return;
          }
          const result = landmarker.detectForVideo(videoRef.current, performance.now());
          const face = result.faceLandmarks.length === 1 ? result.faceLandmarks[0] : null;

          if (!face) {
            setMessage(result.faceLandmarks.length > 1 ? "Only one face, please" : "Look at the camera");
          } else {
            const nose = face[1];
            const leftEye = face[33];
            const rightEye = face[263];
            const width = Math.abs(rightEye.x - leftEye.x);
            const yaw = width > 0 ? (nose.x - (leftEye.x + rightEye.x) / 2) / width : 0;

            if (width < MIN_FACE_WIDTH) {
              setMessage("Move a little closer");
            } else if (mode === "centre") {
              if (Math.abs(yaw) < CENTRED_YAW) {
                capture();
                mode = "challenge";
                setStep(0);
                setMessage(SELFIE_CHALLENGE_LABELS[queue[0]]);
              } else {
                setMessage("Look straight at the camera");
              }
            } else if (mode === "challenge") {
              const current = queue[index];
              let passed = false;
              if (current === "blink") {
                const scores = result.faceBlendshapes?.[0]?.categories ?? [];
                const left = scores.find((c) => c.categoryName === "eyeBlinkLeft")?.score ?? 0;
                const right = scores.find((c) => c.categoryName === "eyeBlinkRight")?.score ?? 0;
                if (left < BLINK_OPEN && right < BLINK_OPEN) sawOpen = true;
                passed = sawOpen && left > BLINK_CLOSED && right > BLINK_CLOSED;
              } else {
                passed = Math.abs(yaw) > TURN_YAW;
              }

              if (passed) {
                capture();
                index += 1;
                sawOpen = false;
                if (index >= queue.length) {
                  void finish().catch((err: unknown) => {
                    if (!active) return;
                    setPhase("error");
                    setMessage(err instanceof Error ? err.message : "Could not send your selfie.");
                  });
                  return;
                }
                setStep(index);
                setMessage(SELFIE_CHALLENGE_LABELS[queue[index]]);
              }
            }
          }
          if (mode !== "finished") raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch (err) {
        if (!active) return;
        setPhase("error");
        setMessage(cameraMessage(err));
        stop();
      }
    })();

    return () => {
      active = false;
      stop();
    };
  }, [attempt]);

  const total = challenges.length;

  return (
    <div className="space-y-4">
      <p className="text-xs text-[#4D4942]">
        Take a short live selfie with your camera. Your photo is kept private and is only used to check your application.
      </p>
      <div className="relative mx-auto aspect-[3/4] w-full max-w-xs overflow-hidden rounded-2xl bg-[#111111]">
        <video ref={videoRef} muted playsInline className="h-full w-full object-cover" style={{ transform: "scaleX(-1)" }} />
        <div className="pointer-events-none absolute inset-8 rounded-[50%] border-2 border-dashed border-white/70" />
      </div>
      <canvas ref={canvasRef} className="hidden" />
      <p className="text-center text-sm font-semibold text-[#111111]" role="status">
        {message}
      </p>
      {phase === "running" && total > 0 && (
        <p className="text-center text-[11px] text-[#6E6A63]">
          Step {Math.min(step + 1, total)} of {total}
        </p>
      )}
      {phase === "error" && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => setAttempt((a) => a + 1)}
            className="h-11 rounded-full border border-[#DED9D0] px-5 text-xs font-semibold text-[#111111] hover:border-[#111111]"
          >
            Try again
          </button>
        </div>
      )}
      {phase === "done" && <p className="text-center text-xs font-semibold text-emerald-700">Selfie received.</p>}
    </div>
  );
}

async function currentToken(): Promise<string> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please log in first.");
  return user.getIdToken();
}

/** Uploads one frame as a private (authenticated) image, using the server's signature. */
async function uploadFrame(token: string, nonce: string, index: number, blob: Blob): Promise<string> {
  const signResponse = await fetch(`/api/cloudinary/sign?purpose=selfie&name=${nonce}-${index}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!signResponse.ok) throw new Error("Could not send your selfie. Try again.");
  const sign = (await signResponse.json()) as {
    cloudName: string;
    apiKey: string;
    timestamp: number;
    publicId: string;
    type: string;
    signature: string;
  };

  const form = new FormData();
  form.append("file", blob, `selfie-${index}.jpg`);
  form.append("api_key", sign.apiKey);
  form.append("timestamp", String(sign.timestamp));
  form.append("public_id", sign.publicId);
  form.append("type", sign.type);
  form.append("signature", sign.signature);

  const upload = await fetch(`https://api.cloudinary.com/v1_1/${sign.cloudName}/image/upload`, {
    method: "POST",
    body: form,
  });
  const data = (await upload.json().catch(() => ({}))) as { public_id?: string };
  if (!upload.ok || !data.public_id) throw new Error("Could not send your selfie. Try again.");
  return data.public_id;
}

function cameraMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Allow camera access to continue. A selfie can only be taken with your camera.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No front camera found. A selfie needs a camera on this device.";
  }
  return err instanceof Error ? err.message : "The selfie check could not start. Try again.";
}
