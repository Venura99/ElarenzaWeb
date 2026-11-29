"use client";

import { useEffect, useRef } from "react";

/**
 * Falling snow, drawn on a canvas.
 *
 * Canvas rather than a few hundred animated DOM nodes: the browser composites
 * one element instead of recalculating layout for every flake, which is the
 * difference between this being free and it making the page feel heavy on a
 * mid-range phone.
 *
 * It takes itself out of the way when it should:
 *   - not rendered at all for a visitor who asked for reduced motion
 *   - the loop stops while the tab is in the background
 *   - flake count scales with the viewport, so a phone draws far fewer
 *   - pointer-events: none, so it never intercepts a tap
 */
export default function Snowfall() {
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
    let flakes: {
      x: number;
      y: number;
      radius: number;
      speed: number;
      drift: number;
      phase: number;
      opacity: number;
    }[] = [];

    // Capped so a large desktop does not draw a blizzard, and a phone gets
    // roughly a third of what a laptop does.
    const flakeCount = () => Math.min(110, Math.max(28, Math.round(window.innerWidth / 16)));

    function build() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;

      canvas!.width = Math.floor(width * dpr);
      canvas!.height = Math.floor(height * dpr);
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      context!.setTransform(dpr, 0, 0, dpr, 0, 0);

      flakes = Array.from({ length: flakeCount() }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.8 + Math.random() * 2.2,
        speed: 0.25 + Math.random() * 0.75,
        drift: 0.25 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
        opacity: 0.35 + Math.random() * 0.45,
      }));
    }

    let frame = 0;
    let running = true;

    function draw() {
      if (!running) return;
      context!.clearRect(0, 0, width, height);

      for (const flake of flakes) {
        flake.y += flake.speed;
        // A sine wobble rather than a straight drop, which reads as snow
        // instead of rain.
        flake.x += Math.sin(flake.y / 60 + flake.phase) * flake.drift * 0.5;

        if (flake.y - flake.radius > height) {
          flake.y = -flake.radius;
          flake.x = Math.random() * width;
        }
        if (flake.x < -10) flake.x = width + 10;
        if (flake.x > width + 10) flake.x = -10;

        context!.beginPath();
        context!.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        context!.fillStyle = `rgba(255, 255, 255, ${flake.opacity})`;
        context!.fill();
      }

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
      // Above the page but below the lightbox, and never clickable.
      className="pointer-events-none fixed inset-0 z-[45]"
    />
  );
}
