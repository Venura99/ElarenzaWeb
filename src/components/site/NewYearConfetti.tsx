"use client";

import { useEffect, useRef } from "react";

/**
 * Gold foil confetti, drifting down the whole page.
 *
 * The New Year counterpart to the snow, and built the same way and for the
 * same reasons: one canvas the browser composites once a frame rather than
 * dozens of DOM nodes it has to lay out. See Snowfall for the long version.
 *
 * What makes it read as foil rather than as falling dots is the tumble. Each
 * fleck is a thin rectangle that is squeezed horizontally by the cosine of
 * its own flip angle, so it narrows to a line as it turns edge-on and opens
 * out again on the other side. The two faces are painted in different golds —
 * a lit one and a darker one — so the turn shows as a flicker of light, which
 * is what a real piece of foil does under a lamp.
 *
 * Deliberately sparse and slow. This is a perfume shop, not a party popper:
 * roughly a dozen pieces on a phone and thirty on a desktop, falling at about
 * half walking pace, is enough to read as celebration from the corner of the
 * eye without ever competing with a product photograph.
 */

/** Lit face, shaded face. Four pairs from the site's champagne gold. */
const FOIL: [string, string][] = [
  ["#F6E8C4", "#C6A15B"],
  ["#E3CD97", "#A8862F"],
  ["#D9BD7C", "#8C6D25"],
  ["#FFF3D2", "#D9BD7C"],
];

export default function NewYearConfetti() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;

    const context = canvas.getContext("2d");
    if (!context) return;

    let width = 0;
    let height = 0;
    let flecks: {
      x: number;
      y: number;
      w: number;
      h: number;
      fall: number;
      sway: number;
      swayRate: number;
      phase: number;
      tilt: number;
      tiltRate: number;
      flip: number;
      flipRate: number;
      lit: string;
      shade: string;
      alpha: number;
    }[] = [];

    // One fleck per 40px of width, floored at a dozen so a narrow phone still
    // gets some, capped at 36 so a wide desktop does not get a ticker-tape
    // parade.
    const fleckCount = () =>
      Math.min(36, Math.max(12, Math.round(window.innerWidth / 40)));

    function spawn() {
      const [lit, shade] = FOIL[Math.floor(Math.random() * FOIL.length)];
      const w = 3 + Math.random() * 4.5;
      return {
        x: Math.random() * width,
        // Scattered down the page rather than queued above it, so the first
        // frame after a load or a resize already reads as confetti falling
        // instead of a line of it waiting to drop in.
        y: Math.random() * height,
        w,
        // Taller than wide, like a cut strip rather than a square.
        h: w * (1.6 + Math.random() * 0.9),
        fall: 0.4 + Math.random() * 0.7,
        sway: 0.4 + Math.random() * 0.9,
        swayRate: 0.006 + Math.random() * 0.01,
        phase: Math.random() * Math.PI * 2,
        tilt: Math.random() * Math.PI * 2,
        // Half of them turn the other way, so the field never drifts as one.
        tiltRate: (Math.random() < 0.5 ? -1 : 1) * (0.004 + Math.random() * 0.012),
        flip: Math.random() * Math.PI * 2,
        flipRate: 0.02 + Math.random() * 0.035,
        lit,
        shade,
        alpha: 0.5 + Math.random() * 0.4,
      };
    }

    function build() {
      // Capped at 1.5 rather than 2: these are small flat shapes with no fine
      // detail to lose, and the third of a million extra pixels a retina phone
      // would ask for buys nothing visible.
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;

      canvas!.width = Math.floor(width * dpr);
      canvas!.height = Math.floor(height * dpr);
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      context!.setTransform(dpr, 0, 0, dpr, 0, 0);

      flecks = Array.from({ length: fleckCount() }, () => spawn());
      dpi = dpr;
    }

    let dpi = 1;
    let frame = 0;
    let running = true;

    function draw() {
      if (!running) return;
      context!.setTransform(dpi, 0, 0, dpi, 0, 0);
      context!.clearRect(0, 0, width, height);

      for (const fleck of flecks) {
        fleck.y += fleck.fall;
        fleck.phase += fleck.swayRate;
        fleck.x += Math.sin(fleck.phase) * fleck.sway;
        fleck.tilt += fleck.tiltRate;
        fleck.flip += fleck.flipRate;

        if (fleck.y - fleck.h > height) {
          fleck.y = -fleck.h;
          fleck.x = Math.random() * width;
        }
        if (fleck.x < -20) fleck.x = width + 20;
        if (fleck.x > width + 20) fleck.x = -20;

        // The tumble. Squeezing the width by the cosine turns the rectangle
        // edge-on twice a revolution; the sign of the cosine says which face
        // is towards us, and so which of the two golds to paint.
        const turn = Math.cos(fleck.flip);
        const facing = Math.abs(turn);

        context!.setTransform(dpi, 0, 0, dpi, 0, 0);
        context!.translate(fleck.x, fleck.y);
        context!.rotate(fleck.tilt);
        // Floored so a fleck exactly edge-on still paints a hairline instead
        // of vanishing for a frame.
        context!.scale(Math.max(facing, 0.12), 1);
        context!.globalAlpha = fleck.alpha * (0.55 + facing * 0.45);
        context!.fillStyle = turn >= 0 ? fleck.lit : fleck.shade;
        context!.fillRect(-fleck.w / 2, -fleck.h / 2, fleck.w, fleck.h);
      }

      context!.setTransform(dpi, 0, 0, dpi, 0, 0);
      context!.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    }

    function onVisibility() {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(frame);
      } else if (!running) {
        running = true;
        frame = requestAnimationFrame(draw);
      }
    }

    let resizeTimer: ReturnType<typeof setTimeout>;
    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(build, 200);
    }

    build();
    frame = requestAnimationFrame(draw);
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      // Under the fireworks, so a burst reads in front of the falling foil,
      // and never clickable.
      className="pointer-events-none fixed inset-0 z-[43]"
    />
  );
}
