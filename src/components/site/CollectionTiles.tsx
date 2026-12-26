import Link from "next/link";
import Image from "next/image";
import { COLLECTIONS } from "@/lib/collections";
import { cloudinaryBlurUrl } from "@/lib/cloudinary-blur";
import type { CollectionCover } from "@/lib/catalog";

/**
 * The six collections as photographs rather than as six words.
 *
 * They were previously reachable only from a thin strip of text links in the
 * header, which is the kind of navigation you find once you already know what
 * you are looking for. A visitor who has just arrived does not, and a picture
 * of what is inside is a far better invitation than the word "Unisex".
 *
 * Each tile borrows a photograph from the newest product in its own
 * collection, so this needs no separate set of category images to be shot,
 * kept up to date, or forgotten about. The day real collection photography
 * exists, a cover field on Collection is the only change needed.
 */
export default function CollectionTiles({
  covers,
}: {
  covers: CollectionCover[];
}) {
  const bySlug = new Map(covers.map((cover) => [cover.slug, cover]));

  // An empty collection is a dead end, and a tile promising one is worse than
  // no tile. Gift sets vanish from here on their own once the season ends.
  const shown = COLLECTIONS.filter(
    (collection) => (bySlug.get(collection.slug)?.count ?? 0) > 0
  );

  if (shown.length === 0) return null;

  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3">
      {shown.map((collection) => {
        const cover = bySlug.get(collection.slug)!;
        const blurUrl = cloudinaryBlurUrl(cover.imageUrl);
        const noun =
          cover.count === 1
            ? (collection.itemNoun?.one ?? "fragrance")
            : (collection.itemNoun?.many ?? "fragrances");

        return (
          <Link
            key={collection.slug}
            href={`/collections/${collection.slug}`}
            className="group relative block overflow-hidden rounded-lg border border-line bg-cream-soft transition-shadow duration-300 hover:shadow-[var(--shadow-lift)]"
          >
            <div className="relative aspect-[4/5] sm:aspect-[3/4]">
              {cover.imageUrl ? (
                <Image
                  src={cover.imageUrl}
                  // Decorative: the tile names the collection in text right
                  // beneath, and describing a bottle that merely stands for
                  // the category would only be read out twice.
                  alt=""
                  fill
                  sizes="(min-width: 1152px) 355px, (min-width: 768px) 33vw, 50vw"
                  {...(blurUrl
                    ? { placeholder: "blur" as const, blurDataURL: blurUrl }
                    : {})}
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-serif text-5xl text-gold-light">
                  E
                </div>
              )}

              {/* The scrim belongs to the caption rather than to the whole
                  tile, so it fades out within an inch of the text instead of
                  dimming the photograph. A gift set poster carries its own
                  headline and price printed across it, and a caption laid
                  over that with only a gentle gradient between reads as a
                  mistake; this puts the words on near-solid ink whatever is
                  behind them, and leaves the picture alone. */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink from-[55%] to-transparent p-4 pt-16 sm:p-5 sm:pt-20">
                <p className="eyebrow-light tracking-[0.16em] sm:tracking-[0.28em]">
                  {cover.count} {noun}
                </p>
                <h3 className="mt-1.5 font-serif text-lg text-cream sm:text-2xl">
                  {collection.name}
                </h3>
                {/* Dropped on a phone, where two tiles to a row leave about
                    130px of line and the tagline wraps to three, pushing the
                    photograph up into a strip. The name and the count carry
                    the tile on their own at that size. */}
                <p className="mt-1.5 hidden text-[0.8125rem] leading-snug text-cream/75 sm:block">
                  {collection.tagline}
                </p>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
