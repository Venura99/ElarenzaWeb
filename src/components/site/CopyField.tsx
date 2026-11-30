"use client";

import { useEffect, useState } from "react";

/**
 * A labelled value with a copy button.
 *
 * Account numbers get mistyped, and a mistyped transfer costs a sale and a
 * refund, so every field a customer has to reproduce exactly is copyable
 * rather than something to squint at.
 */
export default function CopyField({
  label,
  value,
  copyValue,
  mono = false,
}: {
  label: string;
  value: string;
  /**
   * What goes on the clipboard when it differs from what is shown. An amount
   * reads as "Rs. 3,750" but has to paste into a banking app as 3750.
   */
  copyValue?: string;
  mono?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(copyValue ?? value);
      setCopied(true);
    } catch {
      // Clipboard access is blocked in some embedded browsers. The value is
      // on screen either way, so this fails quietly rather than alarming
      // someone mid-payment.
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="text-[0.6875rem] uppercase tracking-[0.12em] text-ink-muted">
          {label}
        </p>
        <p
          className={`mt-0.5 break-words text-sm font-medium text-ink ${
            mono ? "font-mono tracking-wide" : ""
          }`}
        >
          {value}
        </p>
      </div>
      <button
        type="button"
        onClick={copy}
        className="shrink-0 rounded-md border border-line-strong px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink"
      >
        {copied ? "Copied" : "Copy"}
      </button>
      {/* Announced to screen readers without moving focus off the button. */}
      <span aria-live="polite" className="sr-only">
        {copied ? `${label} copied` : ""}
      </span>
    </div>
  );
}
