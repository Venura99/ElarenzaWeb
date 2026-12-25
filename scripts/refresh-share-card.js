/**
 * Puts the current badge onto the social share cards.
 *
 * src/app/opengraph-image.jpg and twitter-image.jpg are flat artwork — the
 * card WhatsApp and Facebook show when someone shares a link. The badge in
 * the top-left corner is baked into that artwork, so replacing the logo means
 * repainting it here too, or the old mark keeps going out on every share.
 *
 * The badge there is a cream disc with a gold ring, which is exactly what
 * this draws, so the new disc covers the old one completely. That also makes
 * the script idempotent: running it again paints the same disc over itself.
 *
 * The wordmark beside it is set in the artwork's own type and is unchanged by
 * the new logo, so it is left alone.
 *
 * Run with `node scripts/refresh-share-card.js` after scripts/build-logo.js.
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const ROOT = path.join(__dirname, "..");
const BADGE = path.join(ROOT, "public", "images", "logo.png");
const APP_DIR = path.join(ROOT, "src", "app");

const CARDS = ["opengraph-image.jpg", "twitter-image.jpg"];

// Measured off the existing artwork: the old disc occupies this square.
const DISC = { left: 94, top: 59, size: 122 };

const CREAM = "#f8f4ed";
const GOLD = "#c6a15b";
const RING = 6; // matches the weight of the ring already in the artwork
const INNER = 0.76; // monogram as a fraction of the disc

async function buildDisc(size) {
  const inner = Math.round(size * INNER);
  const monogram = await sharp(BADGE).resize(inner, inner).png().toBuffer();
  const inset = Math.round((size - inner) / 2);
  const r = size / 2 - RING / 2;

  return sharp({
    create: { width: size, height: size, channels: 4, background: CREAM },
  })
    .composite([
      { input: monogram, left: inset, top: inset },
      {
        input: Buffer.from(
          `<svg width="${size}" height="${size}">
             <circle cx="${size / 2}" cy="${size / 2}" r="${r}"
                     fill="none" stroke="${GOLD}" stroke-width="${RING}"/>
           </svg>`
        ),
      },
      {
        input: Buffer.from(
          `<svg width="${size}" height="${size}">
             <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/>
           </svg>`
        ),
        blend: "dest-in",
      },
    ])
    .png()
    .toBuffer();
}

async function main() {
  // Rendered at 4x and scaled down, so the ring and the monogram's fine gold
  // strokes stay smooth at 122px.
  const big = await buildDisc(DISC.size * 4);
  const disc = await sharp(big).resize(DISC.size, DISC.size).png().toBuffer();

  for (const card of CARDS) {
    const file = path.join(APP_DIR, card);
    // Read through a buffer so sharp never holds a handle on the path we are
    // about to overwrite — on Windows that handle blocks the write.
    const out = await sharp(fs.readFileSync(file))
      .composite([{ input: disc, left: DISC.left, top: DISC.top }])
      .jpeg({ quality: 88, chromaSubsampling: "4:4:4" })
      .toBuffer();
    // Written with fs rather than toFile: sharp still holds the read handle
    // on the same path, and Windows refuses the overwrite.
    fs.writeFileSync(file, out);
    console.log(`Updated src/app/${card}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
