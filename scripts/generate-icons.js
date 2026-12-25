/**
 * Builds the browser tab icon and the iOS home-screen icon from the badge.
 *
 * The source, public/images/logo.png, is already the crowned-E monogram on
 * its own with a transparent field — scripts/build-logo.js crops it out of
 * the full lockup, whose wordmark would be an unreadable smudge at the ~16px
 * a browser tab actually renders. So there is no cropping to do here: this
 * only sets the monogram on the brand's cream disc inside a gold ring.
 *
 * Re-run with `node scripts/generate-icons.js` whenever the badge changes.
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const ROOT = path.join(__dirname, "..");
const SOURCE = path.join(ROOT, "public", "images", "logo.png");
const APP_DIR = path.join(ROOT, "src", "app");

const SIZE = 512; // master size; everything else is downscaled from this
const CREAM = "#f8f4ed";
const GOLD = "#c6a15b";

/**
 * build-logo sizes the badge so the monogram fills its inscribed circle, so a
 * monogram drawn at `inner` has a radius of inner/2 and nothing outside it.
 * That is what lets these discs be sized by arithmetic rather than by eye.
 */
async function disc(inner, ringWidth) {
  const monogram = await sharp(SOURCE).resize(inner, inner).png().toBuffer();
  const inset = Math.round((SIZE - inner) / 2);
  const r = SIZE / 2 - ringWidth / 2 - 1;

  return sharp({
    create: { width: SIZE, height: SIZE, channels: 4, background: CREAM },
  })
    .composite([
      { input: monogram, left: inset, top: inset },
      {
        input: Buffer.from(
          `<svg width="${SIZE}" height="${SIZE}">
             <circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${r}"
                     fill="none" stroke="${GOLD}" stroke-width="${ringWidth}"/>
           </svg>`
        ),
      },
      {
        // Trims the cream square back to a disc.
        input: Buffer.from(
          `<svg width="${SIZE}" height="${SIZE}">
             <circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${SIZE / 2 - 1}" fill="#fff"/>
           </svg>`
        ),
        blend: "dest-in",
      },
    ])
    .png()
    .toBuffer();
}

function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);

  const entries = [];
  let offset = 6 + 16 * images.length;

  for (const { size, buf } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2); // palette colours
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(buf.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += buf.length;
    entries.push(entry);
  }

  return Buffer.concat([header, ...entries, ...images.map((i) => i.buf)]);
}

async function main() {
  if (!fs.existsSync(SOURCE)) {
    throw new Error(`Badge not found at ${SOURCE} — run scripts/build-logo.js first.`);
  }

  // Roomy, for sizes where the margin reads as deliberate.
  const master = await disc(360, 16);
  // At tab size a generous margin wastes most of the 16 pixels available, so
  // the .ico is built from a tighter version where the monogram fills the disc.
  const compact = await disc(452, 12);

  // 256px is plenty for a tab/bookmark icon, and the palette keeps it small
  // enough that it costs nothing to fetch.
  await sharp(master)
    .resize(256, 256)
    .png({ compressionLevel: 9, palette: true })
    .toFile(path.join(APP_DIR, "icon.png"));

  // iOS crops a transparent icon badly, so this one keeps a solid cream field.
  await sharp(master)
    .resize(180, 180)
    .flatten({ background: CREAM })
    .png({ compressionLevel: 9, palette: true })
    .toFile(path.join(APP_DIR, "apple-icon.png"));

  const icoImages = await Promise.all(
    [16, 32, 48].map(async (size) => ({
      size,
      buf: await sharp(compact).resize(size, size).png({ compressionLevel: 9 }).toBuffer(),
    }))
  );
  fs.writeFileSync(path.join(APP_DIR, "favicon.ico"), buildIco(icoImages));

  console.log("Wrote src/app/icon.png, src/app/apple-icon.png, src/app/favicon.ico");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
