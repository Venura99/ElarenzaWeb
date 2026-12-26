import Link from "next/link";
import Image from "next/image";
import { formatLKR, savingOf } from "@/lib/format";
import { cloudinaryBlurUrl } from "@/lib/cloudinary-blur";

export type ProductCardData = {
  slug: string;
  name: string;
  brand: string;
  gender: "MALE" | "FEMALE" | "UNISEX";
  imageUrl: string | null;
  minPrice: number | null;
  /** What the cheapest variant would cost bought as separate items. */
  compareAtPrice: number | null;
  /** Percent off the "from" price itself; 0 when that size is not cut. */
  percentOff: number;
  /** The best percent off any size, for a product discounted in part. */
  bestPercentOff: number;
  isBundle: boolean;
  /** One line per item inside a bundle. Empty for ordinary products. */
  includes: string[];
  /** The millilitre sizes offered, smallest first. */
  sizes: number[];
};

const GENDER_LABEL: Record<ProductCardData["gender"], string> = {
  UNISEX: "Unisex",
  MALE: "For Him",
  FEMALE: "For Her",
};

export default function ProductCard({ product }: { product: ProductCardData }) {
  const blurUrl = cloudinaryBlurUrl(product.imageUrl);
  const saving =
    product.minPrice !== null
      ? savingOf(product.minPrice, product.compareAtPrice)
      : null;

  return (
    <Link
      href={`/shop/${product.slug}`}
      className={`group flex h-full flex-col overflow-hidden rounded-lg border bg-paper transition-shadow duration-300 hover:shadow-[var(--shadow-lift)] ${
        // A gift set earns a warmer edge so it reads as a different kind of
        // thing in a grid of single bottles.
        product.isBundle ? "border-gold/50" : "border-line"
      }`}
    >
      {/* Fixed ratio so a row of cards aligns whatever the source photo is,
          and so nothing shifts as images arrive. */}
      <div className="relative aspect-[4/5] overflow-hidden bg-cream-soft">
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={
              product.isBundle
                ? `${product.name} perfume gift set`
                : `${product.brand} ${product.name} perfume`
            }
            fill
            // The grid is 2 columns on phones and 4 from lg up; without this a
            // phone downloads the same width as a desktop. The first clause
            // matters as much as the rest: the container stops growing at
            // 1152px, so past that a card is a fixed 261px and "25vw" would
            // claim 360 on a wide screen.
            sizes="(min-width: 1152px) 261px, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            // Shows the fragrance's shape and colour straight away instead of
            // an empty rectangle while the photo arrives.
            {...(blurUrl ? { placeholder: "blur" as const, blurDataURL: blurUrl } : {})}
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-serif text-4xl text-gold-light">
            E
          </div>
        )}

        {/* "For Him" says nothing useful about a set of three different
            fragrances, so a bundle states what it is instead. */}
        <span className="pointer-events-none absolute left-3 top-3 rounded-sm bg-cream/90 px-2 py-1 text-[0.625rem] font-medium uppercase tracking-[0.12em] text-ink-soft backdrop-blur-sm">
          {product.isBundle ? "Gift Set" : GENDER_LABEL[product.gender]}
        </span>

        {(product.bestPercentOff > 0 || saving) && (
          <span className="pointer-events-none absolute right-3 top-3 rounded-sm bg-evergreen px-2 py-1 text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-cream">
            {product.percentOff > 0
              ? product.percentOff + "% Off"
              : product.bestPercentOff > 0
                ? "Up to " + product.bestPercentOff + "% Off"
                : "Save " + saving!.percent + "%"}
          </span>
        )}
      </div>

      {/* mt-auto on the price keeps it on one baseline across the row even
          when a product name wraps to two lines. */}
      <div className="flex flex-1 flex-col p-4">
        <p className="truncate text-[0.6875rem] uppercase tracking-[0.16em] text-ink-muted">
          {product.brand}
        </p>
        <h3 className="mt-1.5 line-clamp-2 font-serif text-[1.0625rem] leading-snug text-ink">
          {product.name}
        </h3>

        {/* The contents are the whole reason to buy a set, so the card shows a
            glimpse of them rather than making you open the page to find out. */}
        {product.isBundle && product.includes.length > 0 && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-soft">
            {product.includes.join(" · ")}
          </p>
        )}

        {!product.isBundle && product.sizes.length > 0 && (
          <p className="mt-2 text-[0.6875rem] tracking-wide text-ink-muted">
            {product.sizes.map((ml) => `${ml}ml`).join(" · ")}
          </p>
        )}

        <div className="mt-auto pt-3">
          {product.minPrice !== null ? (
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-ink">
              <span>
                <span className="text-[0.6875rem] uppercase tracking-[0.12em] text-ink-muted">
                  {product.isBundle ? "Set" : "From"}
                </span>{" "}
                <span className="font-semibold">{formatLKR(product.minPrice)}</span>
              </span>
              {saving && product.compareAtPrice !== null && (
                <span className="text-xs text-ink-muted line-through">
                  {formatLKR(product.compareAtPrice)}
                </span>
              )}
            </p>
          ) : (
            <p className="text-sm text-ink-muted">Contact for price</p>
          )}
        </div>
      </div>
    </Link>
  );
}
