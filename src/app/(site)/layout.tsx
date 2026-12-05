import { CartProvider } from "@/context/CartContext";
import { getFestiveSettings } from "@/lib/settings";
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
  // One query for all five flags. This layout wraps every page on the site,
  // so what it costs, every page costs.
  const { mode: festive, message, snow, decorations, sleigh } =
    await getFestiveSettings();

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
