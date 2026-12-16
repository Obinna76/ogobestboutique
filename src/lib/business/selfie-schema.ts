import { z } from "zod";

/** Shared by the browser and the API. Every business account submits one live selfie. */
export const SELFIE_FRAME_COUNT = 3; // the starting face, then one frame per challenge

export const SELFIE_CHALLENGES = ["blink", "turn"] as const;
export type SelfieChallenge = (typeof SELFIE_CHALLENGES)[number];

export const SELFIE_CHALLENGE_LABELS: Record<SelfieChallenge, string> = {
  blink: "Blink your eyes",
  turn: "Turn your head to one side",
};

/** The selfie as submitted: a one-time nonce and the Cloudinary public ids of the frames. */
export const selfieSubmitSchema = z.object({
  nonce: z.string().uuid("The selfie check expired. Take it again."),
  frames: z
    .array(z.string().min(1).max(200))
    .length(SELFIE_FRAME_COUNT, "Take the selfie check again."),
});

export type SelfieSubmit = z.infer<typeof selfieSubmitSchema>;

/** What is stored on a business record once the selfie is accepted. Frames are private. */
export interface SelfieRecord {
  challenges: SelfieChallenge[];
  frames: string[];
  capturedAt: string;
}
