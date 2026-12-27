import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { BUSINESS, SOCIAL_LINKS } from "@/lib/constants";
import { FEATURED_TESTIMONIALS } from "@/lib/testimonials";
import { getSeasonalSettings } from "@/lib/settings";
import { getBundles, getCollectionCovers } from "@/lib/catalog";
import { toProductCards } from "@/lib/collections";
import ProductCard from "@/components/site/ProductCard";
import BundleCard from "@/components/site/BundleCard";
import ArrowLink from "@/components/site/ArrowLink";
import CollectionTiles from "@/components/site/CollectionTiles";
import TestimonialGallery from "@/components/site/TestimonialGallery";
import { StarField } from "@/components/site/NewYearDecor";

// Reads live data from the database on every request, so it must not be
// prerendered at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

/**
 * Drawn here as bare SVG children rather than pulled from an icon package:
 * four shapes are not worth a dependency, and these are stroked at the same
 * weight as the search and cart icons in the header so the whole site looks
 * like it was drawn by one hand.
 */
const FEATURES = [
  {
    title: "Premium Quality",
    desc: "Authentic fragrances, sourced with care.",
    icon: <path d="M12 3.4 13.95 9 19.5 10.95 13.95 12.9 12 18.45 10.05 12.9 4.5 10.95 10.05 9 12 3.4Z" />,
  },
  {
    title: "Carefully Decanted",
    desc: "Hygienic, precise decanting into travel-friendly bottles.",
    icon: <path d="M12 3.4s5.8 6.3 5.8 9.9a5.8 5.8 0 1 1-11.6 0c0-3.6 5.8-9.9 5.8-9.9Z" />,
  },
  {
    title: "Made For You",
    desc: "Pick your size — try before committing to a full bottle.",
    icon: (
      <>
        <path d="M10.2 3.2h3.6v3.3h-3.6z" />
        <path d="M8.4 8.5h7.2a1 1 0 0 1 1 1v9.4a1.8 1.8 0 0 1-1.8 1.8H9.2a1.8 1.8 0 0 1-1.8-1.8V9.5a1 1 0 0 1 1-1Z" />
      </>
    ),
  },
  {
    title: "Islandwide Delivery",
    desc: "Delivered to your doorstep, anywhere in Sri Lanka.",
    icon: (
      <>
        <path d="M3 6.6h10.3v9.5H3z" />
        <path d="M13.3 10.1h3.5L20.6 14v2.1h-7.3z" />
        <circle cx="7.3" cy="18.1" r="1.9" />
        <circle cx="16.6" cy="18.1" r="1.9" />
      </>
    ),
  },
];


