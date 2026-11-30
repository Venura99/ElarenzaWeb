/**
 * Generates the animated WebP of the Santa sleigh from the GIF artwork.
 *
 *   node scripts/prepare-santa.js
 *
 * public/images/santa-sleigh.gif is the original artwork and also the
 * fallback for anything that cannot play an animated WebP. Every browser
 * this site targets can, so in practice the WebP is what gets served — at
 * roughly a third of the bytes.
 *
 * The artwork is left facing the way it was drawn, with the reindeer leading
 * to the right. The page mirrors it in CSS so Santa faces his direction of
 * travel, which keeps this asset honest and makes the direction a one-line
 * change rather than a re-encode.
 */
const path = require("path");
const fs = require("fs");
const sharp = require("sharp");

const IMAGES = path.join(__dirname, "..", "public", "images");
const SOURCE = path.join(IMAGES, "santa-sleigh.gif");
const OUTPUT = path.join(IMAGES, "santa-sleigh.webp");

const kb = (bytes) => (bytes / 1024).toFixed(0) + " KB";

async function main() {
  if (!fs.existsSync(SOURCE)) {
    console.error("Source artwork not found:\n  " + SOURCE);
    process.exit(1);
  }

  const sourceBytes = fs.statSync(SOURCE).size;
  const meta = await sharp(SOURCE, { animated: true }).metadata();
  console.log(
    `source: ${meta.width}x${meta.pageHeight}, ${meta.pages} frames, ${kb(sourceBytes)}`
  );

  // quality 70 is indistinguishable at the size this is drawn and about a
  // third of the GIF; effort 6 spends encode time to save bytes, which is
  // the right way round for something generated once at build time.
  const out = await sharp(SOURCE, { animated: true })
    .webp({ quality: 70, effort: 6, alphaQuality: 80 })
    .toFile(OUTPUT);

  console.log(
    `  santa-sleigh.webp  ${kb(out.size)}  ` +
      `(${Math.round((1 - out.size / sourceBytes) * 100)}% smaller than the GIF)`
  );
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
