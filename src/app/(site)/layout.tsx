import { CartProvider } from "@/context/CartContext";
import {
  getFestiveDecor,
  getFestiveMessage,
  getFestiveMode,
  getFestiveSleigh,
  getFestiveSnow,
} from "@/lib/settings";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import WhatsAppFab from "@/components/site/WhatsAppFab";
import AnnouncementBar from "@/components/site/AnnouncementBar";
import Snowfall from "@/components/site/Snowfall";
import SantaSleigh from "@/components/site/SantaSleigh";

// The festive flags are read per request so switching them in the admin panel
// takes effect without a deploy.
export const dynamic = "force-dynamic";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const festive = await getFestiveMode();

  // The rest is only read when the master switch is on, so the ordinary site
  // costs no extra queries.
  const [message, snow, decorations, sleigh] = festive
    ? await Promise.all([
        getFestiveMessage(),
        getFestiveSnow(),
        getFestiveDecor(),
        getFestiveSleigh(),
      ])
    : ["", false, false, false];

  return (
    <CartProvider>
      {festive && message && <AnnouncementBar message={message} />}
      <Header festive={festive} decorations={decorations} />
      <main className="flex-1">{children}</main>
      <Footer />
      <WhatsAppFab />
      {festive && snow && <Snowfall />}
      {festive && sleigh && <SantaSleigh />}
    </CartProvider>
  );
}
