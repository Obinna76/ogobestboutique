const CLOUDINARY_UPLOAD_MARKER = "/image/upload/";

/**
 * A 1200 x 630 JPG for link previews (WhatsApp, Facebook, X). Tall posters are padded with a blurred
 * background rather than cropped, so the whole poster stays visible. Non-Cloudinary URLs are unchanged.
 */
export function socialImageUrl(url: string): string {
  if (!url.includes("res.cloudinary.com") || !url.includes(CLOUDINARY_UPLOAD_MARKER)) {
    return url;
  }
  const [before, after] = url.split(CLOUDINARY_UPLOAD_MARKER);
  if (after.startsWith("f_jpg")) return url;
  return `${before}${CLOUDINARY_UPLOAD_MARKER}f_jpg,q_auto,c_pad,b_auto,w_1200,h_630/${after}`;
}

/**
 * Adds Cloudinary delivery transforms (auto format, auto quality, width) to a
 * Cloudinary image URL. Non-Cloudinary URLs (local `/images/...` placeholders,
 * other hosts) are returned unchanged.
 */
export function optimizedImageUrl(url: string, width = 800): string {
  if (!url.includes("res.cloudinary.com") || !url.includes(CLOUDINARY_UPLOAD_MARKER)) {
    return url;
  }
  const [before, after] = url.split(CLOUDINARY_UPLOAD_MARKER);
  // Skip if transforms were already applied.
  if (after.startsWith("f_auto")) return url;
  return `${before}${CLOUDINARY_UPLOAD_MARKER}f_auto,q_auto,c_limit,w_${width}/${after}`;
}
