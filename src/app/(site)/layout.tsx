import { CartProvider } from "@/context/CartContext";
import { getSeasonalSettings } from "@/lib/settings";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import WhatsAppFab from "@/components/site/WhatsAppFab";
import AnnouncementBar from "@/components/site/AnnouncementBar";
import Snowfall from "@/components/site/Snowfall";
import SantaSleigh from "@/components/site/SantaSleigh";
import Fireworks from "@/components/site/Fireworks";
import NewYearConfetti from "@/components/site/NewYearConfetti";
import NewYearCountdown from "@/components/site/NewYearCountdown";

// The seasonal flags are read per request so switching them in the admin
// panel takes effect without a deploy.
export const dynamic = "force-dynamic";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // One query for all eleven flags. This layout wraps every page on the site,
  // so what it costs, every page costs.
  const { festive, newYear } = await getSeasonalSettings();

  // Two seasons, one notice bar. The bar remembers a dismissal against the
  // message text under a single key, so stacking a second one would mean
  // closing either closes both — and two strips above the header is a lot of
  // chrome before anybody has seen a perfume. New Year takes the slot when
  // both are on, on the same reasoning as the garland.
  const notice =
    newYear.mode && newYear.message
      ? newYear.message
      : festive.mode && festive.message
        ? festive.message
        : null;

  return (
    <CartProvider>
      {notice && <AnnouncementBar message={notice} />}
      <Header
        festive={festive.mode}
        decorations={festive.decorations}
        newYear={newYear.mode}
        newYearDecorations={newYear.decorations}
      />
      {newYear.mode && newYear.countdown && <NewYearCountdown />}
      <main className="flex-1">{children}</main>
      <Footer newYear={newYear.mode && newYear.decorations} />
      <WhatsAppFab />
      {/* Snow and fireworks are left to run together on purpose: a gold burst
          through falling snow is exactly what the last week of December looks
          like, and both are sparse enough that the pair costs less than the
          sleigh did on its own. */}
      {festive.mode && festive.snow && <Snowfall />}
      {festive.mode && festive.sleigh && <SantaSleigh />}
      {newYear.mode && newYear.fireworks && <Fireworks />}
      {newYear.mode && newYear.confetti && <NewYearConfetti />}
    </CartProvider>
  );
}
