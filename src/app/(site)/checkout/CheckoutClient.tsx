"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCart, lineIdOf } from "@/context/CartContext";
import { formatLKR } from "@/lib/format";
import { calculatePayzyFee } from "@/lib/payzy-fee";
import { SRI_LANKA_DISTRICTS } from "@/lib/constants";
import Spinner from "@/components/site/Spinner";
import PayzyMark from "@/components/site/PayzyMark";
import { placeOrderAction } from "./actions";

type PaymentMethod = "COD" | "CARD" | "BANK";

export default function CheckoutClient({
  deliveryFee,
  onlinePaymentAvailable,
  payzyFeePercent,
  bankTransferAvailable,
}: {
  deliveryFee: number;
  onlinePaymentAvailable: boolean;
  payzyFeePercent: number;
  bankTransferAvailable: boolean;
}) {
  const { items, subtotal, clearCart } = useCart();

  // Some offers are prepaid only. Hiding cash on delivery without saying why
  // reads as a broken checkout, so the reason is shown and the item named.
  const codBlockedBy = items.filter((i) => i.codAllowed === false);
  const codAvailable = codBlockedBy.length === 0;

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    onlinePaymentAvailable ? "CARD" : bankTransferAvailable ? "BANK" : "COD"
  );

  // If the only offered method disappears — the last prepaid-only item is
  // removed, say — fall back to one that is actually on screen.
  const methodOffered =
    (paymentMethod === "CARD" && onlinePaymentAvailable) ||
    (paymentMethod === "BANK" && bankTransferAvailable) ||
    (paymentMethod === "COD" && codAvailable);
  const activeMethod: PaymentMethod = methodOffered
    ? paymentMethod
    : onlinePaymentAvailable
      ? "CARD"
      : bankTransferAvailable
        ? "BANK"
        : "COD";
  const payableBeforeFee = subtotal + deliveryFee;
  // Mirrors the server calculation; the server's value is authoritative.
  // Only cards carry a gateway fee — a bank transfer costs us nothing.
  const payzyFee =
    activeMethod === "CARD"
      ? calculatePayzyFee(payableBeforeFee, payzyFeePercent)
      : 0;
  const grandTotal = payableBeforeFee + payzyFee;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-serif text-3xl text-ink">Nothing to Checkout</h1>
        <p className="mt-3 text-ink-soft">Your cart is empty.</p>
        <Link
          href="/shop"
          className="mt-6 inline-block rounded-full bg-ink px-6 py-3 text-sm font-semibold uppercase tracking-wide text-cream hover:bg-gold-dark"
        >
          Shop Now
        </Link>
      </div>
    );
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("paymentMethod", activeMethod);
    formData.set(
      "itemsJson",
      JSON.stringify(
        items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
          giftChoice: i.giftChoice ?? null,
        }))
      )
    );

    startTransition(async () => {
      const result = await placeOrderAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      clearCart();
      if (result.redirectUrl) {
        // Hand off to the payment gateway's hosted page.
        window.location.href = result.redirectUrl;
        return;
      }
      router.push(`/order-confirmation/${result.orderNumber}`);
    });
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <p className="eyebrow">Checkout</p>
      <h1 className="mt-3 font-serif text-3xl text-ink sm:text-4xl">
        Delivery &amp; Payment
      </h1>
      <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">
        We confirm every order on WhatsApp before it ships, so you always know
        where it stands.
      </p>

      <div className="mt-10 grid gap-10 lg:grid-cols-3">
        <form action={handleSubmit} className="space-y-5 lg:col-span-2">
          {error && (
            <p
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error}
            </p>
          )}

          <fieldset className="space-y-5" disabled={isPending}>
            <legend className="sr-only">Delivery details</legend>

          <div>
            <label className="label">Full Name *</label>
            <input name="customerName" required className="input" autoComplete="name" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">
                Phone Number *
              </label>
              <input
                name="phone"
                type="tel"
                required
                placeholder="07XXXXXXXX"
                className="input"
              />
            </div>
            <div>
              <label className="label">District *</label>
              <select name="district" required className="input" defaultValue="">
                <option value="" disabled>
                  Select district
                </option>
                {SRI_LANKA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label">City / Town *</label>
            <input name="city" required className="input" />
          </div>

          <div>
            <label className="label">
              Delivery Address *
            </label>
            <textarea name="address" required rows={3} className="input" />
          </div>

          <div>
            <label className="label">
              Order Notes (optional)
            </label>
            <textarea name="notes" rows={2} className="input" />
          </div>

          <div className="rounded-xl border border-gold-light/40 bg-white p-4">
            <span className="mb-2 block text-sm font-medium text-ink-soft">
              Payment Method *
            </span>
            <input type="hidden" name="paymentMethod" value={activeMethod} />

            {onlinePaymentAvailable && (
              <label className="flex cursor-pointer items-start gap-3 rounded-lg p-2 hover:bg-cream-soft">
                <input
                  type="radio"
                  checked={activeMethod === "CARD"}
                  onChange={() => setPaymentMethod("CARD")}
                  className="mt-1"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <PayzyMark />
                    {/* Payzy asked that the rate itself is not published —
                        the customer still sees the exact fee in the summary
                        before confirming. */}
                    {payzyFeePercent > 0 && (
                      <span className="rounded-full bg-cream-soft px-2 py-0.5 text-[11px] text-ink-soft">
                        fee applies
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-xs text-ink-soft">
                    Pay by card or in instalments. You&apos;ll be redirected to
                    Payzy&apos;s secure page.
                  </span>
                </span>
              </label>
            )}

            {bankTransferAvailable && (
              <label className="flex cursor-pointer items-start gap-3 rounded-lg p-2 hover:bg-cream-soft">
                <input
                  type="radio"
                  checked={activeMethod === "BANK"}
                  onChange={() => setPaymentMethod("BANK")}
                  className="mt-1"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-medium text-ink">
                    Bank Transfer
                    <span className="rounded-full bg-cream-soft px-2 py-0.5 text-[11px] font-normal text-ink-soft">
                      no fee
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-ink-soft">
                    We&apos;ll show our account details next, and you can
                    upload the receipt right there.
                  </span>
                </span>
              </label>
            )}

            {codAvailable ? (
              <label className="flex cursor-pointer items-start gap-3 rounded-lg p-2 hover:bg-cream-soft">
                <input
                  type="radio"
                  checked={activeMethod === "COD"}
                  onChange={() => setPaymentMethod("COD")}
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-medium text-ink">Cash on Delivery</span>
                  <span className="block text-xs text-ink-soft">
                    We&apos;ll confirm your order over WhatsApp.
                  </span>
                </span>
              </label>
            ) : (
              <p className="mt-1 rounded-lg bg-cream-soft px-3 py-2.5 text-xs leading-relaxed text-ink-soft">
                <span className="font-medium text-ink">
                  Cash on delivery is not available for this order.
                </span>{" "}
                {codBlockedBy.map((i) => i.name).join(", ")}{" "}
                {codBlockedBy.length === 1 ? "is" : "are"} prepaid only.
              </p>
            )}
          </div>

          {activeMethod === "CARD" && (
            <div>
              <label className="label">
                Email Address *
              </label>
              <input
                name="email"
                type="email"
                required
                className="input"
                autoComplete="email"
              />
              <p className="mt-1 text-xs text-ink-soft">
                Required by the payment gateway for your receipt.
              </p>
            </div>
          )}
          </fieldset>

          <button
            type="submit"
            disabled={isPending}
            className="btn btn-primary w-full py-4 text-sm"
          >
            {isPending ? (
              <Spinner label={activeMethod === "CARD" ? "Redirecting..." : "Placing Order..."} />
            ) : activeMethod === "CARD" ? (
              `Pay ${formatLKR(grandTotal)}`
            ) : activeMethod === "BANK" ? (
              `Place Order · Transfer ${formatLKR(grandTotal)}`
            ) : (
              "Place Order"
            )}
          </button>

          <p className="text-center text-xs leading-relaxed text-ink-soft">
            By placing this order you agree to our{" "}
            <Link href="/terms" className="font-medium text-gold-dark hover:underline">
              Terms &amp; Conditions
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-medium text-gold-dark hover:underline">
              Privacy Policy
            </Link>
            .
          </p>

          {/* .input now lives in globals.css so every form on the site shares
              one control style, instead of only this page having it. */}
        </form>

        <div className="h-fit rounded-lg border border-line bg-cream-soft p-6 lg:sticky lg:top-24">
          <h2 className="font-serif text-xl text-ink">Order Summary</h2>
          <div className="mt-4 space-y-3 text-sm">
            {items.map((item) => (
              <div key={lineIdOf(item)} className="flex justify-between gap-3">
                <span className="text-ink-soft">
                  {item.name} ({item.variantLabel}) × {item.quantity}
                  {item.giftChoice && (
                    <span className="mt-0.5 block text-xs text-evergreen">
                      + free {item.giftChoice}
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-medium text-ink">
                  {formatLKR(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-2 border-t border-gold-light/40 pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-soft">Subtotal</span>
              <span className="font-medium text-ink">{formatLKR(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-soft">Delivery</span>
              <span className="font-medium text-ink">
                {deliveryFee > 0 ? formatLKR(deliveryFee) : "Free"}
              </span>
            </div>
            {payzyFee > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-soft">Payzy fee</span>
                <span className="font-medium text-ink">{formatLKR(payzyFee)}</span>
              </div>
            )}
          </div>
          <div className="mt-3 flex justify-between border-t border-gold-light/40 pt-3 font-serif text-lg text-ink">
            <span>Total</span>
            <span>{formatLKR(grandTotal)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
