"use client";

import { useActionState } from "react";
import {
  updateFestiveModeAction,
  type SettingsState,
} from "@/app/admin/(dashboard)/settings/actions";
import Spinner from "@/components/site/Spinner";

const initialState: SettingsState = { error: null, saved: false };

export default function FestiveModeForm({
  enabled,
  message,
  snow,
  decorations,
  sleigh,
}: {
  enabled: boolean;
  message: string;
  snow: boolean;
  decorations: boolean;
  sleigh: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    updateFestiveModeAction,
    initialState
  );

  return (
    <form action={formAction} className="rounded-lg border border-line bg-paper p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-xl text-ink">Festive Styling</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Turns on the seasonal notice bar and the Christmas wording on the
            home page. Switching it off restores the ordinary site straight
            away — no deploy needed.
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
            enabled ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"
          }`}
        >
          {enabled ? "On" : "Off"}
        </span>
      </div>

      <label className="mt-5 flex items-start gap-3">
        <input
          type="checkbox"
          name="festiveMode"
          defaultChecked={enabled}
          className="mt-0.5 h-4 w-4 accent-[#1d4435]"
        />
        <span className="text-sm text-ink">Show festive styling on the site</span>
      </label>

      <fieldset className="mt-4 border-l-2 border-line pl-4">
        <legend className="sr-only">Festive extras</legend>
        <label className="flex items-start gap-3 py-1.5">
          <input
            type="checkbox"
            name="festiveSnow"
            defaultChecked={snow}
            className="mt-0.5 h-4 w-4 accent-[#1d4435]"
          />
          <span className="text-sm text-ink">
            Falling snow
            <span className="mt-0.5 block text-xs text-ink-muted">
              Skipped automatically for visitors who ask for reduced motion,
              and paused while the tab is in the background.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 py-1.5">
          <input
            type="checkbox"
            name="festiveDecor"
            defaultChecked={decorations}
            className="mt-0.5 h-4 w-4 accent-[#1d4435]"
          />
          <span className="text-sm text-ink">
            Santa hat and string lights
            <span className="mt-0.5 block text-xs text-ink-muted">
              A hat on the logo and a strip of twinkling bulbs under the
              header.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 py-1.5">
          <input
            type="checkbox"
            name="festiveSleigh"
            defaultChecked={sleigh}
            className="mt-0.5 h-4 w-4 accent-[#1d4435]"
          />
          <span className="text-sm text-ink">
            Flying Santa sleigh
            <span className="mt-0.5 block text-xs text-ink-muted">
              Santa and his reindeer cross the page about once a minute.
              Adds a 150KB animation to every page, so it only loads while
              this is on.
            </span>
          </span>
        </label>
      </fieldset>

      <label className="mt-5 block">
        <span className="label">Notice bar message</span>
        <input
          name="festiveMessage"
          type="text"
          maxLength={160}
          defaultValue={message}
          placeholder="Islandwide delivery in time for Christmas"
          className="input"
        />
        <span className="mt-1 block text-xs text-ink-muted">
          Shown in the green strip above the header. Changing the wording shows
          the bar again to anyone who had dismissed the previous one.
        </span>
      </label>

      <button
        type="submit"
        disabled={pending}
        className="btn btn-primary mt-5"
      >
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
