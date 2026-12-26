/**
 * Custom next/image loader.
 *
 * Next's built-in optimizer (`/_next/image`) is a no-op on Cloudflare Workers
 * without the Images binding — it was returning every source file untouched,
 * so a 2.3MB product PNG was served at 2.3MB no matter what width was asked
 * for. This loader skips that endpoint entirely:
 *
 *   - Cloudinary already hosts the product photos and resizes on the fly, so
 *     the transformation goes straight into the URL and Cloudflare never
 *     touches the bytes.
 *   - The handful of images we ship ourselves are pre-rendered to WebP at
 *     build time by scripts/optimize-images.js, and the request is mapped to
 *     the smallest variant that covers the requested width.
 *
 * Anything else is passed through unchanged.
 */

type ImageLoaderArgs = {
  src: string;
  width: number;
  quality?: number;
};

const CLOUDINARY_UPLOAD = "/image/upload/";

// Keep in step with SOURCES in scripts/optimize-images.js.
//
// These keys are identifiers, not files that have to exist under public/.
// Every one of them is rewritten to an /images/optimized/... variant before
// it reaches the browser, which is why both sources live in assets/ while
// the components still refer to them by these paths. Nothing is served from
// public/images/home-image.png or logo.png, and nothing ever was.
const LOCAL_VARIANTS: Record<string, number[]> = {
  "/images/home-image.png": [640, 960, 1280, 1920],
  "/images/logo.png": [64, 128, 256],
};

// Customer screenshots are handled by prefix rather than by name: there are
// 28 of them and the list grows, so naming each one here would go stale the
// first time somebody adds a screenshot. Keep in step with
// TESTIMONIAL_WIDTHS in scripts/optimize-images.js.
const TESTIMONIALS_PREFIX = "/images/testimonials/";
const TESTIMONIAL_VARIANTS = [320, 384, 576];

export default function elarenzaImageLoader({ src, width, quality }: ImageLoaderArgs): string {
  if (src.includes("res.cloudinary.com") && src.includes(CLOUDINARY_UPLOAD)) {
    const [base, rest] = src.split(CLOUDINARY_UPLOAD);
    const transform = [
      "f_auto", // WebP/AVIF when the browser accepts it
      `q_${quality ?? "auto"}`,
      `w_${width}`,
      "c_limit", // never upscale past the original
    ].join(",");
    return `${base}${CLOUDINARY_UPLOAD}${transform}/${rest}`;
  }

  // These variants are cropped to the 3:4 the gallery grid draws, so they are
  // the right picture only there. The lightbox asks for the same file but is
  // marked unoptimized, which skips this loader entirely and loads the
  // uncropped original — the full message, at full height, which is the whole
  // point of opening it.
  //
  // Above the largest variant this falls through to the original rather than
  // clamping, so an unusually dense screen gets a sharp thumbnail instead of
  // a stretched one.
  if (src.startsWith(TESTIMONIALS_PREFIX)) {
    const chosen = TESTIMONIAL_VARIANTS.find((v) => v >= width);
    if (!chosen) return src;
    const name = src.slice(TESTIMONIALS_PREFIX.length).replace(/\.[^.]+$/, "");
    return `/images/optimized/testimonials/${name}-${chosen}.webp`;
  }

  const variants = LOCAL_VARIANTS[src];
  if (variants) {
    const chosen = variants.find((v) => v >= width) ?? variants[variants.length - 1];
    const name = src.slice("/images/".length).replace(/\.[^.]+$/, "");
    return `/images/optimized/${name}-${chosen}.webp`;
  }

  return src;
}
