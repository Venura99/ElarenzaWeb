/**
 * Pre-renders the images we ship in public/images to WebP at the handful of
 * widths they are actually displayed at.
 *
 * These files are served straight from the CDN with no resizing step in front
 * of them, so whatever is on disk is what the customer downloads. The
 * originals are far larger than any slot they appear in — the header logo is
 * a 1536x1024 PNG rendered at 40px — and the variants here are what actually
 * gets served. The originals themselves are never fetched by anyone.
 *
 * Output is committed, so a deploy never depends on this having been re-run.
 * Re-run with `node scripts/optimize-images.js` after changing a source image,
 * and keep the widths in step with LOCAL_VARIANTS in src/lib/image-loader.ts.
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const ROOT = path.join(__dirname, "..");
const IMAGES = path.join(ROOT, "public", "images");
const ASSETS = path.join(ROOT, "assets");
const OUT = path.join(IMAGES, "optimized");

// `from` because the inputs no longer live in one place. A source that is
// only ever read by this script belongs in assets/, since everything under
// public/ is uploaded to the CDN and fetchable by whoever guesses the name —
// the hero is a 1.6MB PNG that no visitor has ever needed.
//
// logo.png stays in public/images despite being a build input too: the README
// tells whoever owns the site to drop their logo there, and three other
// scripts read it from that path.
const SOURCES = [
  { from: ASSETS, file: "home-image.png", widths: [640, 960, 1280, 1920], quality: 72 },
  { from: IMAGES, file: "logo.png", widths: [64, 128, 256], quality: 82 },
];

/**
 * The customer screenshots are a separate job because there are 28 of them
 * and the list grows: naming each one here would go stale the first time
 * somebody drops a new screenshot in the folder.
 *
 * Every one is a 620x1052 phone capture weighing 60-70KB, and the gallery
 * draws them as 260px thumbnails. Served whole — which is what was
 * happening, since the loader has no transform for this folder — eight of
 * them on the home page came to roughly half a megabyte to fill eight
 * postage stamps.
 *
 * The variants are also cropped to the 3:4 the grid actually shows. A
 * thumbnail displays the top of the screenshot and nothing else, so sending
 * the remaining two thirds of a tall phone capture is bytes spent on pixels
 * that are cropped away before anything is drawn.
 *
 * The widths cover a thumbnail from a plain desktop through a 3x phone. The
 * lightbox, where someone is actually reading the message, is marked
 * unoptimized and loads the uncropped original instead — these crops would
 * be the wrong picture there.
 */
const TESTIMONIALS_DIR = path.join(IMAGES, "testimonials");
const TESTIMONIAL_WIDTHS = [320, 384, 576];
const TESTIMONIAL_QUALITY = 74;
/** Matches aspect-[3/4] with object-top on the gallery thumbnails. */
const TESTIMONIAL_RATIO = 4 / 3;

async function main() {
  fs.mkdirSync(OUT, { recursive: true });

  let originalTotal = 0;
  let outputTotal = 0;

  for (const { from, file, widths, quality } of SOURCES) {
    const source = path.join(from, file);
    if (!fs.existsSync(source)) {
      console.warn(`skipped ${file} (not found)`);
      continue;
    }

    const originalBytes = fs.statSync(source).size;
    originalTotal += originalBytes;
    const base = file.replace(/\.[^.]+$/, "");

    for (const width of widths) {
      const target = path.join(OUT, `${base}-${width}.webp`);
      await sharp(source)
        .resize(width, null, { withoutEnlargement: true })
        .webp({ quality })
        .toFile(target);

      const bytes = fs.statSync(target).size;
      outputTotal += bytes;
      console.log(
        `${base}-${width}.webp  ${kb(bytes)}  (from ${kb(originalBytes)} original)`
      );
    }
  }

  if (fs.existsSync(TESTIMONIALS_DIR)) {
    const out = path.join(OUT, "testimonials");
    fs.mkdirSync(out, { recursive: true });

    const files = fs
      .readdirSync(TESTIMONIALS_DIR)
      .filter((file) => file.endsWith(".webp"));

    let before = 0;
    let after = 0;

    for (const file of files) {
      const source = path.join(TESTIMONIALS_DIR, file);
      before += fs.statSync(source).size;
      const base = file.replace(/\.[^.]+$/, "");

      for (const width of TESTIMONIAL_WIDTHS) {
        const target = path.join(out, `${base}-${width}.webp`);
        await sharp(source)
          .resize(width, Math.round(width * TESTIMONIAL_RATIO), {
            fit: "cover",
            // The message starts at the top of a screenshot, so that is the
            // part worth keeping when the grid crops it.
            position: "top",
          })
          .webp({ quality: TESTIMONIAL_QUALITY })
          .toFile(target);
        after += fs.statSync(target).size;
      }
    }

    const thumbs = files.length * TESTIMONIAL_WIDTHS.length;
    console.log(
      `\n${thumbs} testimonial thumbnails from ${files.length} originals, ` +
        `${kb(after)} on disk. The originals stay for the lightbox.`
    );
    const smallest = fs.statSync(
      path.join(out, files[0].replace(/\.[^.]+$/, "") + "-320.webp")
    ).size;
    console.log(
      `A 320px thumbnail is ${kb(smallest)} against ` +
        `${kb(fs.statSync(path.join(TESTIMONIALS_DIR, files[0])).size)} ` +
        `for the original it replaces in the grid.`
    );
  }

  console.log(
    `\nAll variants: ${kb(outputTotal)} total, replacing ${kb(originalTotal)} of originals.`
  );
}

function kb(bytes) {
  return `${(bytes / 1024).toFixed(0)}KB`;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
