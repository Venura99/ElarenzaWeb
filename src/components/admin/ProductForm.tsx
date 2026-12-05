"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Spinner from "@/components/site/Spinner";
import { formatLKR, type VariantType } from "@/lib/format";
import { discountedPrice } from "@/lib/pricing";

type Variant = {
  id: string;
  type: VariantType;
  sizeMl: number;
  price: number;
  /** What the contents would cost bought separately. Null hides the saving. */
  compareAtPrice: number | null;
  /** Whether the product's discount reaches this size. */
  discountApplies: boolean;
  stock: number;
};

type ExistingImage = { id: string; url: string };

export type ProductFormValues = {
  id?: string;
  name: string;
  brand: string;
  description: string;
  gender: "MALE" | "FEMALE" | "UNISEX";
  concentration: string;
  topNotes: string;
  middleNotes: string;
  baseNotes: string;
  featured: boolean;
  isActive: boolean;
  bundleIncludes: string;
  availableUntil: string;
  codAllowed: boolean;
  giftOptions: string;
  discountPercent: number;
  discountUntil: string;
  images: ExistingImage[];
  variants: Variant[];
};

let localId = 0;
function nextId() {
  localId += 1;
  return `local-${localId}`;
}

const CONTENTS_PLACEHOLDER = [
  "Lattafa Yara 5ml decant",
  "Armaf Club de Nuit 5ml decant",
  "Gift box and card",
].join("\n");

const GIFT_PLACEHOLDER = [
  "Rayhaan Azul 5ml",
  "Rayhaan Elixir 5ml",
  "Rayhaan Nocturno Elixir 5ml",
  "Rayhaan Obsidian 5ml",
].join("\n");

