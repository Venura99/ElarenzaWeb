"use client";

import { useRef, useState } from "react";
import {
  uploadReceiptAction,
  type ReceiptUploadResult,
} from "@/app/(site)/order-confirmation/[orderNumber]/actions";
import Spinner from "@/components/site/Spinner";

type Phase = "idle" | "uploading" | "done";

/**
 * Upload a bank transfer slip against an order, then hand it to WhatsApp.
 *
 * On sharing: a web page cannot put a file into a WhatsApp message by itself.
 * wa.me links carry text only, and sending media needs the WhatsApp Business
 * API. What a browser does offer is the native share sheet, which on a phone
 * does attach the real image to whichever app is picked — so that is used
 * where it exists, and is attempted straight after the upload.
 *
 * Some browsers refuse a share that is not inside a fresh tap. When that
 * happens the button below stays, and one tap sends it. Either way the slip
 * is already attached to the order in the admin panel before any of this,
 * so the shop has it whether or not the customer shares anything.
 */
export default function ReceiptUpload({
  orderNumber,
  whatsappNumber,
  existingReceiptUrl,
  amountLabel,
}: {
  orderNumber: string;
  whatsappNumber: string;
  existingReceiptUrl: string | null;
  amountLabel: string;
}) {
  const [phase, setPhase] = useState<Phase>(existingReceiptUrl ? "done" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(existingReceiptUrl);
  const [shareHint, setShareHint] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const message = [
    `Hi Elarenza, I've paid for order ${orderNumber} by bank transfer.`,
    `Amount: ${amountLabel}`,
    receiptUrl ? `Receipt: ${receiptUrl}` : "",
    `Please confirm. Thank you!`,
  ]
    .filter(Boolean)
    .join("\n");

  const waLink = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

  function pick(selected: File | null) {
    setError(null);
    setFile(selected);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(selected ? URL.createObjectURL(selected) : null);
  }

  /** Native share with the actual image, where the browser supports it. */
  async function shareFile(toShare: File | null): Promise<boolean> {
    if (!toShare) return false;
    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
    };
    const data: ShareData = { files: [toShare], text: message };
    if (typeof nav.share !== "function" || !nav.canShare?.(data)) return false;
    try {
      await nav.share(data);
      return true;
    } catch {
      // Covers both a cancelled share sheet and a browser refusing because
      // the tap has gone stale. Neither is an error worth showing.
      return false;
    }
  }

  async function handleUpload() {
    if (!file) {
      setError("Choose a photo of your transfer slip first.");
      return;
    }

    setPhase("uploading");
    setError(null);

    const formData = new FormData();
    formData.set("receipt", file);

    let result: ReceiptUploadResult;
    try {
      result = await uploadReceiptAction(orderNumber, formData);
    } catch {
      setPhase("idle");
      setError("The upload failed. Please check your connection and try again.");
      return;
    }

    if (!result.success) {
      setPhase("idle");
      setError(result.error);
      return;
    }

    setReceiptUrl(result.receiptUrl);
    setPhase("done");

    const shared = await shareFile(file);
    if (!shared) {
      setShareHint("Tap below to send it to us on WhatsApp.");
    }
  }

  if (phase === "done") {
    return (
      <div className="rounded-xl border border-evergreen/30 bg-evergreen/5 p-5 text-left">
        <p className="flex items-center gap-2 font-medium text-evergreen">
          <span aria-hidden="true">✓</span> Receipt received
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
          We have your slip against order {orderNumber}. We&apos;ll check it
          and confirm your order — usually within a few hours during the day.
          {shareHint ? ` ${shareHint}` : ""}
        </p>

        {receiptUrl && (
          <a
            href={receiptUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-block text-sm font-medium text-gold-dark underline-offset-4 hover:underline"
          >
            View the slip you sent
          </a>
        )}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={async () => {
              const shared = await shareFile(file);
              if (!shared) window.open(waLink, "_blank", "noopener,noreferrer");
            }}
            className="rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Send to us on WhatsApp
          </button>
          <button
            type="button"
            onClick={() => {
              setPhase("idle");
              pick(null);
              setShareHint(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="rounded-full border border-line-strong px-5 py-2.5 text-sm font-medium text-ink transition hover:border-ink"
          >
            Upload a different slip
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-paper p-5 text-left">
      <p className="font-medium text-ink">Upload your transfer slip</p>
      <p className="mt-1 text-sm leading-relaxed text-ink-soft">
        A photo or screenshot is fine. It goes straight to us with your order
        number attached, so nothing gets lost.
      </p>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={(e) => pick(e.target.files?.[0] ?? null)}
        className="mt-4 block w-full text-sm text-ink-soft file:mr-3 file:rounded-md file:border file:border-line-strong file:bg-cream-soft file:px-4 file:py-2 file:text-sm file:font-medium file:text-ink hover:file:border-ink"
      />

      {previewUrl && (
        <div className="mt-4 overflow-hidden rounded-lg border border-line">
          {/* A plain img: this is a local object URL for a file the visitor
              just picked, which the image optimiser cannot process. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="The transfer slip you selected"
            className="max-h-64 w-full object-contain bg-cream-soft"
          />
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={handleUpload}
        disabled={phase === "uploading" || !file}
        className="btn btn-primary mt-4 w-full"
      >
        {phase === "uploading" ? <Spinner label="Sending..." /> : "Send Receipt"}
      </button>

      <p className="mt-3 text-xs leading-relaxed text-ink-muted">
        Prefer WhatsApp?{" "}
        <a
          href={waLink}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-gold-dark underline-offset-4 hover:underline"
        >
          Message us the slip instead
        </a>
        .
      </p>
    </div>
  );
}
