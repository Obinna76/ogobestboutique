const CLOUDINARY_UPLOAD_MARKER = "/image/upload/";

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
