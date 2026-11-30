"use client";

import { useActionState } from "react";
import {
  updateBankDetailsAction,
  type SettingsState,
} from "@/app/admin/(dashboard)/settings/actions";
import type { BankDetails } from "@/lib/settings";
import Spinner from "@/components/site/Spinner";

const initialState: SettingsState = { error: null, saved: false };

export default function BankDetailsForm({
  details,
  usable,
}: {
  details: BankDetails;
  usable: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    updateBankDetailsAction,
    initialState
  );

  return (
    <form action={formAction} className="rounded-lg border border-line bg-paper p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-xl text-ink">Bank Transfer</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Offered at checkout alongside Payzy. The customer sees these
            details on their confirmation page, with a copy button on each
            one, and can upload their slip there.
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
            usable ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"
          }`}
        >
          {usable ? "On" : "Off"}
        </span>
      </div>

      <label className="mt-5 flex items-start gap-3">
        <input
          type="checkbox"
          name="bankTransferEnabled"
          defaultChecked={details.enabled}
          className="mt-0.5 h-4 w-4 accent-[#1d4435]"
        />
        <span className="text-sm text-ink">
          Offer bank transfer at checkout
          <span className="mt-0.5 block text-xs text-ink-muted">
            It only appears once the account name, number and bank below are
            filled in — an empty account is worse than no option at all.
          </span>
        </span>
      </label>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">Account name</span>
          <input
            name="accountName"
            type="text"
            maxLength={120}
            defaultValue={details.accountName}
            placeholder="Nanayakkara V.G"
            className="input"
          />
        </label>

        <label className="block">
          <span className="label">Account number</span>
          <input
            name="accountNumber"
            type="text"
            inputMode="numeric"
            maxLength={40}
            defaultValue={details.accountNumber}
            placeholder="8050026979"
            className="input font-mono"
          />
        </label>

        <label className="block">
          <span className="label">Bank</span>
          <input
            name="bankName"
            type="text"
            maxLength={80}
            defaultValue={details.bankName}
            placeholder="Bank of Ceylon (BOC)"
            className="input"
          />
        </label>

        <label className="block">
          <span className="label">Branch</span>
          <input
            name="branch"
            type="text"
            maxLength={80}
            defaultValue={details.branch}
            placeholder="Udugama"
            className="input"
          />
        </label>
      </div>

      <p className="mt-4 rounded-md bg-cream-soft px-3 py-2.5 text-xs leading-relaxed text-ink-soft">
        Check the account number against your bank card or passbook before
        saving. A wrong digit here sends a customer&apos;s money somewhere
        else, and nothing on the site can catch that.
      </p>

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
          Saved.
        </p>
      )}
    </form>
  );
}
