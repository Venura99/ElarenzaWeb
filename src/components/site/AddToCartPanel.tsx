"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/context/CartContext";
import { formatLKR, savingOf, variantLabel, type VariantType } from "@/lib/format";
import { offerDeadlineNote } from "@/lib/offers";
import { priceVariant } from "@/lib/pricing";

type Variant = {
  id: string;
  type: VariantType;
  sizeMl: number;
  price: number;
  compareAtPrice: number | null;
  /** Whether the product's discount reaches this size. */
  discountApplies?: boolean;
  stock: number;
};

export default function AddToCartPanel({
  productId,
  slug,
  name,
  imageUrl,
  variants,
  // A bundle explains its saving in full above the fold, so repeating it
  // here would state the same number twice on one screen.
  showSavingBadge = true,
  giftOptions = [],
  availableUntil = null,
  codAllowed = true,
  discountPercent = 0,
  discountUntil = null,
}: {
  productId: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  variants: Variant[];
  showSavingBadge?: boolean;
  /** Free gift options; when present exactly one must be chosen. */
  giftOptions?: string[];
  /** YYYY-MM-DD, or null when the product has no end date. */
  availableUntil?: string | null;
  codAllowed?: boolean;
  discountPercent?: number;
  discountUntil?: string | null;
}) {
  const { addItem } = useCart();
  const router = useRouter();
  const [variantId, setVariantId] = useState(variants[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  // Deliberately not pre-selected: picking the free gift for somebody is how
  // you end up posting the wrong one.
  const [gift, setGift] = useState<string | null>(null);

  const selected = useMemo(
    () => variants.find((v) => v.id === variantId) ?? variants[0],
    [variantId, variants]
  );

  if (!selected) {
    return <p className="text-ink-soft">This product is currently unavailable.</p>;
  }

  const outOfStock = selected.stock <= 0;
  const deadline = offerDeadlineNote(availableUntil);
  const expired = deadline?.expired ?? false;

  // The same helper the server prices with, so what is shown here and what
  // is charged at checkout cannot drift apart.
  const discount = { discountPercent, discountUntil };
  const priced = priceVariant(selected, discount);

  // An offer that is over must stop advertising its saving: no struck-through
  // price, no "you save" badge. The price shown is simply the price.
  const saving = expired ? null : savingOf(priced.price, priced.compareAt);
  const needsGift = giftOptions.length > 0 && !gift;
  // The server refuses an expired offer as well; this only saves the
  // customer from filling in a checkout that was never going to succeed.
  const blocked = outOfStock || expired || needsGift;

  // A gift set is one fixed thing. Offering a "select size" group with a
  // single option in it only makes the page look unfinished.
  const showSizePicker = !(variants.length === 1 && variants[0].type === "BUNDLE");

  function handleAdd() {
    if (!selected || blocked) return;
    addItem(
      {
        productId,
        slug,
        name,
        image: imageUrl,
        variantId: selected.id,
        variantLabel: variantLabel(selected.type, selected.sizeMl),
        price: priced.price,
        giftChoice: gift,
        codAllowed,
      },
      quantity
    );
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 2000);
  }

  // Nobody should have to click each size to find out what it costs.
  return (
    <div className="space-y-6">
      {deadline && (
        <p
          className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium ${
            deadline.expired
              ? "bg-cream-soft text-ink-soft"
              : deadline.urgent
                ? "bg-evergreen text-cream"
                : "border border-gold/40 bg-cream-soft text-ink"
          }`}
        >
          <span aria-hidden="true">{deadline.expired ? "·" : "◷"}</span>
          {deadline.text}
        </p>
      )}

      {showSizePicker && (
      <div>
        <p className="label">Select size</p>
        <div
          role="radiogroup"
          aria-label="Select size"
          className="grid gap-2 sm:grid-cols-2"
        >
          {variants.map((v) => {
            const isSelected = v.id === selected.id;
            const soldOut = v.stock <= 0;
            return (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={soldOut}
                onClick={() => {
                  setVariantId(v.id);
                  setQuantity(1);
                }}
                className={`flex items-center justify-between rounded-md border px-4 py-3 text-left transition ${
                  isSelected
                    ? "border-ink bg-ink text-cream"
                    : "border-line-strong text-ink hover:border-ink"
                } ${soldOut ? "cursor-not-allowed opacity-45" : ""}`}
              >
                <span className="text-sm font-medium">
                  {variantLabel(v.type, v.sizeMl)}
                  {soldOut && (
                    <span className="ml-1 text-xs font-normal">· Sold out</span>
                  )}
                </span>
                <span
                  className={`text-sm font-semibold ${
                    isSelected ? "text-gold-light" : "text-ink"
                  }`}
                >
                  {formatLKR(priceVariant(v, discount).price)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      )}

      <div className="border-y border-line py-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="font-serif text-3xl text-ink">{formatLKR(priced.price)}</p>
          {saving && priced.compareAt !== null && (
            <p className="text-base text-ink-muted line-through">
              {formatLKR(priced.compareAt)}
            </p>
          )}
          <p className="text-sm text-ink-muted">
            {variantLabel(selected.type, selected.sizeMl)}
          </p>
        </div>
        {/* The product page prints the saving in full under the title and
            passes showSavingBadge={false} when it does, so this never
            repeats the same number on the same screen. */}
        {saving && showSavingBadge && (
          <p className="mt-2 inline-flex items-center rounded-sm bg-evergreen px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-cream">
            {priced.percentOff > 0
              ? priced.percentOff + "% off — you save " + formatLKR(saving.amount)
              : "You save " + formatLKR(saving.amount) + " (" + saving.percent + "%)"}
          </p>
        )}
      </div>

      {giftOptions.length > 0 && !expired && (
        <fieldset>
          <legend className="label">
            Choose your free gift <span className="text-gold-dark">*</span>
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {giftOptions.map((option) => {
              const isSelected = gift === option;
              return (
                <label
                  key={option}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2.5 text-sm transition ${
                    isSelected
                      ? "border-ink bg-ink text-cream"
                      : "border-line-strong text-ink hover:border-ink"
                  }`}
                >
                  <input
                    type="radio"
                    name="giftChoice"
                    value={option}
                    checked={isSelected}
                    onChange={() => setGift(option)}
                    className="h-4 w-4 accent-[#1d4435]"
                  />
                  <span className="leading-snug">{option}</span>
                </label>
              );
            })}
          </div>
          {needsGift && (
            <p className="mt-2 text-xs text-ink-muted">
              Pick one to continue — it ships free with this set.
            </p>
          )}
        </fieldset>
      )}

      {!codAllowed && !expired && (
        <p className="rounded-md border border-line bg-cream-soft px-3 py-2.5 text-sm text-ink-soft">
          <span className="font-medium text-ink">Prepaid only.</span> This offer
          is available by card or bank transfer — cash on delivery cannot be
          used for it.
        </p>
      )}

      {!outOfStock && selected.stock <= 5 && (
        <p className="text-sm font-medium text-gold-dark">
          Only {selected.stock} left in stock
        </p>
      )}

      <div className="flex items-stretch gap-3">
        <div className="flex items-center rounded-md border border-line-strong">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            aria-label="Decrease quantity"
            disabled={quantity <= 1}
            className="h-12 w-11 text-lg leading-none text-ink-soft transition hover:bg-cream-soft hover:text-ink disabled:opacity-40"
          >
            −
          </button>
          <span
            aria-live="polite"
            className="w-9 text-center text-sm font-medium tabular-nums text-ink"
          >
            {quantity}
          </span>
          <button
            type="button"
            // Never let someone add more than we can actually ship.
            onClick={() => setQuantity((q) => Math.min(selected.stock, q + 1))}
            aria-label="Increase quantity"
            disabled={quantity >= selected.stock}
            className="h-12 w-11 text-lg leading-none text-ink-soft transition hover:bg-cream-soft hover:text-ink disabled:opacity-40"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={blocked}
          className="btn btn-primary flex-1"
        >
          {expired
            ? "Offer Ended"
            : outOfStock
              ? "Sold Out"
              : needsGift
                ? "Choose Your Free Gift"
                : justAdded
                  ? "Added to cart ✓"
                  : "Add to Cart"}
        </button>
      </div>

      {justAdded && (
        <button
          type="button"
          onClick={() => router.push("/cart")}
          className="btn btn-outline w-full"
        >
          View Cart &amp; Checkout
        </button>
      )}

      <p className="text-xs leading-relaxed text-ink-muted">
        {codAllowed ? "Cash on delivery available · " : ""}Islandwide delivery
        in 2–5 working days
      </p>
    </div>
  );
}