export default function ProductForm({
  initialValues,
  action,
  submitLabel,
}: {
  initialValues: ProductFormValues;
  action: (formData: FormData) => Promise<void>;
  submitLabel: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [variants, setVariants] = useState<Variant[]>(
    initialValues.variants.length > 0
      ? initialValues.variants
      : [
          {
            id: nextId(),
            type: "DECANT",
            sizeMl: 5,
            price: 0,
            compareAtPrice: null,
            discountApplies: true,
            stock: 10,
          },
        ]
  );

  // Held in state rather than read at submit time so the variant rows can
  // show which sizes the discount reaches, and what each one will cost,
  // while it is being typed.
  const [discountPercent, setDiscountPercent] = useState(
    initialValues.discountPercent
  );
  const [existingImages, setExistingImages] = useState<ExistingImage[]>(initialValues.images);
  const [removedImageIds, setRemovedImageIds] = useState<string[]>([]);

  function addVariant() {
    setVariants((prev) => [
      ...prev,
      {
        id: nextId(),
        type: "DECANT",
        sizeMl: 10,
        price: 0,
        compareAtPrice: null,
        discountApplies: true,
        stock: 10,
      },
    ]);
  }

  function removeVariant(id: string) {
    setVariants((prev) => prev.filter((v) => v.id !== id));
  }

  function updateVariant(id: string, patch: Partial<Variant>) {
    setVariants((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }

  const hasBundle = variants.some((v) => v.type === "BUNDLE");

  function removeExistingImage(id: string) {
    setExistingImages((prev) => prev.filter((img) => img.id !== id));
    setRemovedImageIds((prev) => [...prev, id]);
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    if (variants.length === 0) {
      setError("Add at least one variant (decant or full bottle).");
      return;
    }
    const missingSize = variants.find((v) => v.type !== "BUNDLE" && v.sizeMl <= 0);
    if (missingSize) {
      setError(
        "Every decant and full bottle needs a size in ml. Only a gift set may leave it blank."
      );
      return;
    }
    formData.set(
      "variantsJson",
      JSON.stringify(
        variants.map((v) => ({
          type: v.type,
          sizeMl: v.sizeMl,
          price: v.price,
          compareAtPrice: v.compareAtPrice,
          discountApplies: v.discountApplies,
          stock: v.stock,
        }))
      )
    );
    formData.set("removedImageIds", removedImageIds.join(","));

    startTransition(async () => {
      try {
        await action(formData);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      }
    });
  }

  return (
    <form action={handleSubmit} className="space-y-8">
      {error && (
        <p className="rounded-md bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>
      )}

      <section className="rounded-2xl border border-gold-light/50 bg-white p-6">
        <h2 className="font-serif text-xl text-ink">Basic Information</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Product Name">
            <input
              name="name"
              defaultValue={initialValues.name}
              required
              className="input"
            />
          </Field>
          <Field label="Brand">
            <input
              name="brand"
              defaultValue={initialValues.brand}
              required
              className="input"
            />
          </Field>
          <Field label="Gender">
            <select name="gender" defaultValue={initialValues.gender} className="input">
              <option value="UNISEX">Unisex</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
            </select>
          </Field>
          <Field label="Concentration">
            <input
              name="concentration"
              defaultValue={initialValues.concentration}
              placeholder="Eau de Parfum"
              className="input"
            />
          </Field>
        </div>
        <Field label="Description" className="mt-4">
          <textarea
            name="description"
            defaultValue={initialValues.description}
            required
            rows={4}
            className="input"
          />
        </Field>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Top Notes">
            <input name="topNotes" defaultValue={initialValues.topNotes} className="input" />
          </Field>
          <Field label="Middle Notes">
            <input name="middleNotes" defaultValue={initialValues.middleNotes} className="input" />
          </Field>
          <Field label="Base Notes">
            <input name="baseNotes" defaultValue={initialValues.baseNotes} className="input" />
          </Field>
        </div>

        {hasBundle && (
          <Field label="What's inside the set — one item per line" className="mt-4">
            <textarea
              name="bundleIncludes"
              defaultValue={initialValues.bundleIncludes}
              rows={5}
              placeholder={CONTENTS_PLACEHOLDER}
              className="input"
            />
            <span className="mt-1 block text-xs text-ink-soft">
              Shown as a ticked list on the product page and summarised on the
              card. Only used for gift sets.
            </span>
          </Field>
        )}

        <div className="mt-4 flex gap-6">
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="featured" defaultChecked={initialValues.featured} />
            Featured on homepage
          </label>
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="isActive" defaultChecked={initialValues.isActive} />
            Visible on shop
          </label>
        </div>
      </section>

      <section className="rounded-2xl border border-gold-light/50 bg-white p-6">
        <h2 className="font-serif text-xl text-ink">Discount</h2>
        <p className="mt-1 text-xs text-ink-soft">
          A percentage off this product&apos;s normal price. The prices below
          stay exactly as they are — the customer sees the old price struck
          through and a &ldquo;20% Off&rdquo; badge, and clearing this field
          puts everything back.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Discount (%)">
            <input
              type="number"
              name="discountPercent"
              min={0}
              max={90}
              step={1}
              value={discountPercent > 0 ? discountPercent : ""}
              onChange={(e) =>
                setDiscountPercent(
                  e.target.value === "" ? 0 : Number(e.target.value)
                )
              }
              placeholder="0"
              className="input"
            />
            <span className="mt-1 block text-xs text-ink-soft">
              Blank or 0 for no discount. Choose which sizes it applies to
              under Variants &amp; Pricing below — by default, all of them.
            </span>
          </Field>

          <Field label="Discount ends">
            <input
              type="date"
              name="discountUntil"
              defaultValue={initialValues.discountUntil}
              className="input"
            />
            <span className="mt-1 block text-xs text-ink-soft">
              The last day at the lower price, Sri Lankan time. After it the
              price goes back on its own. Leave blank to run it until you
              clear the discount yourself.
            </span>
          </Field>
        </div>
      </section>

      <section className="rounded-2xl border border-gold-light/50 bg-white p-6">
        <h2 className="font-serif text-xl text-ink">Offer Rules</h2>
        <p className="mt-1 text-xs text-ink-soft">
          Leave these alone for an ordinary product. They exist for limited
          promotions like a Christmas bundle.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Available until">
            <input
              type="date"
              name="availableUntil"
              defaultValue={initialValues.availableUntil}
              className="input"
            />
            <span className="mt-1 block text-xs text-ink-soft">
              The last day it can be bought, Sri Lankan time. After that the
              page says the offer has ended and it stops being sold. Blank
              means no end date.
            </span>
          </Field>

          <Field label="Payment">
            <label className="mt-2 flex items-start gap-2 text-sm text-ink-soft">
              <input
                type="checkbox"
                name="codAllowed"
                defaultChecked={initialValues.codAllowed}
                className="mt-0.5 h-4 w-4 accent-[#1d4435]"
              />
              <span>
                Allow cash on delivery
                <span className="mt-0.5 block text-xs text-ink-soft">
                  Untick for a prepaid-only offer. Checkout then hides cash on
                  delivery and says why.
                </span>
              </span>
            </label>
          </Field>
        </div>

        <Field label="Free gift choices — one per line" className="mt-4">
          <textarea
            name="giftOptions"
            defaultValue={initialValues.giftOptions}
            rows={4}
            placeholder={GIFT_PLACEHOLDER}
            className="input"
          />
          <span className="mt-1 block text-xs text-ink-soft">
            When filled in, the customer must pick exactly one before they can
            add this to the cart, and the choice is recorded on the order.
            Leave blank for no free gift.
          </span>
        </Field>
      </section>

      <section className="rounded-2xl border border-gold-light/50 bg-white p-6">
        <h2 className="font-serif text-xl text-ink">Images</h2>
        {existingImages.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-3">
            {existingImages.map((img) => (
              <div key={img.id} className="relative">
                <Image
                  src={img.url}
                  alt=""
                  width={96}
                  height={96}
                  className="h-24 w-24 rounded-lg object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeExistingImage(img.id)}
                  className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-xs text-white"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4">
          <input type="file" name="images" accept="image/*" multiple className="text-sm" />
          <p className="mt-1 text-xs text-ink-soft">You can select multiple images.</p>
        </div>
      </section>

      <section className="rounded-2xl border border-gold-light/50 bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl text-ink">Variants &amp; Pricing</h2>
          <button
            type="button"
            onClick={addVariant}
            className="rounded-full border border-gold px-3 py-1 text-sm text-gold-dark hover:bg-gold hover:text-white"
          >
            + Add Variant
          </button>
        </div>

        <p className="mt-2 text-xs text-ink-soft">
          &ldquo;Worth&rdquo; is what the contents would cost bought separately.
          Leave it blank for no comparison; the saving is only shown when it is
          higher than the price.
        </p>
        <p className="mt-1 text-xs text-ink-soft">
          For a gift set the size is the size of each bottle inside it, so a
          set sold at 5ml each and 10ml each is two variants — they show up as
          &ldquo;5ml each&rdquo; and &ldquo;10ml each&rdquo; for the customer
          to choose between.
        </p>

        <div className="mt-4 space-y-3">
          {variants.map((v) => (
            <div
              key={v.id}
              className={`grid grid-cols-2 gap-3 rounded-xl border border-gold-light/40 p-3 sm:items-end ${
                discountPercent > 0 ? "sm:grid-cols-7" : "sm:grid-cols-6"
              }`}
            >
              <Field label="Type">
                <select
                  value={v.type}
                  onChange={(e) =>
                    updateVariant(v.id, { type: e.target.value as Variant["type"] })
                  }
                  className="input"
                >
                  <option value="DECANT">Decant</option>
                  <option value="FULL_BOTTLE">Full Bottle</option>
                  <option value="BUNDLE">Gift Set / Bundle</option>
                </select>
              </Field>
              <Field label={v.type === "BUNDLE" ? "Size each (ml)" : "Size (ml)"}>
                <input
                  type="number"
                  min={0}
                  value={v.sizeMl > 0 ? v.sizeMl : ""}
                  // A set is sold at 5ml each or 10ml each, so it gets a size
                  // like anything else. Optional, because a set of mixed
                  // sizes has no single one.
                  placeholder={v.type === "BUNDLE" ? "optional" : undefined}
                  onChange={(e) =>
                    updateVariant(v.id, {
                      sizeMl: e.target.value === "" ? 0 : Number(e.target.value),
                    })
                  }
                  className="input"
                />
              </Field>
              <Field label="Price (LKR)">
                <input
                  type="number"
                  min={0}
                  value={v.price}
                  onChange={(e) => updateVariant(v.id, { price: Number(e.target.value) })}
                  className="input"
                />
              </Field>
              <Field label="Worth (LKR)">
                <input
                  type="number"
                  min={0}
                  value={v.compareAtPrice ?? ""}
                  placeholder="optional"
                  onChange={(e) =>
                    updateVariant(v.id, {
                      compareAtPrice:
                        e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                  className="input"
                />
              </Field>
              <Field label="Stock">
                <input
                  type="number"
                  min={0}
                  value={v.stock}
                  onChange={(e) => updateVariant(v.id, { stock: Number(e.target.value) })}
                  className="input"
                />
              </Field>
              {discountPercent > 0 && (
                <Field label={discountPercent + "% off?"}>
                  <label className="flex h-10 items-center gap-2 text-sm text-ink-soft">
                    <input
                      type="checkbox"
                      checked={v.discountApplies}
                      onChange={(e) =>
                        updateVariant(v.id, { discountApplies: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#1d4435]"
                    />
                    <span className="tabular-nums">
                      {v.discountApplies
                        ? formatLKR(discountedPrice(v.price, discountPercent))
                        : formatLKR(v.price)}
                    </span>
                  </label>
                </Field>
              )}

              <button
                type="button"
                onClick={() => removeVariant(v.id)}
                className="h-10 rounded-lg border border-red-200 text-sm text-red-600 hover:bg-red-50"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-end gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="flex items-center justify-center rounded-lg bg-ink px-6 py-2.5 text-sm font-semibold uppercase tracking-wide text-cream transition hover:bg-gold-dark disabled:opacity-60"
        >
          {isPending ? <Spinner label="Saving..." /> : submitLabel}
        </button>
      </div>

      <style jsx global>{`
        .input {
          width: 100%;
          border: 1px solid rgba(198, 161, 91, 0.4);
          border-radius: 0.5rem;
          padding: 0.5rem 0.75rem;
          font-size: 0.875rem;
          background: white;
        }
        .input:focus {
          outline: none;
          border-color: var(--color-gold);
        }
      `}</style>
    </form>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block text-sm ${className ?? ""}`}>
      <span className="mb-1 block font-medium text-ink-soft">{label}</span>
      {children}
    </label>
  );
}
