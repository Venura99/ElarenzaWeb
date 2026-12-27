"use client";

import { useActionState } from "react";
import {
  updateNewYearModeAction,
  type SettingsState,
} from "@/app/admin/(dashboard)/settings/actions";
import Spinner from "@/components/site/Spinner";

const initialState: SettingsState = { error: null, saved: false };

export default function NewYearModeForm({
  enabled,
  message,
  countdown,
  fireworks,
  decorations,
  confetti,
  christmasOn,
}: {
  enabled: boolean;
  message: string;
  countdown: boolean;
  fireworks: boolean;
  decorations: boolean;
  confetti: boolean;
  /** Only used to explain what happens when both seasons are switched on at
   *  once, which is the normal state of things between Boxing Day and the
   *  31st. The note is hidden the rest of the year, where it would only
   *  raise a question nobody was asking. */
  christmasOn: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    updateNewYearModeAction,
    initialState
  );

  return (
    <form action={formAction} className="rounded-lg border border-line bg-paper p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-xl text-ink">New Year Styling</h2>
          <p className="mt-1 text-sm text-ink-soft">
            A separate switch from the Christmas one, so you can run both
            through the last week of December and then take only the tree
            down. Nothing here adds an image to the site — every piece is
            drawn in the browser.
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
            enabled ? "bg-amber-100 text-amber-900" : "bg-gray-100 text-gray-600"
          }`}
        >
          {enabled ? "On" : "Off"}
        </span>
      </div>

      <label className="mt-5 flex items-start gap-3">
        <input
          type="checkbox"
          name="newYearMode"
          defaultChecked={enabled}
          className="mt-0.5 h-4 w-4 accent-[#7a6230]"
        />
        <span className="text-sm text-ink">Show New Year styling on the site</span>
      </label>

      {christmasOn && (
        <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
          Christmas styling is on too. Both can run together — the snow keeps
          falling and the sleigh keeps flying. Where only one thing fits, New
          Year takes it: the notice bar, the strip under the header, and the
          badge on the logo.
        </p>
      )}

      <fieldset className="mt-4 border-l-2 border-line pl-4">
        <legend className="sr-only">New Year extras</legend>

        <label className="flex items-start gap-3 py-1.5">
          <input
            type="checkbox"
            name="newYearCountdown"
            defaultChecked={countdown}
            className="mt-0.5 h-4 w-4 accent-[#7a6230]"
          />
          <span className="text-sm text-ink">
            Countdown to 2027
            <span className="mt-0.5 block text-xs text-ink-muted">
              A gold strip under the header counting down to midnight on 1
              January, Sri Lanka time. It turns into a New Year greeting on
              its own at midnight, and removes itself a week later if you
              forget to switch it off.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 py-1.5">
          <input
            type="checkbox"
            name="newYearFireworks"
            defaultChecked={fireworks}
            className="mt-0.5 h-4 w-4 accent-[#7a6230]"
          />
          <span className="text-sm text-ink">
            Gold fireworks
            <span className="mt-0.5 block text-xs text-ink-muted">
              A burst every few seconds across the top of the page, never over
              the part anybody is reading. Skipped for visitors who ask for
              reduced motion, and paused while the tab is in the background.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 py-1.5">
          <input
            type="checkbox"
            name="newYearConfetti"
            defaultChecked={confetti}
            className="mt-0.5 h-4 w-4 accent-[#7a6230]"
          />
          <span className="text-sm text-ink">
            Falling gold confetti
            <span className="mt-0.5 block text-xs text-ink-muted">
              Flecks of gold foil drifting down the page, turning over as they
              fall. Sparse and slow on purpose — about a dozen pieces on a
              phone. Skipped for visitors who ask for reduced motion, and
              paused while the tab is in the background.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 py-1.5">
          <input
            type="checkbox"
            name="newYearDecor"
            defaultChecked={decorations}
            className="mt-0.5 h-4 w-4 accent-[#7a6230]"
          />
          <span className="text-sm text-ink">
            Stars, sparkle and gold leaf
            <span className="mt-0.5 block text-xs text-ink-muted">
              Gold stars hanging under the header, a sparkle on the logo, a
              field of stars behind the gift sets, and a &ldquo;Here&rsquo;s
              to 2027&rdquo; sign-off at the foot of every page. New Year
              wording replaces the Christmas lines on the home page either
              way.
            </span>
          </span>
        </label>
      </fieldset>

      <label className="mt-5 block">
        <span className="label">Notice bar message</span>
        <input
          name="newYearMessage"
          type="text"
          maxLength={160}
          defaultValue={message}
          placeholder="Ring in 2027 with a scent that is yours alone"
          className="input"
        />
        <span className="mt-1 block text-xs text-ink-muted">
          Replaces the Christmas message in the green strip above the header
          while this is on. Changing the wording shows the bar again to anyone
          who had dismissed the previous one.
        </span>
      </label>

      <button type="submit" disabled={pending} className="btn btn-primary mt-5">
        {pending ? <Spinner label="Saving..." /> : "Save"}
      </button>

      {state.error && (
        <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
      {state.saved && !state.error && (
        <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
          Saved. Reload the storefront to see it.
        </p>
      )}
    </form>
  );
}
