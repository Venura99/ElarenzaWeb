"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Logo from "@/components/site/Logo";
import { useCart } from "@/context/CartContext";
import { COLLECTIONS } from "@/lib/collections";
import { StringLights } from "@/components/site/FestiveDecor";
import { GoldGarland } from "@/components/site/NewYearDecor";

function SearchField({
  id,
  autoFocus = false,
  className = "",
}: {
  id: string;
  autoFocus?: boolean;
  className?: string;
}) {
  return (
    <form action="/shop" role="search" className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">
        Search perfumes
      </label>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" strokeLinecap="round" />
      </svg>
      <input
        id={id}
        type="search"
        name="q"
        autoFocus={autoFocus}
        placeholder="Search a fragrance or brand"
        className="h-10 w-full rounded-full border border-line-strong bg-paper pl-9 pr-4 text-sm text-ink placeholder:text-ink-muted transition focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20"
      />
    </form>
  );
}

const NAV_LINKS = [
  { href: "/shop", label: "Shop" },
  { href: "/brands", label: "Brands" },
  { href: "/feedback", label: "Reviews" },
  { href: "/faq", label: "FAQ" },
  { href: "/about", label: "About" },
];

export default function Header({
  festive = false,
  decorations = false,
  newYear = false,
  newYearDecorations = false,
}: {
  festive?: boolean;
  decorations?: boolean;
  newYear?: boolean;
  newYearDecorations?: boolean;
}) {
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();

  // There is one strip of space under the header and both seasons want it.
  // Hanging a garland of stars through a run of Christmas bulbs would read
  // as neither, so New Year takes it when both are on — it is the nearer
  // event, and the one the shop has just switched on.
  const showGarland = newYear && newYearDecorations;
  const showLights = festive && decorations && !showGarland;

  // The header sits over the dark hero at the top of the home page, so it
  // stays borderless until the page moves and only then takes its hairline
  // and backdrop. Without this it reads as a strip pasted over the image.
  useEffect(() => {
    const onScroll = () => {
      const past = window.scrollY > 8;
      setScrolled(past);
      // Back at the top the collections row is open again and carries its own
      // search field, so leaving the panel up would show two boxes at once.
      if (!past) setSearchOpen(false);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // A route change while the drawer is open would otherwise leave it covering
  // the new page.
  useEffect(() => {
    setOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  // Escape closes the search panel, which otherwise only goes away by its own
  // button or by scrolling back to the top.
  useEffect(() => {
    if (!searchOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSearchOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-300 ${
        scrolled || open
          ? "border-b border-line bg-cream/90 backdrop-blur-md"
          : "border-b border-transparent bg-cream"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:h-20 sm:px-6">
        <Logo
          size="sm"
          festive={festive && decorations}
          newYear={showGarland}
        />

        <nav className="ml-auto hidden items-center gap-9 md:flex" aria-label="Main">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={`relative py-1 text-[0.8125rem] font-medium uppercase tracking-[0.12em] transition-colors after:absolute after:-bottom-0.5 after:left-0 after:h-px after:bg-gold after:transition-all ${
                isActive(link.href)
                  ? "text-ink after:w-full"
                  : "text-ink-soft after:w-0 hover:text-ink hover:after:w-full"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 md:ml-8">
          {/* The search field lives in the collections row below, which folds
              away once the page moves. This grows into its place there rather
              than sending anyone back to the top to look for it. */}
          <button
            type="button"
            aria-label="Search perfumes"
            aria-expanded={searchOpen}
            inert={!scrolled}
            onClick={() => setSearchOpen((v) => !v)}
            className={`hidden h-10 items-center justify-center overflow-hidden rounded-md border-line-strong text-ink transition-all duration-300 hover:border-ink md:inline-flex ${
              scrolled ? "w-10 border opacity-100" : "w-0 border-0 opacity-0"
            }`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              className="h-4 w-4 shrink-0"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
          </button>

          <Link
            href="/cart"
            aria-label={count > 0 ? `Cart, ${count} items` : "Cart"}
            className="relative inline-flex h-10 items-center gap-2 rounded-md border border-line-strong px-3.5 text-[0.8125rem] font-medium text-ink transition hover:border-ink sm:px-4"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="h-4 w-4"
            >
              <path d="M6 7h12l-1 13H7L6 7Z" strokeLinejoin="round" />
              <path d="M9 7a3 3 0 0 1 6 0" strokeLinecap="round" />
            </svg>
            <span className="hidden sm:inline">Cart</span>
            {count > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[0.6875rem] font-semibold text-cream">
                {count}
              </span>
            )}
          </Link>

          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line-strong text-ink transition hover:border-ink md:hidden"
          >
            <span className="sr-only">Menu</span>
            <span className="relative block h-3.5 w-4">
              <span
                className={`absolute left-0 block h-px w-4 bg-current transition-all duration-300 ${
                  open ? "top-1.5 rotate-45" : "top-0"
                }`}
              />
              <span
                className={`absolute left-0 top-1.5 block h-px w-4 bg-current transition-opacity duration-200 ${
                  open ? "opacity-0" : "opacity-100"
                }`}
              />
              <span
                className={`absolute left-0 block h-px w-4 bg-current transition-all duration-300 ${
                  open ? "top-1.5 -rotate-45" : "top-3"
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Shown only while the row that normally holds the field is folded
          away, so the site never presents two search boxes at once. */}
      {scrolled && searchOpen && (
        <div className="hidden border-t border-line md:block">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-3">
            <SearchField id="header-search" autoFocus className="flex-1" />
            <button
              type="button"
              aria-label="Close search"
              onClick={() => setSearchOpen(false)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line-strong text-ink-soft transition hover:border-ink hover:text-ink"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="h-4 w-4"
              >
                <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Worth having on arrival and pure chrome once you are reading, so the
          whole strip folds away as soon as the page moves. Animating the grid
          row from 1fr to 0fr collapses it smoothly without anything having to
          measure the content first. */}
      <div
        inert={scrolled}
        className={`hidden overflow-hidden border-t transition-all duration-300 md:grid ${
          scrolled
            ? "grid-rows-[0fr] border-t-transparent opacity-0"
            : "grid-rows-[1fr] border-t-line/70 opacity-100"
        }`}
      >
        <div className="min-h-0">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-6">
          <nav aria-label="Collections" className="flex items-center gap-6 py-2.5">
            {COLLECTIONS.map((collection) => (
              <Link
                key={collection.slug}
                href={`/collections/${collection.slug}`}
                aria-current={
                  pathname === `/collections/${collection.slug}` ? "page" : undefined
                }
                className={`text-[0.8125rem] transition-colors ${
                  pathname === `/collections/${collection.slug}`
                    ? "text-gold-dark"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                {collection.name}
              </Link>
            ))}
          </nav>
          <SearchField id="site-search" className="ml-auto w-64 py-2" />
        </div>
        </div>
      </div>

      {(showGarland || showLights) && (
        <div className="absolute inset-x-0 bottom-0 translate-y-1/2">
          {showGarland ? <GoldGarland /> : <StringLights />}
        </div>
      )}

      {open && (
        <nav
          id="mobile-menu"
          aria-label="Main"
          className="border-t border-line bg-cream md:hidden"
        >
          <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto px-4 pb-8 pt-4">
            <SearchField id="mobile-search" className="mb-4" />

            <ul className="space-y-1">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={isActive(link.href) ? "page" : undefined}
                    className={`block rounded-md px-3 py-3 text-sm font-medium uppercase tracking-[0.12em] ${
                      isActive(link.href)
                        ? "bg-cream-soft text-ink"
                        : "text-ink-soft hover:bg-cream-soft hover:text-ink"
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            <p className="eyebrow mt-6 px-3">Collections</p>
            <ul className="mt-2 grid grid-cols-2 gap-1">
              {COLLECTIONS.map((collection) => (
                <li key={collection.slug}>
                  <Link
                    href={`/collections/${collection.slug}`}
                    className="block rounded-md px-3 py-2.5 text-sm text-ink-soft hover:bg-cream-soft hover:text-ink"
                  >
                    {collection.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      )}
    </header>
  );
}
