import Link from "next/link";

/**
 * The "see everything in this section" link: a label beside a ringed arrow
 * that fills on hover.
 *
 * It replaces a bare "→" character sitting at the end of a sentence, which
 * gave the eye nothing to aim at and read as an afterthought beside the
 * headline it was meant to balance. The ring is a real target, and filling
 * the whole thing on hover says the row is one link rather than just the
 * words.
 *
 * Shared rather than written per page so the shop, the home page and a
 * product page all offer the same affordance for the same kind of move.
 */
export default function ArrowLink({
  href,
  light = false,
  className = "",
  children,
}: {
  href: string;
  /** Set over one of the dark bands, where gold-dark sinks into the ground. */
  light?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`link-arrow ${light ? "link-arrow-light" : ""} ${className}`}
    >
      {children}
      <span aria-hidden="true" className="link-arrow__ring">
        <ArrowGlyph />
      </span>
    </Link>
  );
}

/** The glyph on its own, for the card footers that are not themselves links. */
export function ArrowGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
    >
      <path d="M5 12h13M12.5 6 18.5 12l-6 6" />
    </svg>
  );
}
