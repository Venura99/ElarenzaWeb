import { and, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  brandSlug,
  toProductCards,
  COLLECTIONS,
  type Collection,
} from "@/lib/collections";
import { isExpired } from "@/lib/offers";

/** Catalogue queries backing the collection and brand landing pages. */

export async function getCollectionProducts(collection: Collection) {
  const filters = [eq(schema.products.isActive, true)];

  if (collection.kind === "gender") {
    filters.push(eq(schema.products.gender, collection.value));
  } else {
    // "Has at least one variant of this type" — resolved as a subquery rather
    // than by loading the whole catalogue and filtering it in memory.
    const rows = await db
      .selectDistinct({ productId: schema.productVariants.productId })
      .from(schema.productVariants)
      .where(eq(schema.productVariants.type, collection.value));

    const ids = rows.map((row) => row.productId);
    if (ids.length === 0) return [];
    filters.push(inArray(schema.products.id, ids));
  }

  const products = await db.query.products.findMany({
    where: and(...filters),
    with: {
      images: { orderBy: (img, { asc }) => [asc(img.position)], limit: 1 },
      variants: true,
    },
    orderBy: [desc(schema.products.createdAt)],
  });

  return toProductCards(products.filter((p) => !isExpired(p.availableUntil)));
}

/**
 * Active bundles, newest first — the gift sets the home page promotes.
 *
 * A bundle is simply a product whose variant is of type BUNDLE, so it moves
 * through the cart, the stock counts and the order records exactly as any
 * other product does.
 */
export async function getBundles(limit = 3) {
  const rows = await db
    .selectDistinct({ productId: schema.productVariants.productId })
    .from(schema.productVariants)
    .where(eq(schema.productVariants.type, "BUNDLE"));

  const ids = rows.map((row) => row.productId);
  if (ids.length === 0) return [];

  const products = await db.query.products.findMany({
    where: and(
      eq(schema.products.isActive, true),
      inArray(schema.products.id, ids)
    ),
    with: {
      images: { orderBy: (img, { asc }) => [asc(img.position)], limit: 1 },
      variants: true,
    },
    orderBy: [desc(schema.products.createdAt)],
    limit,
  });

  return toProductCards(products.filter((p) => !isExpired(p.availableUntil)));
}

export type CollectionCover = {
  slug: string;
  /** The photograph for the tile, or null when nothing in it has one. */
  imageUrl: string | null;
  count: number;
};

/**
 * A representative photograph and a count for every collection.
 *
 * Resolved in one pass rather than by calling getCollectionProducts six
 * times: the home page already makes three queries, and six more round trips
 * to fill six thumbnails would be the most expensive thing on the page. The
 * catalogue is small enough that sorting it in memory costs nothing, and
 * will stay that way for a long while.
 */
export async function getCollectionCovers(): Promise<CollectionCover[]> {
  const products = await db.query.products.findMany({
    where: eq(schema.products.isActive, true),
    with: {
      images: { orderBy: (img, { asc }) => [asc(img.position)], limit: 1 },
      variants: true,
    },
    orderBy: [desc(schema.products.createdAt)],
  });

  const live = products.filter((product) => !isExpired(product.availableUntil));

  // Six tiles showing the same photograph looks broken rather than curated,
  // and the newest products tend to belong to several collections at once —
  // a women's gift set is a gift set, a For Her and a decant. Claiming each
  // picture as it is used means every tile gets a different one.
  const used = new Set<string>();

  function claim(candidates: typeof live): string | null {
    for (const product of candidates) {
      const url = product.images[0]?.url;
      if (url && !used.has(url)) {
        used.add(url);
        return url;
      }
    }
    return null;
  }

  return COLLECTIONS.map((collection) => {
    const matches = live.filter((product) =>
      collection.kind === "gender"
        ? product.gender === collection.value
        : product.variants.some((variant) => variant.type === collection.value)
    );

    // A gift set is sold on its artwork, so that collection keeps a poster.
    // Everywhere else a bundle flyer is the wrong picture entirely: they
    // carry their own headline and their own price baked into the image, and
    // a tile that writes "For Her" across a poster already shouting
    // "Rs. 3,000" reads as a mistake.
    const plain =
      collection.value === "BUNDLE"
        ? matches
        : matches.filter(
            (product) => !product.variants.some((v) => v.type === "BUNDLE")
          );

    return {
      slug: collection.slug,
      // Newest first within each list, so a tile shows what has just come in.
      // Falling back to the full set keeps a tile rather than leaving a hole
      // when every match happens to be a bundle.
      imageUrl: claim(plain) ?? claim(matches),
      count: matches.length,
    };
  });
}

/** Distinct brands that currently have at least one active product. */
export async function getBrands(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ brand: schema.products.brand })
    .from(schema.products)
    .where(eq(schema.products.isActive, true));

  return rows
    .map((row) => row.brand)
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}

export async function getBrandBySlug(slug: string): Promise<string | undefined> {
  const brands = await getBrands();
  return brands.find((brand) => brandSlug(brand) === slug);
}

export async function getBrandProducts(brand: string) {
  const products = await db.query.products.findMany({
    where: and(eq(schema.products.isActive, true), eq(schema.products.brand, brand)),
    with: {
      images: { orderBy: (img, { asc }) => [asc(img.position)], limit: 1 },
      variants: true,
    },
    orderBy: [desc(schema.products.createdAt)],
  });

  return toProductCards(products);
}
