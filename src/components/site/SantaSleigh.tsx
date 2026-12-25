"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Santa and his reindeer crossing the page.
 *
 * An addition to the festive styling, independent of the snow and of the hat
 * and string lights — it has its own switch in the admin panel and does not
 * touch any of them.
 *
 * The cycle is a single CSS animation, not a chain of timers: hidden for 5s
 * after load, a 14s crossing from right to left, then off-screen until the
 * 74s cycle comes round again. Keeping it in CSS means nothing runs on the
 * main thread per frame, there is no interval to leak, and mounting twice
 * cannot leave two animations racing.
 *
 * What the component itself does:
 *   - clips the travel inside a viewport-sized box, so the sleigh can never
 *     widen the page or raise a horizontal scrollbar
 *   - pauses while the tab is in the background, so a visitor who leaves the
 *     page open is not paying for an animation nobody is watching
 *   - fades out once the hero has scrolled away, so the flight path never
 *     crosses the product grid
 *
 * Reduced motion and pointer safety are handled in CSS: the layer is hidden
 * outright for anyone who asks for less movement, and never takes a click.
 */
export default function SantaSleigh() {
  const sleighRef = useRef<HTMLDivElement>(null);
  const [overHero, setOverHero] = useState(true);
  const pathname = usePathname();

  // Below the hero the path runs straight across the product grid, and a
  // 350px sprite sliding over a bottle you are trying to look at is in the
  // way rather than a flourish. He stays mounted so the cycle keeps its
  // timing, and fades rather than disappearing so he reads as leaving.
  useEffect(() => {
    const onScroll = () =>
      setOverHero(window.scrollY < window.innerHeight * 0.55);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const sleigh = sleighRef.current;
    if (!sleigh) return;

    // Browsers throttle rAF in hidden tabs but keep CSS animations ticking,
    // so this is said explicitly. It also means Santa never flies past while
    // the tab is in the background and is missed entirely.
    function onVisibility() {
      if (!sleigh) return;
      sleigh.style.animationPlayState = document.hidden ? "paused" : "running";
      for (const child of Array.from(sleigh.children)) {
        (child as HTMLElement).style.animationPlayState = document.hidden
          ? "paused"
          : "running";
      }
    }

    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // The home page is where a flourish belongs. Flying him across a grid of
  // products, or over someone filling in their delivery address, turns a
  // nice touch into something in the way.
  if (pathname !== "/") return null;

  return (
    <div
      aria-hidden="true"
      // Sits above the page and the snow, below the WhatsApp button and the
      // testimonial lightbox. overflow-hidden is what guarantees no
      // horizontal scrollbar, whatever the travel distance works out to.
      className={`santa-sleigh-layer pointer-events-none fixed inset-0 z-[46] overflow-hidden transition-opacity duration-500 ${
        overHero ? "opacity-100" : "opacity-0"
      }`}
    >
      <div ref={sleighRef} className="santa-sleigh">
        <div className="santa-sleigh__bob">
          <picture>
            <source srcSet="/images/santa-sleigh.webp" type="image/webp" />
            {/* A plain img, not next/image: this is an animated sprite, and
                the site's image loader has nothing to do for it. */}
            <img
              src="/images/santa-sleigh.gif"
              alt=""
              width={384}
              height={341}
              // Fetched up front so it is ready when the five seconds are up,
              // but at low priority so it never competes with the hero image
              // for bandwidth.
              fetchPriority="low"
              decoding="async"
              className="santa-sleigh__art"
            />
          </picture>
        </div>
      </div>
    </div>
  );
}
