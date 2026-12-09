/**
 * Re-processes product photos that live on Cloudinary: cut-out, catalog backdrop,
 * upload as a NEW asset, and point the product at it. Originals stay on Cloudinary.
 *
 * Dry run by default (reads only, prints the plan). Pass --apply to upload and
 * update Firestore. Every change is logged to assets/cloudinary-migration-log.json
 * with the old and new URLs, so it can be reversed.
 *
 * Usage:
 *   npm run images:cloudinary                 # dry run
 *   npm run images:cloudinary -- --apply      # upload + update products
 *   npm run images:cloudinary -- --only <productId>
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import sharp from "sharp";
import { composeMaster, cutOut, loadBackgroundModel } from "./lib/catalog-image";

const APPLY = process.argv.includes("--apply");
const ONLY = (() => {
  const i = process.argv.indexOf("--only");
  return i === -1 ? null : process.argv[i + 1];
})();

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const API_KEY = process.env.CLOUDINARY_API_KEY;
const API_SECRET = process.env.CLOUDINARY_API_SECRET;
const UPLOAD_FOLDER = "ogobest/catalog";
const PUBLIC_ID_PREFIX = "ogobest/catalog/";
const LOG_PATH = path.join(process.cwd(), "assets", "cloudinary-migration-log.json");

interface ProductImage {
  publicId: string;
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

interface LogEntry {
  productId: string;
  index: number;
  old: { publicId: string; url: string };
  new: { publicId: string; url: string };
  at: string;
}

function requireEnv(): void {
  const missing = [
    ["NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", CLOUD_NAME],
    ["CLOUDINARY_API_KEY", API_KEY],
    ["CLOUDINARY_API_SECRET", API_SECRET],
  ].filter(([, value]) => !value);
  if (missing.length > 0) {
    console.error(`Missing in .env: ${missing.map(([name]) => name).join(", ")}`);
    process.exit(1);
  }
}

function initAdmin() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.split("\n").join("\n");
  if (!projectId || !clientEmail || !privateKey) {
    console.error("Firebase Admin credentials are missing in .env.");
    process.exit(1);
  }
  if (getApps().length === 0) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
  return getFirestore();
}

/** Signed upload to Cloudinary (no SDK needed). Returns the new asset. */
async function uploadToCloudinary(jpeg: Buffer, publicId: string): Promise<{ public_id: string; secure_url: string; width: number; height: number }> {
  const timestamp = Math.floor(Date.now() / 1000);
  // Params must be sorted alphabetically and signed with the API secret.
  const toSign = `folder=${UPLOAD_FOLDER}&public_id=${publicId}&timestamp=${timestamp}`;
  const signature = createHash("sha1").update(toSign + API_SECRET).digest("hex");

  const body = new FormData();
  body.append("file", new Blob([new Uint8Array(jpeg)], { type: "image/jpeg" }), `${publicId}.jpg`);
  body.append("api_key", API_KEY as string);
  body.append("timestamp", String(timestamp));
  body.append("folder", UPLOAD_FOLDER);
  body.append("public_id", publicId);
  body.append("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: "POST",
    body,
  });
  if (!response.ok) throw new Error(`Cloudinary upload failed (${response.status}): ${await response.text()}`);
  return (await response.json()) as { public_id: string; secure_url: string; width: number; height: number };
}

async function processImage(
  session: Awaited<ReturnType<typeof loadBackgroundModel>>,
  source: ProductImage,
): Promise<Buffer> {
  const response = await fetch(source.url);
  if (!response.ok) throw new Error(`Download failed (${response.status}) for ${source.url}`);
  const input = await sharp(Buffer.from(await response.arrayBuffer())).toBuffer();
  const cut = await cutOut(session, input);
  if (cut.coverage < 0.05 || cut.coverage > 0.95) {
    console.log(`    weak cut-out? product covers ${(cut.coverage * 100).toFixed(1)}% of frame`);
  }
  const master = await composeMaster(cut);
  return sharp(master).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}

async function main() {
  requireEnv();
  const db = initAdmin();
  const snapshot = await db.collection("products").get();
  const products = snapshot.docs
    .map((d) => ({ id: d.id, data: d.data() as { name?: string; images?: ProductImage[] } }))
    .filter((p) => (ONLY ? p.id === ONLY : true));

  // Only Cloudinary photos that have not been processed yet.
  const plan = products.flatMap((p) =>
    (p.data.images ?? [])
      .map((img, index) => ({ productId: p.id, name: p.data.name ?? p.id, img, index }))
      .filter(({ img }) => img.url.includes("res.cloudinary.com") && !img.publicId.startsWith(PUBLIC_ID_PREFIX)),
  );

  console.log(`${APPLY ? "APPLY" : "DRY RUN"}: ${plan.length} image(s) across ${new Set(plan.map((x) => x.productId)).size} product(s).`);
  for (const item of plan) {
    console.log(`- ${item.name} [${item.productId}] image ${item.index + 1}: ${item.img.publicId}`);
  }
  if (!APPLY) {
    console.log("\nNothing changed. Re-run with --apply to upload and update products.");
    return;
  }

  const session = await loadBackgroundModel();
  const log: LogEntry[] = existsSync(LOG_PATH) ? JSON.parse(readFileSync(LOG_PATH, "utf8")) : [];
  mkdirSync(path.dirname(LOG_PATH), { recursive: true });

  for (const product of products) {
    const images = [...(product.data.images ?? [])];
    let changed = false;
    for (const { productId, index, img } of plan.filter((x) => x.productId === product.id)) {
      console.log(`Processing ${product.data.name ?? productId}, image ${index + 1}...`);
      const master = await processImage(session, img);
      const publicId = `${productId}-${index + 1}-${Date.now()}`;
      const uploaded = await uploadToCloudinary(master, publicId);
      const next: ProductImage = {
        publicId: uploaded.public_id,
        url: uploaded.secure_url,
        alt: img.alt,
        width: uploaded.width,
        height: uploaded.height,
      };
      images[index] = next;
      changed = true;
      log.push({
        productId,
        index,
        old: { publicId: img.publicId, url: img.url },
        new: { publicId: next.publicId, url: next.url },
        at: new Date().toISOString(),
      });
      writeFileSync(LOG_PATH, JSON.stringify(log, null, 2));
    }
    if (changed) {
      await db.collection("products").doc(product.id).update({ images });
      console.log(`Updated ${product.data.name ?? product.id}.`);
    }
  }
  console.log(`Done. Log: ${LOG_PATH}`);
}

main().catch((error) => {
  console.error("Cloudinary reprocessing failed:", error);
  process.exit(1);
});
