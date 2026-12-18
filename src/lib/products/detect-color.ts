/**
 * Finds the main colour of the cloth in a photo, so the poster does not have to pick it.
 * The centre of the photo is the cloth; the edges are treated as background and ignored.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface NamedColor {
  name: string;
  colorHex: string;
}

const SAMPLE_SIZE = 64;
const EDGE = 4;
/** Colour difference below which a pixel counts as background. */
const BACKGROUND_DELTA = 12;
/** Share of the sampled pixels that must be cloth for a colour to be trusted. */
const MIN_CLOTH_SHARE = 0.05;

export function hexToRgb(hex: string): Rgb {
  const value = hex.replace("#", "");
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

/** sRGB to CIELAB, so distances match how far apart colours look to the eye. */
function toLab({ r, g, b }: Rgb): [number, number, number] {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const R = lin(r);
  const G = lin(g);
  const B = lin(b);
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function labDistance(a: Rgb, b: Rgb): number {
  const [l1, a1, b1] = toLab(a);
  const [l2, a2, b2] = toLab(b);
  return Math.sqrt((l1 - l2) ** 2 + (a1 - a2) ** 2 + (b1 - b2) ** 2);
}

/** The preset colour closest to the given colour. */
export function nearestColor(rgb: Rgb, options: NamedColor[]): NamedColor | null {
  let best: NamedColor | null = null;
  let bestDistance = Infinity;
  for (const option of options) {
    const distance = labDistance(rgb, hexToRgb(option.colorHex));
    if (distance < bestDistance) {
      best = option;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * The most common cloth colour among the pixels: background and near-white pixels are dropped,
 * the rest are grouped into colour buckets, and the average of the biggest bucket is returned.
 * Returns null when too little of the sample is cloth.
 */
export function dominantColor(centre: Rgb[], border: Rgb[]): Rgb | null {
  if (border.length === 0 || centre.length === 0) return null;
  const background = {
    r: border.reduce((s, p) => s + p.r, 0) / border.length,
    g: border.reduce((s, p) => s + p.g, 0) / border.length,
    b: border.reduce((s, p) => s + p.b, 0) / border.length,
  };

  const kept = centre.filter((p) => {
    if (labDistance(p, background) < BACKGROUND_DELTA) return false;
    const max = Math.max(p.r, p.g, p.b);
    const min = Math.min(p.r, p.g, p.b);
    const bright = (p.r + p.g + p.b) / 3 > 225;
    return !(bright && max - min < 18);
  });
  if (kept.length / centre.length < MIN_CLOTH_SHARE) return null;

  const buckets = new Map<string, Rgb[]>();
  for (const p of kept) {
    const key = [p.r, p.g, p.b].map((c) => Math.floor(c / 32)).join(",");
    const list = buckets.get(key);
    if (list) list.push(p);
    else buckets.set(key, [p]);
  }
  let biggest: Rgb[] = [];
  for (const list of buckets.values()) {
    if (list.length > biggest.length) biggest = list;
  }
  return {
    r: biggest.reduce((s, p) => s + p.r, 0) / biggest.length,
    g: biggest.reduce((s, p) => s + p.g, 0) / biggest.length,
    b: biggest.reduce((s, p) => s + p.b, 0) / biggest.length,
  };
}

/**
 * Reads the cloth colour from a local photo file and maps it to the closest option.
 * Reads the file in the browser, so nothing is uploaded for this. Returns null if the colour cannot be decided.
 */
export async function detectClothColor(file: File, options: NamedColor[]): Promise<NamedColor | null> {
  if (typeof document === "undefined" || !file.type.startsWith("image/")) return null;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    bitmap.close();
    return null;
  }
  ctx.drawImage(bitmap, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  bitmap.close();
  const data = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;

  const centre: Rgb[] = [];
  const border: Rgb[] = [];
  const inset = Math.round(SAMPLE_SIZE * 0.2);
  for (let y = 0; y < SAMPLE_SIZE; y += 1) {
    for (let x = 0; x < SAMPLE_SIZE; x += 1) {
      const i = (y * SAMPLE_SIZE + x) * 4;
      const pixel = { r: data[i], g: data[i + 1], b: data[i + 2] };
      const onEdge = x < EDGE || y < EDGE || x >= SAMPLE_SIZE - EDGE || y >= SAMPLE_SIZE - EDGE;
      if (onEdge) border.push(pixel);
      else if (x >= inset && x < SAMPLE_SIZE - inset && y >= inset && y < SAMPLE_SIZE - inset) centre.push(pixel);
    }
  }

  const cloth = dominantColor(centre, border);
  return cloth ? nearestColor(cloth, options) : null;
}
