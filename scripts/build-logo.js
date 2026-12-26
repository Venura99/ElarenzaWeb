/**
 * Derives the header badge (public/images/logo.png) from the full brand
 * lockup (assets/logo-full.png).
 *
 * The lockup is the crowned-E monogram with the ELARENZA wordmark and the
 * "YOUR SIGNATURE SCENT" tagline beneath it. The site header already renders
 * both of those as live text next to the badge — sharper at every size, and
 * translatable — so the badge must be the monogram alone or the name appears
 * twice.
 *
 * Two things this does beyond cropping:
 *
 *  - Keys the flat cream field out to transparency, so the badge sits on the
 *    cream header, on white, and on the festive decorations without carrying
 *    a slightly-wrong background colour with it.
 *  - Sizes the canvas to the monogram's smallest enclosing circle rather than
 *    its bounding box, so the mark fits the inscribed circle exactly. That
 *    lets the icon generator mask it to a disc without clipping the crown.
 *
 * Re-run with `node scripts/build-logo.js` after replacing the lockup, then
 * `node scripts/generate-icons.js` and `node scripts/optimize-images.js`.
 */
const path = require("path");
const sharp = require("sharp");

const ROOT = path.join(__dirname, "..");
// In assets/, not public/images: nothing serves the full lockup, and a file
// under public/ is uploaded to the CDN whether or not anything asks for it.
const SOURCE = path.join(ROOT, "assets", "logo-full.png");
const OUT = path.join(ROOT, "public", "images", "logo.png");

const MASTER = 512; // plenty for a badge that renders at 40-88px
const PAD = 1.04; // a little air around the mark
// Below ALPHA_LO a pixel is background, above ALPHA_HI it is solid mark. The
// ramp between is narrow on purpose: the master is downscaled by 2-13x from
// here, and that resampling supplies the smooth edge.
const ALPHA_LO = 10;
const ALPHA_HI = 38;

/** Convex hull (monotone chain) — the farthest point from any centre is on it. */
function hull(points) {
  const pts = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const build = (src) => {
    const out = [];
    for (const p of src) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) {
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  return build(pts).concat(build(pts.reverse()));
}

/**
 * Smallest enclosing circle, by Badoiu-Clarkson iteration over the hull:
 * repeatedly step the centre a shrinking fraction of the way toward whichever
 * point is currently farthest away.
 */
function enclosingCircle(points) {
  const h = hull(points);
  let cx = 0;
  let cy = 0;
  for (const [x, y] of h) {
    cx += x;
    cy += y;
  }
  cx /= h.length;
  cy /= h.length;

  for (let i = 0; i < 4000; i++) {
    let best = h[0];
    let bestD = -1;
    for (const p of h) {
      const d = (p[0] - cx) ** 2 + (p[1] - cy) ** 2;
      if (d > bestD) {
        bestD = d;
        best = p;
      }
    }
    const step = 1 / (i + 2);
    cx += (best[0] - cx) * step;
    cy += (best[1] - cy) * step;
  }

  let r = 0;
  for (const p of h) {
    r = Math.max(r, Math.hypot(p[0] - cx, p[1] - cy));
  }
  return { cx, cy, r };
}

async function main() {
  const { data, info } = await sharp(SOURCE)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: W, height: H, channels: C } = info;

  // The field colour, read from a corner rather than assumed.
  const bg = [data[0], data[1], data[2]];
  const deviation = (i) =>
    Math.max(
      Math.abs(data[i] - bg[0]),
      Math.abs(data[i + 1] - bg[1]),
      Math.abs(data[i + 2] - bg[2])
    );

  // Row bands of ink. The first one, from the top, is the monogram; the rest
  // are the wordmark, the tagline and the rule, which the badge must not keep.
  const rowHasInk = [];
  for (let y = 0; y < H; y++) {
    let n = 0;
    for (let x = 0; x < W; x++) {
      if (deviation((y * W + x) * C) > 28) n++;
    }
    rowHasInk.push(n > 0);
  }
  let top = rowHasInk.indexOf(true);
  let bottom = top;
  while (bottom + 1 < H && rowHasInk[bottom + 1]) bottom++;
  if (top < 0) throw new Error("No mark found in the lockup.");

  const inkPoints = [];
  for (let y = top; y <= bottom; y++) {
    for (let x = 0; x < W; x++) {
      if (deviation((y * W + x) * C) > 28) inkPoints.push([x, y]);
    }
  }
  const { cx, cy, r } = enclosingCircle(inkPoints);
  const side = Math.ceil(r * 2 * PAD);
  console.log(
    `mark rows ${top}-${bottom}, enclosing circle r=${r.toFixed(1)} at ` +
      `(${cx.toFixed(1)}, ${cy.toFixed(1)}) -> ${side}px square`
  );

  // Key the field out, keeping only the monogram's rows.
  const rgba = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * C;
      const o = (y * W + x) * 4;
      if (y < top || y > bottom) continue; // leaves alpha 0
      const d = deviation(i);
      let a = (d - ALPHA_LO) / (ALPHA_HI - ALPHA_LO);
      a = a < 0 ? 0 : a > 1 ? 1 : a;
      if (a === 0) continue;
      // Undo the blend with the field so partly-covered edge pixels keep the
      // mark's own colour instead of a washed-out version of it.
      for (let c = 0; c < 3; c++) {
        const v = bg[c] + (data[i + c] - bg[c]) / a;
        rgba[o + c] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
      }
      rgba[o + 3] = Math.round(a * 255);
    }
  }

  // Cut the square out by hand. Sharp orders extract before extend in its
  // own pipeline, so a window that overhangs the source cannot be expressed
  // as a chain — and this one is meant to overhang, to centre the circle.
  const left = Math.round(cx - side / 2);
  const top0 = Math.round(cy - side / 2);
  const square = Buffer.alloc(side * side * 4); // transparent
  for (let y = 0; y < side; y++) {
    const sy = top0 + y;
    if (sy < 0 || sy >= H) continue;
    for (let x = 0; x < side; x++) {
      const sx = left + x;
      if (sx < 0 || sx >= W) continue;
      rgba.copy(square, (y * side + x) * 4, (sy * W + sx) * 4, (sy * W + sx) * 4 + 4);
    }
  }

  const info2 = await sharp(square, { raw: { width: side, height: side, channels: 4 } })
    .resize(MASTER, MASTER)
    .png({ compressionLevel: 9 })
    .toFile(OUT);

  console.log(
    `Wrote public/images/logo.png ${info2.width}x${info2.height} ` +
      `(${Math.round(info2.size / 1024)}KB, transparent)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
