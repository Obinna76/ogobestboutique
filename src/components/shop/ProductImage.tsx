import Image from "next/image";

interface ProductImageProps {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}

// Catalog files are written by scripts/process-catalog-images.ts as
// /images/catalog/<name>-<400|800|1200>.jpg, with .avif and .webp twins.
const CATALOG_PATTERN = /^(\/images\/catalog\/.+)-(400|800|1200)\.jpg$/;

/**
 * Product photo that fills its (relatively positioned) parent.
 * Catalog files use <picture> so browsers get AVIF, then WebP, then JPG.
 * Anything else (Cloudinary, placeholders) goes through next/image.
 */
export function ProductImage({
  src,
  alt,
  sizes,
  priority = false,
  className = "object-cover",
}: ProductImageProps) {
  const match = src.match(CATALOG_PATTERN);
  if (!match) {
    return <Image src={src} alt={alt} fill priority={priority} sizes={sizes} className={className} />;
  }

  const base = match[1];
  const srcSet = (ext: string) =>
    [400, 800, 1200].map((w) => `${base}-${w}.${ext} ${w}w`).join(", ");

  return (
    <picture className="absolute inset-0 block h-full w-full">
      <source type="image/avif" srcSet={srcSet("avif")} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet("webp")} sizes={sizes} />
      <img
        src={`${base}-800.jpg`}
        srcSet={srcSet("jpg")}
        sizes={sizes}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={`h-full w-full ${className}`}
      />
    </picture>
  );
}
