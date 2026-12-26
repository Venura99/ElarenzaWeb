/**
 * New Year decorations: a gold sparkle for the logo and a garland of hanging
 * stars for under the header.
 *
 * Drawn as SVG for the same reasons the Christmas pieces are. The GIFs that
 * came with this request were 9-frame loops of 100-800KB each on a white
 * background, which over ivory would have shown as a white box with a hard
 * edge — GIF has one bit of transparency and no way to feather it. These are
 * a few hundred bytes, stay sharp on any screen, and are tinted from the same
 * champagne gold as the rest of the site rather than whatever gold the
 * generator happened to pick.
 */

/**
 * Four-point sparkle with two smaller ones trailing it, sitting over the
 * top-left of the logo badge where the Santa hat goes the rest of December.
 *
 * The concave waist is what makes it read as a sparkle rather than a diamond:
 * the edges curve in towards the centre, so the points look drawn out.
 */
export function NewYearSparkle({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={className}
      style={style}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Lit from the top-left, so the sparkle has a direction instead of
            reading as a flat gold shape.

            Deliberately paler than the champagne used everywhere else. The
            logo badge it sits on is itself a gold crown, and a sparkle mixed
            from the same gold simply disappeared into it — the two read as
            one smudge at the 40px the header draws. Taking the highlight up
            to near-white is what separates them. */}
        <linearGradient id="ny-sparkle" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF8E6" />
          <stop offset="46%" stopColor="#F2E0B4" />
          <stop offset="100%" stopColor="#C6A15B" />
        </linearGradient>
      </defs>

      {/* A soft halo so the points do not end abruptly against the header. */}
      <circle cx="30" cy="30" r="20" fill="#FFF3D2" opacity="0.22" />

      <path
        d="M30 4c1.6 14.4 11.6 24.4 26 26-14.4 1.6-24.4 11.6-26 26-1.6-14.4-11.6-24.4-26-26 14.4-1.6 24.4-11.6 26-26Z"
        fill="url(#ny-sparkle)"
      />
      <path
        d="M52 44c.6 5.4 4.4 9.2 9.8 9.8-5.4.6-9.2 4.4-9.8 9.8-.6-5.4-4.4-9.2-9.8-9.8 5.4-.6 9.2-4.4 9.8-9.8Z"
        fill="#E3CD97"
        opacity="0.9"
      />
      <path
        d="M10 44c.4 3.6 2.9 6.1 6.5 6.5-3.6.4-6.1 2.9-6.5 6.5-.4-3.6-2.9-6.1-6.5-6.5 3.6-.4 6.1-2.9 6.5-6.5Z"
        fill="#C6A15B"
        opacity="0.75"
      />
    </svg>
  );
}

/** One hanging star. Kept tiny — the garland draws twenty of these. */
function GarlandStar({ size, fill }: { size: number; fill: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ filter: `drop-shadow(0 0 3px ${fill}99)` }}
    >
      <path
        d="M12 1.5c.7 5.4 4.4 9.1 9.8 9.8-5.4.7-9.1 4.4-9.8 9.8-.7-5.4-4.4-9.1-9.8-9.8 5.4-.7 9.1-4.4 9.8-9.8Z"
        fill={fill}
      />
    </svg>
  );
}

/**
 * Four shades of the site's champagne gold, the same run the Christmas
 * string lights use. Keeping both garlands on one palette is what lets the
 * two seasons sit next to each other on the 31st without the header turning
 * into a colour chart.
 */
const STARS = ["#C6A15B", "#E3CD97", "#A8862F", "#D9BD7C"];

/**
 * Stars hanging on threads of alternating length from a hairline, swaying
 * very slightly and twinkling out of step with each other.
 *
 * The stagger is deliberate and uneven: six twinkle delays against four
 * colours and three thread lengths means the pattern takes a long time to
 * visibly repeat, which is the difference between a garland and a row of
 * identical icons. Motion is switched off entirely under
 * prefers-reduced-motion by the global rule in globals.css.
 */
export function GoldGarland() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative h-8 w-full overflow-hidden bg-transparent"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent" />
      {/* A shimmer running along the wire, so the garland has something slow
          happening even when every star is at the same point of its twinkle. */}
      <div className="newyear-garland__shimmer absolute inset-x-0 top-0 h-px" />

      <div className="flex h-full items-start justify-center gap-5 sm:gap-8">
        {Array.from({ length: 20 }, (_, i) => {
          const colour = STARS[i % STARS.length];
          const thread = [10, 17, 6][i % 3];
          const size = i % 2 === 0 ? 13 : 9;
          return (
            <span
              key={i}
              className="newyear-garland__hang flex shrink-0 flex-col items-center"
              style={{ animationDelay: `${(i % 5) * 0.7}s` }}
            >
              <span
                className="block w-px bg-gold/35"
                style={{ height: thread }}
              />
              <span
                className="festive-bulb block"
                style={{ animationDelay: `${(i % 6) * 0.45}s` }}
              >
                <GarlandStar size={size} fill={colour} />
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
