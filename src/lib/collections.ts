import type { ProductCardData } from "@/components/site/ProductCard";
import { bundleLines } from "@/lib/format";
import { isExpired } from "@/lib/offers";
import { priceProduct } from "@/lib/pricing";

/**
 * Landing pages for the ways people actually search.
 *
 * /shop's gender tabs and search box are query strings, and /shop canonicalises
 * them away, so none of those views can rank. These are real URLs with their
 * own copy and their own title, aimed at searches like "perfume for him Sri
 * Lanka" that the catalogue page itself will never win.
 *
 * This module deliberately holds no database imports so that layout chrome
 * (the footer links to every collection) can read it without pulling the
 * data layer into its module graph. Queries live in src/lib/catalog.ts.
 */
export type Collection = {
  slug: string;
  name: string;
  heading: string;
  metaTitle: string;
  metaDescription: string;
  intro: string;
  /** One short line for the home page tile; intro is too long to sit under a thumbnail. */
  tagline: string;
  kind: "gender" | "variantType";
  value: string;
  /** What to call the things listed. Defaults to fragrance / fragrances. */
  itemNoun?: { one: string; many: string };
};

export const COLLECTIONS: Collection[] = [
  {
    slug: "gift-sets",
    name: "Gift Sets",
    heading: "Perfume Gift Sets & Bundles",
    metaTitle: "Perfume Gift Sets & Bundles in Sri Lanka",
    metaDescription:
      "Ready-to-gift perfume sets and decant bundles in Sri Lanka, priced below the cost of buying each fragrance separately. Islandwide delivery, cash on delivery available.",
    intro:
      "Several fragrances chosen to go together, priced below what the same bottles would cost bought one at a time. Each set lists exactly what is inside it, so you know what you are giving.",
    tagline: "Chosen to go together, priced below the parts.",
    kind: "variantType",
    value: "BUNDLE",
    itemNoun: { one: "gift set", many: "gift sets" },
  },
  {
    slug: "for-him",
    name: "For Him",
    heading: "Perfumes For Him",
    metaTitle: "Men's Perfumes & Decants in Sri Lanka",
    metaDescription:
      "Men's designer and niche fragrances in Sri Lanka, available as affordable decants or full bottles. Try before you commit, with islandwide delivery.",
    intro:
      "Bold, fresh and woody fragrances chosen for men. Every scent here is available as a small decant, so you can wear it for a week before deciding on a full bottle.",
    tagline: "Bold, fresh and woody.",
    kind: "gender",
    value: "MALE",
  },
  {
    slug: "for-her",
    name: "For Her",
    heading: "Perfumes For Her",
    metaTitle: "Women's Perfumes & Decants in Sri Lanka",
    metaDescription:
      "Women's designer and niche fragrances in Sri Lanka, available as affordable decants or full bottles. Find your signature scent with islandwide delivery.",
    intro:
      "Floral, sweet and oriental fragrances chosen for women. Start with a decant to find the one that suits you, then come back for the full bottle.",
    tagline: "Floral, sweet and oriental.",
    kind: "gender",
    value: "FEMALE",
  },
  {
    slug: "unisex",
    name: "Unisex",
    heading: "Unisex Perfumes",
    metaTitle: "Unisex Perfumes & Decants in Sri Lanka",
    metaDescription:
      "Unisex fragrances in Sri Lanka, available as decants or full bottles. Shared scents that work on anyone, delivered islandwide.",
    intro:
      "Fragrances that were never meant for one person in particular. Share them, or keep them to yourself.",
    tagline: "Scents that were never meant for one person.",
    kind: "gender",
    value: "UNISEX",
  },
  {
    slug: "decants",
    name: "Decants",
    heading: "Perfume Decants",
    metaTitle: "Perfume Decants in Sri Lanka | Try Before You Buy",
    metaDescription:
      "Authentic perfume decants in Sri Lanka from 3ml. Transferred by hand from genuine full bottles so you can try luxury fragrances without buying a whole bottle.",
    intro:
      "A decant is a smaller amount of an authentic fragrance, transferred by us from a genuine full bottle into a clean travel atomiser. It is the cheapest honest way to find out whether a scent suits you before spending on a full bottle.",
    tagline: "Wear it for a week before you commit.",
    kind: "variantType",
    value: "DECANT",
  },
  {
    slug: "full-bottles",
    name: "Full Bottles",
    heading: "Full Bottles",
    metaTitle: "Original Full Bottle Perfumes in Sri Lanka",
    metaDescription:
      "Original sealed full bottle perfumes in Sri Lanka — designer and niche fragrances delivered islandwide, with cash on delivery available.",
    intro:
      "Found the one? These are complete bottles in their original packaging, for the scents you already know you want to live with.",
    tagline: "The one you already know you want.",
    kind: "variantType",
    value: "FULL_BOTTLE",
  },
];

export function getCollection(slug: string): Collection | undefined {
  return COLLECTIONS.find((collection) => collection.slug === slug);
}

export function brandSlug(brand: string): string {
  return brand
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function toProductCards(
  products: {
    slug: string;
    name: string;
    brand: string;
    gender: string;
    bundleIncludes?: string | null;
    availableUntil?: string | null;
    discountPercent?: number;
    discountUntil?: string | null;
    images: { url: string }[];
    variants: {
      type?: string;
      price: number;
      compareAtPrice?: number | null;
      discountApplies?: boolean;
      sizeMl?: number;
    }[];
  }[]
): ProductCardData[] {
  return products.map((product) => {
    const discount = {
      discountPercent: product.discountPercent ?? 0,
      discountUntil: product.discountUntil,
    };

    // Priced across every variant: a discount that reaches only the full
    // bottle can change which size is cheapest, so the "from" figure cannot
    // be found before the discount is applied.
    const priced = priceProduct(product.variants, discount);
    // An offer that has ended keeps its price but drops the claim about it.
    const ended = isExpired(product.availableUntil);

    return {
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      gender: product.gender as ProductCardData["gender"],
      imageUrl: product.images[0]?.url ?? null,
      minPrice: priced.price,
      compareAtPrice: ended ? null : priced.compareAt,
      percentOff: ended ? 0 : priced.percentOff,
      bestPercentOff: ended ? 0 : priced.bestPercentOff,
      isBundle: product.variants.some((v) => v.type === "BUNDLE"),
      includes: bundleLines(product.bundleIncludes),
      // Smallest first, the order someone browsing decants reads in.
      sizes: Array.from(
        new Set(
          product.variants
            .filter((v) => (v.sizeMl ?? 0) > 0)
            .map((v) => v.sizeMl as number)
        )
      ).sort((a, b) => a - b),
    };
  });
}
