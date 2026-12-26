/**
 * Builds the flying-sleigh sprite that ships in public/images.
 *
 * The source is a 12-frame, 384x341 animation weighing 156KB — the heaviest
 * single file on the home page once the photography was brought under
 * control. Two things that usually work do nothing here, both measured
 * rather than assumed:
 *
 *   - Lower quality barely moves it. q50 saves 17% and looks like q50.
 *   - Shrinking it saves nothing at all. One frame is 13,292 bytes at 384px
 *     wide and 13,336 at 256px. It is a finely shaded 3D render with soft
 *     alpha edges, so scaling it down concentrates detail instead of
 *     removing it, and the encoder spends the same bytes on less picture.
 *
 * Every frame is a full keyframe — the format can store deltas, but nothing
 * in this toolchain writes them — so the file is simply twelve pictures and
 * the only real lever is how many of them there are.
 *
 * Eight is the chosen compromise. The sprite's own motion is a gentle float
 * and .santa-sleigh__bob in globals.css adds a separate smooth bob over the
 * top of it, so the sprite is not carrying the movement on its own and
 * reads as smoother than 4.8fps suggests.
 *
 * Re-run with `node scripts/build-sleigh.js` after changing the source.
 * Output is committed, so a deploy never depends on this having been re-run.
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const ROOT = path.join(__dirname, "..");
// Kept out of public/ on purpose: it is a build input, and anything under
// public/ is uploaded to the CDN and fetchable by anyone who guesses the name.
const SOURCE = path.join(ROOT, "assets", "santa-sleigh-12f.webp");
const TARGET = path.join(ROOT, "public", "images", "santa-sleigh.webp");

const KEEP = 8;
const QUALITY = 72;

async function main() {
  const before = fs.statSync(SOURCE).size;
  const meta = await sharp(SOURCE, { animated: true }).metadata();
  const { width, pageHeight: height, pages } = meta;
  const channels = 4;

  // 12 does not divide by 8, so the frames are sampled as evenly as the
  // arithmetic allows and the delay is stretched to hold the loop at its
  // original 1.68s. Santa crosses the screen at the same speed as before;
  // only the reindeer step less often.
  const indices = Array.from({ length: KEEP }, (_, k) =>
    Math.round((k * pages) / KEEP)
  );
  const totalMs = (meta.delay || []).slice(0, pages).reduce((a, b) => a + b, 0);
  const delay = Math.round(totalMs / KEEP);

  const strip = await sharp(SOURCE, { animated: true }).raw().toBuffer();
  const frame = width * height * channels;
  const out = Buffer.alloc(frame * indices.length);
  indices.forEach((source, slot) => {
    strip.copy(out, slot * frame, source * frame, (source + 1) * frame);
  });

  const buffer = await sharp(out, {
    raw: { width, height: height * indices.length, channels, pageHeight: height },
  })
    .webp({ quality: QUALITY, effort: 6, delay: indices.map(() => delay), loop: 0 })
    .toBuffer();

  fs.writeFileSync(TARGET, buffer);

  const check = await sharp(buffer, { animated: true }).metadata();
  console.log(
    `santa-sleigh.webp  ${check.width}x${check.pageHeight}  ` +
      `${check.pages} frames @ ${delay}ms  (${(delay * check.pages) / 1000}s loop)`
  );
  console.log(
    `  ${kb(buffer.length)} from ${kb(before)} — ` +
      `${Math.round(100 - (buffer.length / before) * 100)}% smaller`
  );
  console.log(`  kept source frames: ${indices.join(", ")}`);
}

function kb(bytes) {
  return `${(bytes / 1024).toFixed(0)}KB`;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
