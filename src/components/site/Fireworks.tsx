"use client";

import { useEffect, useRef } from "react";

/**
 * Gold fireworks, drawn on a canvas.
 *
 * The alternative on offer was an 800KB GIF of a burst on a white background,
 * which would have shown as a white rectangle over the ivory and played the
 * same nine frames forever. This is about four kilobytes of JavaScript, never
 * repeats, and the sparks are mixed from the site's own champagne gold.
 *
 * It takes itself out of the way the same way the snow does:
 *   - not rendered at all for a visitor who asked for reduced motion
 *   - the loop stops while the tab is in the background
 *   - pointer-events: none, so it never intercepts a tap
 *   - it only covers the top of the viewport, so nothing is ever drawn over
 *     the part of the page somebody is reading or buying from
 */

/** Keeps the sparks off the header at the top and off the hard lower edge of
 *  the canvas at the bottom. */
const MASK =
  "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.25) 14%, black 26%, black 70%, transparent 100%)";

/**
 * Particles per burst, scaled down on a phone.
 *
 * Kept low on purpose. Sparks are drawn in "lighter", where overlapping ones
 * add together — sixty of them leaving the same point at once saturate to a
 * white blob for the first few frames, which is the look this was meant to
 * avoid rather than reproduce.
 */
function burstSize(width: number) {
  return width < 640 ? 30 : 52;
}

