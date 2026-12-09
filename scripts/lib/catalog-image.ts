/**
 * Shared catalog image steps: background removal and backdrop composition.
 * Used by scripts/process-catalog-images.ts (local files) and
 * scripts/reprocess-cloudinary-images.ts (Cloudinary products).
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import * as ort from "onnxruntime-node";

const MODELS_DIR = path.join(process.cwd(), "assets", "models");
const MODEL_FILE = path.join(MODELS_DIR, "birefnet_lite.onnx");
const MODEL_URL = "https://huggingface.co/onnx-community/BiRefNet_lite/resolve/main/onnx/model.onnx";
const MODEL_SIZE = 1024;
const IMAGENET_MEAN = [0.485, 0.456, 0.406];
const IMAGENET_STD = [0.229, 0.224, 0.225];

// Backdrop spec from the approved plan page.
export const CANVAS_W = 1200;
export const CANVAS_H = 1500;
const BOX_W = Math.round(CANVAS_W * 0.7);
const BOX_H = Math.round(CANVAS_H * 0.68);
const BASE_Y = Math.round(CANVAS_H * 0.88);

export interface CutOut {
  png: Buffer;
  bbox: { left: number; top: number; width: number; height: number };
  coverage: number;
}

/** Loads the background model, downloading it on first use (about 220 MB). */
export async function loadBackgroundModel(): Promise<ort.InferenceSession> {
  if (!existsSync(MODEL_FILE)) {
    mkdirSync(MODELS_DIR, { recursive: true });
    console.log("Downloading background model (about 220 MB, first run only)...");
    const response = await fetch(MODEL_URL);
    if (!response.ok) throw new Error(`Model download failed (${response.status})`);
    writeFileSync(MODEL_FILE, Buffer.from(await response.arrayBuffer()));
  }
  return ort.InferenceSession.create(MODEL_FILE, { executionProviders: ["cpu"] });
}

/** Removes the background from an image buffer. Returns a transparent PNG and its bounds. */
export async function cutOut(session: ort.InferenceSession, input: Buffer): Promise<CutOut> {
  const { width: origW = 0, height: origH = 0 } = await sharp(input).metadata();

  // Model input: RGB, 1024x1024, ImageNet-normalised, NCHW.
  const rgb = await sharp(input).resize(MODEL_SIZE, MODEL_SIZE, { fit: "fill" }).removeAlpha().raw().toBuffer();
  const plane = MODEL_SIZE * MODEL_SIZE;
  const tensorData = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) {
      tensorData[c * plane + i] = (rgb[i * 3 + c] / 255 - IMAGENET_MEAN[c]) / IMAGENET_STD[c];
    }
  }

  const results = await session.run({
    [session.inputNames[0]]: new ort.Tensor("float32", tensorData, [1, 3, MODEL_SIZE, MODEL_SIZE]),
  });
  const raw = results[session.outputNames[0]].data as Float32Array;
  // The model returns logits. Squash to 0..1, then level the mask: drop faint haze, harden edges.
  const mask1024 = Buffer.alloc(plane);
  for (let i = 0; i < plane; i++) {
    const p = 1 / (1 + Math.exp(-raw[i]));
    const level = (p * 255 - 40) * (255 / (215 - 40));
    mask1024[i] = Math.max(0, Math.min(255, Math.round(level)));
  }

  // Scale the mask to the photo size and apply it as alpha.
  const mask = await sharp(mask1024, { raw: { width: MODEL_SIZE, height: MODEL_SIZE, channels: 1 } })
    .resize(origW, origH)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const rgba = await sharp(input).ensureAlpha().raw().toBuffer();
  let minX = origW;
  let minY = origH;
  let maxX = -1;
  let maxY = -1;
  let opaque = 0;
  for (let i = 0; i < origW * origH; i++) {
    rgba[i * 4 + 3] = mask[i];
    if (mask[i] > 128) {
      opaque++;
      const x = i % origW;
      const y = Math.floor(i / origW);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const png = await sharp(rgba, { raw: { width: origW, height: origH, channels: 4 } }).png().toBuffer();
  const bbox =
    maxX < 0
      ? { left: 0, top: 0, width: origW, height: origH }
      : { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
  return { png, bbox, coverage: opaque / (origW * origH) };
}

/** Places the cut-out on the catalog backdrop: fitted, centred, standing on the floor line. */
export async function composeMaster(cut: CutOut): Promise<Buffer> {
  const product = await sharp(cut.png)
    .extract(cut.bbox)
    .resize({ width: BOX_W, height: BOX_H, fit: "inside" })
    .png()
    .toBuffer();
  const { width: w = 0, height: h = 0 } = await sharp(product).metadata();
  const left = Math.round((CANVAS_W - w) / 2);
  const top = BASE_Y - h;

  const backdrop = `<svg width="${CANVAS_W}" height="${CANVAS_H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#EDE8DF"/>
        <stop offset="1" stop-color="#D9D1C3"/>
      </linearGradient>
      <filter id="b" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="10"/>
      </filter>
    </defs>
    <rect width="${CANVAS_W}" height="${CANVAS_H}" fill="url(#g)"/>
    <ellipse cx="${CANVAS_W / 2}" cy="${BASE_Y + 8}" rx="${Math.round(w * 0.42)}" ry="22"
      fill="#000" fill-opacity="0.14" filter="url(#b)"/>
  </svg>`;

  return sharp(Buffer.from(backdrop))
    .composite([{ input: product, left, top }])
    .png()
    .toBuffer();
}

export const EXPORT_SIZES = [400, 800, 1200];
export const EXPORT_FORMATS: { ext: "avif" | "webp" | "jpg"; apply: (s: sharp.Sharp) => sharp.Sharp }[] = [
  { ext: "avif", apply: (s) => s.avif({ quality: 50 }) },
  { ext: "webp", apply: (s) => s.webp({ quality: 80 }) },
  { ext: "jpg", apply: (s) => s.jpeg({ quality: 82, mozjpeg: true }) },
];

/** Writes AVIF, WebP and JPG at each export width. Returns the file paths written. */
export async function exportSizes(master: Buffer, outDir: string, name: string): Promise<string[]> {
  mkdirSync(outDir, { recursive: true });
  const written: string[] = [];
  for (const width of EXPORT_SIZES) {
    const resized = sharp(master).resize({ width, height: Math.round(width * 1.25) });
    for (const format of EXPORT_FORMATS) {
      const file = path.join(outDir, `${name}-${width}.${format.ext}`);
      await format.apply(resized.clone()).toFile(file);
      written.push(file);
    }
  }
  return written;
}
