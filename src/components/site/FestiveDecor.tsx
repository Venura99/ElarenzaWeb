/**
 * Christmas decorations: a Santa hat for the logo and a strip of string
 * lights for under the header.
 *
 * Drawn as SVG rather than pulled from an icon pack or an emoji. An emoji
 * renders as a different picture on every platform and cannot be coloured to
 * sit against the brand; an SVG is a few hundred bytes, stays sharp, and the
 * bulbs can be tinted to the gold already used elsewhere.
 */

/** Sits over the top-left of the logo badge. */
export function SantaHat({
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
      {/* Crown, slumping to the right. */}
      <path
        d="M10 40C10 24 20 10 34 8c10-1.5 18 5 18 13 0 7-6 11-12 14-5 2.5-9 4-12 5H10Z"
        fill="#C0392B"
      />
      {/* Shading down the fold so it does not read as a flat triangle. */}
      <path
        d="M34 8c10-1.5 18 5 18 13 0 7-6 11-12 14 3-5 4-10 3-15-1-5-4-9-9-12Z"
        fill="#9B2C22"
      />
      {/* Fur band. */}
      <rect x="4" y="39" width="42" height="13" rx="6.5" fill="#FDFBF7" />
      <rect x="4" y="45" width="42" height="7" rx="3.5" fill="#EDE6DA" />
      {/* Bobble. */}
      <circle cx="52" cy="20" r="8" fill="#FDFBF7" />
      <circle cx="54" cy="22" r="5" fill="#EDE6DA" />
    </svg>
  );
}

/**
 * Four shades of the champagne gold already used across the site, rather than
 * the red/green/gold/cream run this started as. A party string in four
 * colours is the one element that broke the palette instead of dressing it,
 * and tinting the whole run gold lets the lights read as Christmas without
 * arguing with the cream and gold underneath them.
 *
 * All four are dark enough to hold their own against the ivory header; a
 * paler gold would simply disappear there.
 */
const BULBS = ["#C6A15B", "#E3CD97", "#A8862F", "#D9BD7C"];

/**
 * A repeating run of bulbs on a wire. The twinkle is a slow opacity fade with
 * a stagger, and it is switched off entirely under prefers-reduced-motion by
 * the global rule in globals.css.
 */
export function StringLights() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative h-5 w-full overflow-hidden bg-transparent"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-ink/25 to-transparent" />
      <div className="flex h-full items-start justify-center gap-6 sm:gap-9">
        {Array.from({ length: 24 }, (_, i) => {
          const colour = BULBS[i % BULBS.length];
          return (
            <span
              key={i}
              className="festive-bulb relative block h-2.5 w-2.5 shrink-0 rounded-full"
              style={{
                background: colour,
                boxShadow: `0 0 6px ${colour}, 0 0 12px ${colour}66`,
                animationDelay: `${(i % 6) * 0.45}s`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
