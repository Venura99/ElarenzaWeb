"use client";

import { useEffect, useState } from "react";

/**
 * Slim seasonal strip above the header.
 *
 * Dismissible, and the dismissal is remembered per message: changing the text
 * in admin brings the bar back for everyone rather than staying hidden for
 * people who closed the previous one. Nothing renders until the stored
 * preference has been read, so a visitor who closed it does not see it flash
 * on every navigation.
 */
export default function AnnouncementBar({ message }: { message: string }) {
  const storageKey = `elarenza_dismissed_notice`;
  const [state, setState] = useState<"checking" | "show" | "hidden">("checking");

  useEffect(() => {
    try {
      setState(
        window.localStorage.getItem(storageKey) === message ? "hidden" : "show"
      );
    } catch {
      // Private browsing, or storage blocked — show it rather than fail.
      setState("show");
    }
  }, [message, storageKey]);

  if (state !== "show") return null;

  return (
    <div className="relative bg-evergreen text-cream">
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-3 px-10 py-2.5 sm:px-6">
        <span aria-hidden="true" className="text-gold-light">
          ✦
        </span>
        <p className="text-center text-[0.75rem] leading-snug tracking-wide sm:text-[0.8125rem]">
          {message}
        </p>
        <span aria-hidden="true" className="hidden text-gold-light sm:inline">
          ✦
        </span>
      </div>

      <button
        type="button"
        aria-label="Dismiss this notice"
        onClick={() => {
          setState("hidden");
          try {
            window.localStorage.setItem(storageKey, message);
          } catch {
            // Not being able to remember it is not worth an error.
          }
        }}
        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-lg leading-none text-cream/70 transition hover:bg-white/10 hover:text-cream sm:right-4"
      >
        ×
      </button>
    </div>
  );
}
