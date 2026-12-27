"use client";

import { useEffect, useState } from "react";

/**
 * Countdown to midnight on 1 January 2027, Sri Lanka time.
 *
 * Written as a fixed instant in UTC rather than a local date string. Sri
 * Lanka is UTC+05:30 all year with no daylight saving, so midnight in
 * Colombo is 18:30 the previous day in UTC — and pinning it that way means
 * a customer scrolling in London sees the same number of hours left to order
 * as one in Colombo, which is the number that actually matters to both of
 * them. A local-time target would have counted down to each visitor's own
 * midnight instead.
 */
const TARGET_MS = Date.UTC(2026, 11, 31, 18, 30, 0);

/**
 * How long the greeting stays up once the year has turned.
 *
 * The same reasoning as the master switch: a shop that has to remember to
 * take its decorations down tends not to, and "Happy New Year 2027" still
 * sitting above the catalogue in March is worse than nothing at all. After a
 * week the band removes itself whether or not anybody got round to the
 * admin panel.
 */
const GREETING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

type View =
  | { kind: "count"; days: number; hours: number; minutes: number; seconds: number }
  | { kind: "greeting" }
  | { kind: "over" };

function read(): View {
  const remaining = TARGET_MS - Date.now();

  if (remaining <= 0) {
    return remaining > -GREETING_WINDOW_MS ? { kind: "greeting" } : { kind: "over" };
  }

  const seconds = Math.floor(remaining / 1000);
  return {
    kind: "count",
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  };
}

/** "1 day", not "1 days". The visible labels sit under a figure, where a
 *  plural is read as a heading and forgiven; this line is read as a
 *  sentence, where it is not. */
function plural(value: number, word: string) {
  return `${value} ${value === 1 ? word : word + "s"}`;
}

function Cell({ value, label }: { value: number; label: string }) {
  return (
    <div className="newyear-cell">
      <span className="newyear-cell__value">{String(value).padStart(2, "0")}</span>
      <span className="newyear-cell__label">
        {value === 1 ? label.replace(/s$/, "") : label}
      </span>
    </div>
  );
}

/** Holds the band's height before the clock has been read, so nothing on the
 *  page below it moves when the real figures arrive a tick later. */
function Placeholder() {
  return (
    <div className="newyear-cell" aria-hidden="true">
      <span className="newyear-cell__value newyear-cell__value--idle">&ndash;&ndash;</span>
      <span className="newyear-cell__label">&nbsp;</span>
    </div>
  );
}

export default function NewYearCountdown() {
  // Deliberately not read during render. The server would compute one second
  // and the browser another, and React would report the mismatch on every
  // single page load; starting empty and filling in on mount is both honest
  // and silent.
  const [view, setView] = useState<View | null>(null);

  useEffect(() => {
    const tick = () => setView(read());
    // The first reading is handed to a timer rather than taken in the body
    // of the effect. Setting state straight from an effect makes React
    // render twice back to back, which is worth avoiding on a component
    // that every page on the site mounts; it also costs nothing here, since
    // the placeholder has already been painted by the time effects run.
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  if (view?.kind === "over") return null;

  return (
    <aside className="newyear-band" aria-label="Countdown to the new year">
      <div className="newyear-band__glow" aria-hidden="true" />

      <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-4 sm:flex-row sm:justify-center sm:gap-9 sm:px-6 sm:py-5">
        {view?.kind === "greeting" ? (
          <>
            <p className="newyear-band__eyebrow">
              <span aria-hidden="true">✦</span> Happy New Year{" "}
              <span aria-hidden="true">✦</span>
            </p>
            <p className="newyear-band__year newyear-leaf">2027</p>
            <p className="newyear-band__note">
              Thank you for a wonderful year — here&apos;s to the next one.
            </p>
          </>
        ) : (
          <>
            <p className="newyear-band__eyebrow">
              <span aria-hidden="true">✦</span> Counting down to 2027
            </p>

            {/* Announced once when it appears and then left alone: a region
                that re-announced itself every second would make the page
                unusable with a screen reader. The figures below are the
                decoration; the notice bar carries the actual message. */}
            <div className="flex items-start gap-2.5 sm:gap-4" aria-hidden="true">
              {view === null ? (
                <>
                  <Placeholder />
                  <Placeholder />
                  <Placeholder />
                  <Placeholder />
                </>
              ) : (
                <>
                  <Cell value={view.days} label="Days" />
                  <Cell value={view.hours} label="Hours" />
                  <Cell value={view.minutes} label="Minutes" />
                  <Cell value={view.seconds} label="Seconds" />
                </>
              )}
            </div>

            <p className="sr-only">
              {view === null
                ? "Counting down to the new year."
                : `${plural(view.days, "day")} and ${plural(
                    view.hours,
                    "hour"
                  )} left in 2026.`}
            </p>
          </>
        )}
      </div>
    </aside>
  );
}
