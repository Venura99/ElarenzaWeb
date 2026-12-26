"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BUSINESS } from "@/lib/constants";
import { SantaHat } from "@/components/site/FestiveDecor";
import { NewYearSparkle } from "@/components/site/NewYearDecor";

export default function Logo({
  size = "md",
  festive = false,
  newYear = false,
}: {
  size?: "sm" | "md" | "lg";
  festive?: boolean;
  /** Takes the corner from the Santa hat when both seasons are switched on.
   *  Only one thing can hang off a 40px badge and still be legible, and at
   *  the turn of the year the newer of the two is the one worth showing. */
  newYear?: boolean;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const dims = size === "lg" ? 88 : size === "sm" ? 40 : 56;

  return (
    <Link href="/" className="flex items-center gap-3 select-none">
      <span
        className="relative block shrink-0"
        style={{ width: dims, height: dims }}
      >
        {!imageFailed ? (
          <Image
            src="/images/logo.png"
            alt={BUSINESS.name}
            width={dims}
            height={dims}
            // No rounding: the badge is transparent, so there is no square
            // to hide, and the crown reaches the very top of the frame.
            className="object-contain"
            onError={() => setImageFailed(true)}
            priority
          />
        ) : (
          <span
            className="flex items-center justify-center rounded-full border-2 border-gold text-gold font-serif"
            style={{ width: dims, height: dims, fontSize: dims * 0.42 }}
          >
            E
          </span>
        )}

        {/* Hangs off the top-left corner of the badge, sized against the logo
            so it works at every size the header uses. */}
        {newYear ? (
          <NewYearSparkle
            className="newyear-sparkle pointer-events-none absolute"
            // Further out than the Santa hat sits, which is not symmetry for
            // its own sake: the hat covers the crown, where the sparkle has
            // to clear it to be seen at all.
            style={{
              width: dims * 0.66,
              height: dims * 0.66,
              left: -dims * 0.3,
              top: -dims * 0.34,
            }}
          />
        ) : (
          festive && (
            <SantaHat
              className="pointer-events-none absolute -rotate-[18deg]"
              style={{
                width: dims * 0.72,
                height: dims * 0.72,
                left: -dims * 0.26,
                top: -dims * 0.34,
              }}
            />
          )
        )}
      </span>
      <span className="flex min-w-0 flex-col leading-none">
        <span className="font-serif text-xl tracking-wide text-ink sm:text-2xl">
          {BUSINESS.name.toUpperCase()}
        </span>
        <span className="hidden text-[10px] tracking-[0.25em] text-gold-dark uppercase sm:block">
          {BUSINESS.tagline}
        </span>
      </span>
    </Link>
  );
}
