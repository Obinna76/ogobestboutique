/**
 * Catalog image pipeline for local product photos.
 *
 * 1. Copies each product photo to assets/originals/ (never overwrites).
 * 2. Removes the background (scripts/lib/catalog-image.ts).
 * 3. Places the product on the catalog backdrop (1200x1500, 4:5).
 * 4. Exports AVIF, WebP and JPG at 400, 800 and 1200 px to public/images/catalog/.
 * 5. Writes assets/contact-sheet.jpg for review.
 *
 * Usage:
 *   npm run images:catalog                    # all prod-*.jpg photos
 *   npm run images:catalog -- --only prod-loafer
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import {
  CANVAS_H,
  CANVAS_W,
  composeMaster,
  cutOut,
  exportSizes,
  loadBackgroundModel,
} from "./lib/catalog-image";

const ROOT = process.cwd();
const IMAGES_DIR = path.join(ROOT, "public", "images");
const OUT_DIR = path.join(IMAGES_DIR, "catalog");
const ORIGINALS_DIR = path.join(ROOT, "assets", "originals");
const SHEET_PATH = path.join(ROOT, "assets", "contact-sheet.jpg");

function parseOnly(): string[] | null {
  const index = process.argv.indexOf("--only");
  if (index === -1) return null;
  return (process.argv[index + 1] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

function listSources(): string[] {
  const only = parseOnly();
  const all = readdirSync(IMAGES_DIR).filter((f) => /^prod-.*\.jpg$/i.test(f));
  if (!only) return all;
  return all.filter((f) => only.some((name) => f.replace(/\.jpg$/i, "") === name));
}

function keepOriginal(file: string): void {
  mkdirSync(ORIGINALS_DIR, { recursive: true });
  const target = path.join(ORIGINALS_DIR, file);
  if (!existsSync(target)) copyFileSync(path.join(IMAGES_DIR, file), target);
}

async function writeContactSheet(masters: Buffer[]): Promise<void> {
  const thumbW = 300;
  const thumbH = 375;
  const gap = 20;
  const thumbs = await Promise.all(
    masters.map((m) => sharp(m).resize({ width: thumbW, height: thumbH }).png().toBuffer()),
  );
  const sheetW = masters.length * thumbW + (masters.length + 1) * gap;
  mkdirSync(path.dirname(SHEET_PATH), { recursive: true });
  await sharp({
    create: { width: sheetW, height: thumbH + gap * 2, channels: 3, background: "#FFFFFF" },
  })
    .composite(thumbs.map((input, i) => ({ input, left: gap + i * (thumbW + gap), top: gap })))
    .jpeg({ quality: 85 })
    .toFile(SHEET_PATH);
}

async function main() {
  const sources = listSources();
  if (sources.length === 0) {
    console.log("No matching product photos found.");
    return;
  }

  const session = await loadBackgroundModel();
  const masters: Buffer[] = [];
  const weak: string[] = [];
  for (const file of sources) {
    const name = file.replace(/\.jpg$/i, "");
    keepOriginal(file);
    const input = await sharp(path.join(IMAGES_DIR, file)).toBuffer();
    const cut = await cutOut(session, input);
    if (cut.coverage < 0.05 || cut.coverage > 0.95) {
      weak.push(`${file} (product covers ${(cut.coverage * 100).toFixed(1)}% of frame)`);
    }
    const master = await composeMaster(cut);
    masters.push(master);
    const written = await exportSizes(master, OUT_DIR, name);
    console.log(`${file}: wrote ${written.length} files`);
  }

  await writeContactSheet(masters);
  console.log(`Contact sheet: ${SHEET_PATH} (${CANVAS_W}x${CANVAS_H} masters)`);
  if (weak.length > 0) {
    console.log("\nReview these cut-outs by eye (possible weak results):");
    for (const line of weak) console.log(`  - ${line}`);
  } else {
    console.log("No weak cut-outs flagged.");
  }
}

main().catch((error) => {
  console.error("Catalog image processing failed:", error);
  process.exit(1);
});