export default function Fireworks() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;

    const context = canvas.getContext("2d");
    if (!context) return;

    /**
     * One spark, pre-rendered once.
     *
     * A radial gradient per particle per frame would mean building several
     * hundred gradients a second; this builds one and stamps it. The ramp
     * also solves a real problem: a spark has to read against both the dark
     * hero at the top of the home page and the ivory everywhere else. The
     * near-white core carries it on dark ground, the deep gold shoulder
     * carries it on light, and neither needs to know which it is over.
     */
    const sprite = document.createElement("canvas");
    sprite.width = 32;
    sprite.height = 32;
    const spriteContext = sprite.getContext("2d");
    if (!spriteContext) return;
    const ramp = spriteContext.createRadialGradient(16, 16, 0, 16, 16, 16);
    ramp.addColorStop(0, "rgba(255, 248, 230, 1)");
    ramp.addColorStop(0.3, "rgba(236, 211, 150, 0.92)");
    ramp.addColorStop(0.65, "rgba(168, 134, 47, 0.42)");
    ramp.addColorStop(1, "rgba(168, 134, 47, 0)");
    spriteContext.fillStyle = ramp;
    spriteContext.fillRect(0, 0, 32, 32);

    let width = 0;
    let height = 0;

    type Shell = { x: number; y: number; vy: number; burstY: number };
    type Spark = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      maxLife: number;
      size: number;
    };

    let shells: Shell[] = [];
    let sparks: Spark[] = [];

    function build() {
      // 1.5 rather than 2: sparks are soft-edged blobs, and the extra pixels
      // cost a full-canvas composite every frame for no visible gain.
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = Math.round(window.innerHeight * 0.6);

      canvas!.width = Math.floor(width * dpr);
      canvas!.height = Math.floor(height * dpr);
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      context!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function launch() {
      // Kept away from the edges, where half the burst would be off-screen.
      shells.push({
        x: width * (0.14 + Math.random() * 0.72),
        y: height,
        vy: -(4.6 + Math.random() * 1.6),
        // Low enough to clear the header. A burst centred on the navigation
        // puts sparks across the logo and the cart button, which is a long
        // way past decoration.
        burstY: height * (0.34 + Math.random() * 0.36),
      });
    }

    function burst(x: number, y: number) {
      const count = burstSize(width);
      // A ring of roughly even angles with the randomness added on top,
      // rather than fully random angles: pure randomness clumps, and a
      // clumped burst reads as a splash instead of an explosion.
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.26;
        // Squared random pushes most sparks to the middle of the range and
        // sends a few much further, which is what gives a burst its
        // outliers.
        const speed = 0.9 + Math.pow(Math.random(), 2) * 3.1;
        const maxLife = 52 + Math.random() * 44;
        // Started on a small ring rather than all from one point. The shell
        // is a charge going off, not a hole things crawl out of, and a few
        // pixels of head start is the whole difference between a burst that
        // opens and one that sits as a bright lump for a tenth of a second.
        const offset = speed * 2.6;
        sparks.push({
          x: x + Math.cos(angle) * offset,
          y: y + Math.sin(angle) * offset,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: maxLife,
          maxLife,
          size: 1.1 + Math.random() * 1.5,
        });
      }
    }

    const GRAVITY = 0.036;
    const DRAG = 0.986;

    let frame = 0;
    let running = true;
    let last = 0;
    // The first burst waits: arriving to an explosion is startling, and the
    // page has images to finish fetching before anything else asks for the
    // main thread.
    let nextLaunch = 2200;
    let elapsed = 0;

    function draw(now: number) {
      if (!running) return;
      const delta = last ? Math.min(now - last, 64) : 16;
      last = now;
      elapsed += delta;

      if (elapsed >= nextLaunch) {
        launch();
        // Roughly one every four to nine seconds, and now and then a second
        // one close behind — a real display is not metronomic.
        nextLaunch = elapsed + 4200 + Math.random() * 4800;
        if (Math.random() < 0.22) {
          window.setTimeout(() => {
            if (running) launch();
          }, 320 + Math.random() * 280);
        }
      }

      // Fades what is already on the canvas instead of clearing it, which is
      // what leaves a tail behind each spark. destination-out does it without
      // painting any colour of its own, so the canvas stays transparent and
      // the page shows through.
      context!.globalCompositeOperation = "destination-out";
      context!.fillStyle = "rgba(0, 0, 0, 0.2)";
      context!.fillRect(0, 0, width, height);

      context!.globalCompositeOperation = "lighter";

      shells = shells.filter((shell) => {
        shell.y += shell.vy;
        shell.vy += GRAVITY * 1.6;
        // Bursts at the top of its arc, or at the height it was aimed at,
        // whichever comes first.
        if (shell.vy >= -0.9 || shell.y <= shell.burstY) {
          burst(shell.x, shell.y);
          return false;
        }
        context!.globalAlpha = 0.6;
        context!.drawImage(sprite, shell.x - 2.5, shell.y - 2.5, 5, 5);
        return true;
      });

      sparks = sparks.filter((spark) => {
        spark.life -= 1;
        if (spark.life <= 0) return false;

        spark.x += spark.vx;
        spark.y += spark.vy;
        spark.vx *= DRAG;
        spark.vy = spark.vy * DRAG + GRAVITY;

        const ratio = spark.life / spark.maxLife;
        // Eased rather than linear, so a spark holds its brightness and then
        // goes, instead of dimming steadily from the moment it appears. The
        // ceiling of 0.62 is what keeps a dozen overlapping sparks reading as
        // gold rather than stacking up to white.
        context!.globalAlpha = Math.pow(ratio, 1.8) * 0.72;
        const size = spark.size * (0.55 + ratio * 0.45) * 3;
        context!.drawImage(sprite, spark.x - size / 2, spark.y - size / 2, size, size);
        return true;
      });

      context!.globalAlpha = 1;
      context!.globalCompositeOperation = "source-over";

      frame = requestAnimationFrame(draw);
    }

    function onVisibility() {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(frame);
      } else if (!running) {
        running = true;
        // Dropped, not caught up: without this the elapsed clock jumps by
        // however long the tab was away and fires a volley of launches.
        last = 0;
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
      // Only the top of the viewport, and faded at both ends: clear of the
      // header at the top, so nothing is ever drawn over the navigation, and
      // feathered at the bottom so a spark that outlives the canvas
      // disappears instead of being cut off against an invisible line.
      style={{
        maskImage: MASK,
        WebkitMaskImage: MASK,
      }}
      // Over the header, under the snow and the sleigh, and never clickable.
      className="pointer-events-none fixed inset-x-0 top-0 z-[44]"
    />
  );
}
