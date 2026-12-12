import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, like, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { COLLECTIONS, toProductCards } from "@/lib/collections";
import ProductCard from "@/components/site/ProductCard";

export const metadata: Metadata = {
  title: "Shop All Perfumes",
  description:
    "Browse Elarenza's full range of perfume decants and full bottles — designer and niche fragrances for him, for her and unisex, delivered islandwide across Sri Lanka.",
  // The search box and gender tabs are views of this same catalogue, so
  // /shop?q=… and /shop?gender=… consolidate here instead of being indexed as
  // near-duplicate pages.
  alternates: { canonical: "/shop" },
};

const GENDER_TABS = [
  { value: "", label: "All" },
  { value: "FEMALE", label: "For Her" },
  { value: "MALE", label: "For Him" },
  { value: "UNISEX", label: "Unisex" },
];

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ gender?: string; q?: string }>;
}) {
  const { gender, q } = await searchParams;

  const filters: SQL[] = [eq(schema.products.isActive, true)];
  if (gender) filters.push(eq(schema.products.gender, gender));
  if (q) {
    const term = `%${q}%`;
    const match = or(
      like(schema.products.name, term),
      like(schema.products.brand, term)
    );
    if (match) filters.push(match);
  }

  const products = await db.query.products.findMany({
    where: and(...filters),
    with: {
      images: { orderBy: (img, { asc }) => [asc(img.position)], limit: 1 },
      variants: true,
    },
    orderBy: [desc(schema.products.createdAt)],
  });

  const cards = toProductCards(products);

  const clearHref = gender ? `/shop?gender=${gender}` : "/shop";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="font-serif text-3xl text-ink sm:text-4xl">
            {q ? "Search Results" : "Shop All Perfumes"}
          </h1>
          <p className="mt-1.5 text-sm text-ink-soft sm:text-base">
            {q
              ? `${cards.length} ${cards.length === 1 ? "match" : "matches"} for "${q}"`
              : "Decants and full bottles, curated for every scent lover."}
          </p>
        </div>
        {!q && cards.length > 0 && (
          <p className="text-sm text-ink-muted">
            {cards.length} {cards.length === 1 ? "fragrance" : "fragrances"}
          </p>
        )}
      </div>

      {/* One filter row, not three. The collections moved into the site
          header, where they are reachable from every page; a search term
          shows as a chip you can clear rather than a box to re-find. */}
      <div className="mt-6 flex flex-wrap items-center gap-2 border-y border-line py-3">
        <div
          role="group"
          aria-label="Filter by who it is for"
          className="flex rounded-full border border-line-strong p-0.5"
        >
          {GENDER_TABS.map((tab) => {
            const params = new URLSearchParams();
            if (tab.value) params.set("gender", tab.value);
            if (q) params.set("q", q);
            const href = `/shop${params.toString() ? `?${params.toString()}` : ""}`;
            const active = (gender ?? "") === tab.value;
            return (
              <Link
                key={tab.value || "all"}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3.5 py-1.5 text-[0.8125rem] font-medium transition sm:px-4 ${
                  active
                    ? "bg-ink text-cream"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        {q && (
          <Link
            href={clearHref}
            className="inline-flex items-center gap-1.5 rounded-full bg-cream-soft px-3 py-1.5 text-[0.8125rem] text-ink-soft transition hover:text-ink"
          >
            <span className="max-w-[12rem] truncate">&ldquo;{q}&rdquo;</span>
            <span aria-hidden="true" className="text-ink-muted">
              ×
            </span>
            <span className="sr-only">Clear search</span>
          </Link>
        )}

        <Link
          href="/brands"
          className="ml-auto text-[0.8125rem] font-medium text-gold-dark underline-offset-4 hover:underline"
        >
          Browse by brand →
        </Link>
      </div>

      {cards.length === 0 ? (
        <div className="mt-16 rounded-2xl border border-dashed border-line-strong p-12 text-center">
          <p className="font-serif text-xl text-ink">
            {q ? `Nothing matched "${q}"` : "Nothing here just yet"}
          </p>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
            {q
              ? "Try a brand name, or a shorter word from the fragrance's name."
              : "Please check back soon."}
          </p>
          {q && (
            <Link href="/shop" className="btn btn-outline mt-6">
              See everything
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {cards.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      )}

      {/* Kept as real links for search engines and for anyone who scrolls to
          the end of the grid still looking. */}
      <nav aria-label="Collections" className="mt-14 border-t border-line pt-8">
        <p className="eyebrow">Browse by collection</p>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2.5">
          {COLLECTIONS.map((collection) => (
            <Link
              key={collection.slug}
              href={`/collections/${collection.slug}`}
              className="text-sm text-ink-soft underline-offset-4 transition hover:text-gold-dark hover:underline"
            >
              {collection.name}
            </Link>
          ))}
          <Link
            href="/brands"
            className="text-sm text-ink-soft underline-offset-4 transition hover:text-gold-dark hover:underline"
          >
            All brands
          </Link>
        </div>
      </nav>
    </div>
  );
}
