import Link from "next/link";
import Image from "next/image";
import { formatLKR, savingOf } from "@/lib/format";
import { cloudinaryBlurUrl } from "@/lib/cloudinary-blur";
import type { ProductCardData } from "@/components/site/ProductCard";
import { ArrowGlyph } from "@/components/site/ArrowLink";

/**
 * The fuller treatment for a gift set, used where bundles are the subject of
 * the page rather than one card among many: the home page band and the gift
 * sets collection.
 *
 * A set sells on two things an ordinary product card has no room for — what
 * is inside it, and what it saves against buying those pieces separately —
 * so both are shown in full here.
 */
export default function BundleCard({
  product,
  maxLines = 4,
}: {
  product: ProductCardData;
  maxLines?: number;
}) {
  const blurUrl = cloudinaryBlurUrl(product.imageUrl);
  const saving =
    product.minPrice !== null
      ? savingOf(product.minPrice, product.compareAtPrice)
      : null;

  const shown = product.includes.slice(0, maxLines);
  const remaining = product.includes.length - shown.length;

  return (
    <Link
      href={`/shop/${product.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-gold/50 bg-paper transition-shadow duration-300 hover:shadow-[var(--shadow-lift)]"
    >
      <div className="relative aspect-[5/4] overflow-hidden bg-cream-soft">
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={`${product.name} perfume gift set`}
            fill
            // Fixed past 1152px, where the container stops growing and three
            // cards to a row works out at 355px each.
            sizes="(min-width: 1152px) 355px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            {...(blurUrl ? { placeholder: "blur" as const, blurDataURL: blurUrl } : {})}
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-serif text-5xl text-gold-light">
            E
          </div>
        )}

        {(product.bestPercentOff > 0 || saving) && (
          <span className="absolute right-0 top-4 rounded-l-sm bg-evergreen px-3 py-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-cream">
            {product.percentOff > 0
              ? product.percentOff + "% Off"
              : product.bestPercentOff > 0
                ? "Up to " + product.bestPercentOff + "% Off"
                : "Save " + formatLKR(saving!.amount)}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="eyebrow">Gift Set</p>
        <h3 className="mt-2 font-serif text-xl leading-snug text-ink">
          {product.name}
        </h3>

        {shown.length > 0 && (
          <ul className="mt-4 space-y-1.5 text-sm text-ink-soft">
            {shown.map((line) => (
              <li key={line} className="flex gap-2">
                <span aria-hidden="true" className="mt-0.5 text-gold-dark">
                  ✓
                </span>
                <span className="leading-snug">{line}</span>
              </li>
            ))}
            {remaining > 0 && (
              <li className="pl-6 text-xs text-ink-muted">
                and {remaining} more
              </li>
            )}
          </ul>
        )}

        {/* mt-auto holds the price line on one baseline across a row of sets
            whose contents lists are different lengths. The hairline above it
            separates what the set costs from what is in it, so the eye lands
            on the price rather than reading on from the last ingredient. */}
        <div className="mt-auto border-t border-line pt-5">
          {product.minPrice !== null ? (
            <div className="flex items-baseline gap-2.5">
              <p className="font-serif text-2xl text-ink">
                {formatLKR(product.minPrice)}
              </p>
              {saving && product.compareAtPrice !== null && (
                <p className="text-sm text-ink-muted line-through">
                  {formatLKR(product.compareAtPrice)}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-ink-muted">Contact for price</p>
          )}

          {/* Not a link of its own — the whole card is one — so the ring
              answers to a hover anywhere on the card rather than only to a
              hover on these few words. */}
          <span className="mt-4 inline-flex items-center gap-2.5 text-sm font-medium text-gold-dark">
            View this set
            <span
              aria-hidden="true"
              className="link-arrow__ring group-hover:translate-x-0.5 group-hover:border-gold group-hover:bg-gold group-hover:text-white"
            >
              <ArrowGlyph />
            </span>
          </span>
        </div>
      </div>
    </Link>
  );
}