export default async function HomePage() {
  const [seasonal, products, bundles, covers] = await Promise.all([
    getSeasonalSettings(),
    db.query.products.findMany({
      where: and(eq(schema.products.isActive, true), eq(schema.products.featured, true)),
      with: {
        images: { orderBy: (img, { asc }) => [asc(img.position)], limit: 1 },
        variants: true,
      },
      limit: 8,
      orderBy: [desc(schema.products.createdAt)],
    }),
    getBundles(3),
    getCollectionCovers(),
  ]);

  // Both master switches, read in the one query the layout already makes.
  // Where the two want the same words, New Year wins: it is what the shop
  // has just turned on, and by the time it is on, Christmas has happened.
  const festive = seasonal.festive.mode;
  const newYear = seasonal.newYear.mode;
  // The ornaments answer to their own switch, the way the Christmas trimmings
  // do. What the headline says is New Year mode; the stars behind the gift
  // sets are a decoration, and a shop that wants the words without the
  // sparkle can have that.
  const newYearDecor = newYear && seasonal.newYear.decorations;

  const cards = toProductCards(products);

  // Tells search engines this is a real Sri Lankan shop with a phone number
  // and an address, which is what surfaces a business panel for brand
  // searches. The /shop?q= form lets Google offer a search box for the site.
  const siteJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Store",
        "@id": `${BUSINESS.siteUrl}/#store`,
        name: BUSINESS.name,
        description:
          "Premium perfume decants and full bottles, carefully decanted and delivered islandwide across Sri Lanka.",
        url: BUSINESS.siteUrl,
        image: `${BUSINESS.siteUrl}/icon.png`,
        telephone: `+${BUSINESS.phoneWhatsApp}`,
        priceRange: "Rs. 500 - Rs. 50,000",
        currenciesAccepted: "LKR",
        address: {
          "@type": "PostalAddress",
          streetAddress: BUSINESS.addressLines[0],
          addressLocality: "Wattala",
          postalCode: "11300",
          addressCountry: "LK",
        },
        areaServed: { "@type": "Country", name: "Sri Lanka" },
        // Tells Google these accounts are the same business, which is what
        // lets the brand panel show them next to a search for "Elarenza".
        sameAs: SOCIAL_LINKS.map((social) => social.href),
      },
      {
        "@type": "WebSite",
        "@id": `${BUSINESS.siteUrl}/#website`,
        url: BUSINESS.siteUrl,
        name: BUSINESS.name,
        publisher: { "@id": `${BUSINESS.siteUrl}/#store` },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${BUSINESS.siteUrl}/shop?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }}
      />
      <section className="relative overflow-hidden bg-ink">
        <Image
          src="/images/home-image.png"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-[72%_center] md:object-right"
        />
        {/* Darker and deeper on phones, where the copy sits over the middle of
            the photograph rather than beside it. */}
        <div className="absolute inset-0 bg-ink/75 md:bg-gradient-to-r md:from-ink md:via-ink/88 md:to-ink/15" />

        <div className="relative mx-auto flex min-h-[32rem] max-w-6xl items-center px-4 py-20 sm:px-6 md:min-h-[38rem] md:py-28">
          <div className="max-w-xl">
            {newYear ? (
              <p className="inline-flex items-center gap-2 rounded-sm border border-gold/40 bg-midnight/70 px-3 py-1.5 text-[0.6875rem] uppercase tracking-[0.22em] text-gold-light backdrop-blur-sm">
                <span aria-hidden="true">✦</span>
                Hello, 2027
              </p>
            ) : festive ? (
              <p className="inline-flex items-center gap-2 rounded-sm border border-gold/40 bg-evergreen/70 px-3 py-1.5 text-[0.6875rem] uppercase tracking-[0.22em] text-gold-light backdrop-blur-sm">
                <span aria-hidden="true">✦</span>
                The Season of Giving
              </p>
            ) : (
              <p className="eyebrow-light">Premium Decants &amp; Full Bottles</p>
            )}
            <h1 className="mt-5 font-serif text-[2.5rem] text-cream sm:text-6xl">
              {newYear ? (
                <>
                  A New Year, A New{" "}
                  <span className="newyear-leaf italic">Signature</span>
                </>
              ) : festive ? (
                <>
                  A Scent They&apos;ll{" "}
                  <span className="italic text-gold-light">Remember</span>
                </>
              ) : (
                <>
                  Find Your{" "}
                  <span className="italic text-gold-light">Signature</span> Scent
                </>
              )}
            </h1>
            <p className="mt-6 max-w-md leading-relaxed text-cream/75">
              A curated collection of designer and niche fragrances, available
              as affordable decants or full bottles. Try before you commit —
              delivered islandwide across Sri Lanka.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <Link href="/shop" className="btn btn-gold">
                Shop the Collection
              </Link>
              <Link
                href={bundles.length > 0 ? "/collections/gift-sets" : "/collections/decants"}
                className="btn border border-cream/25 text-cream transition hover:border-cream/60"
              >
                {bundles.length > 0 ? "Shop Gift Sets" : "What is a Decant?"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-cream-soft">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-12 sm:px-6 md:grid-cols-4 md:gap-8">
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className={`px-1 md:px-6 ${
                i > 0 ? "md:border-l md:border-line" : ""
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinejoin="round"
                className="h-6 w-6 text-gold"
              >
                {f.icon}
              </svg>
              <p className="mt-3.5 font-serif text-[1.0625rem] text-ink">{f.title}</p>
              <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-soft">
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Routing, and the first real decision the page asks anyone to make.
          Sits after the four promises, so a visitor knows what the shop is
          before being asked which part of it they want. */}
      <section className="section mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow eyebrow-flank">Shop by Collection</p>
          <h2 className="mt-4 font-serif text-3xl text-ink sm:text-4xl">
            Where Would You Like to{" "}
            <span className="italic text-gold-dark">Begin?</span>
          </h2>
          <p className="mt-4 leading-relaxed text-ink-soft">
            Six ways into the same shelf — by who it is for, by how much of it
            you want, or by what you are giving.
          </p>
        </div>

        <div className="mt-10">
          <CollectionTiles covers={covers} />
        </div>
      </section>

      {/* A dark band, which does two things at once: it breaks a long run of
          ivory into something with a rhythm, and it is the ground the white
          gift-set cards read best against. */}
      {bundles.length > 0 && (
        <section
          className={`relative overflow-hidden ${
            newYear ? "bg-midnight" : festive ? "bg-evergreen" : "bg-ink"
          }`}
        >
          {newYearDecor && <StarField />}
          <div className="section relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-xl">
                <p className="eyebrow-light">Gift Sets &amp; Bundles</p>
                <h2 className="mt-3 font-serif text-3xl text-cream sm:text-4xl">
                  {newYear ? (
                    <>
                      Gifts to Ring In{" "}
                      <span className="newyear-leaf italic">2027</span>
                    </>
                  ) : festive ? (
                    <>
                      Wrapped &amp; Ready to{" "}
                      <span className="italic text-gold-light">Give</span>
                    </>
                  ) : (
                    <>
                      Buy Them Together,{" "}
                      <span className="italic text-gold-light">Pay Less</span>
                    </>
                  )}
                </h2>
                <p className="mt-4 leading-relaxed text-cream/70">
                  Fragrances chosen to go together and priced below what the
                  same pieces cost bought one at a time. Every set lists
                  exactly what is inside it.
                </p>
              </div>
              <ArrowLink href="/collections/gift-sets" light>
                View all gift sets
              </ArrowLink>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {bundles.map((bundle) => (
                <BundleCard key={bundle.slug} product={bundle} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Featured</p>
            <h2 className="mt-3 font-serif text-3xl text-ink sm:text-4xl">
              Our Signature{" "}
              <span className="italic text-gold-dark">Picks</span>
            </h2>
          </div>
          <ArrowLink href="/shop">View all perfumes</ArrowLink>
        </div>

        {cards.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed border-gold-light/60 p-10 text-center text-ink-soft">
            Featured products will appear here once added from the admin panel.
          </p>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {cards.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        )}
      </section>

      {FEATURED_TESTIMONIALS.length > 0 && (
        <section className="border-t border-line bg-ink">
          <div className="section mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="eyebrow-light">Customer Experiences</p>
              <h2 className="mt-3 font-serif text-3xl text-cream sm:text-4xl">
                Real Experiences.{" "}
                <span className="italic text-gold-light">Real Fragrances.</span>
              </h2>
              <p className="mt-4 leading-relaxed text-cream/70">
                Don&apos;t just take our word for it. These are messages our
                customers sent us on WhatsApp after their orders arrived —
                shown exactly as they were written, with every personal detail
                removed.
              </p>
            </div>

            <div className="mt-10">
              <TestimonialGallery items={FEATURED_TESTIMONIALS} />
            </div>

            <div className="mt-10 text-center">
              <Link
                href="/feedback"
                className="btn border border-gold/60 text-gold-light transition hover:bg-gold hover:text-white"
              >
                View All Customer Experiences
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Deliberately an invitation, not an embedded feed. A real feed costs
          a third-party script on every page load, and this site is already
          close to its render budget; a fake one would be worse than either. */}
      <section className="border-t border-line bg-cream-soft">
        <div className="section mx-auto max-w-3xl px-4 text-center sm:px-6">
          <p className="eyebrow eyebrow-flank">Follow Elarenza</p>
          <h2 className="mt-4 font-serif text-3xl text-ink sm:text-4xl">
            See What&apos;s Landing{" "}
            <span className="italic text-gold-dark">Next</span>
          </h2>
          <p className="mx-auto mt-4 max-w-lg leading-relaxed text-ink-soft">
            New arrivals, restocks and the odd look behind the decanting bench
            — posted to Instagram and TikTok before they reach the shop.
          </p>

          <ul className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {SOCIAL_LINKS.map((social) => (
              <li key={social.name}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 rounded-full border border-line-strong bg-paper px-5 py-3 text-sm font-medium text-ink transition hover:border-ink hover:shadow-[var(--shadow-lift)]"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="h-[1.125rem] w-[1.125rem] text-gold-dark"
                  >
                    <path d={social.path} />
                  </svg>
                  {social.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
