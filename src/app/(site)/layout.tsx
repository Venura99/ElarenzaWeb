import { CartProvider } from "@/context/CartContext";
import { getFestiveMessage, getFestiveMode } from "@/lib/settings";
import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import WhatsAppFab from "@/components/site/WhatsAppFab";
import AnnouncementBar from "@/components/site/AnnouncementBar";

// The festive flag is read per request so switching it in the admin panel
// takes effect without a deploy.
export const dynamic = "force-dynamic";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const festive = await getFestiveMode();
  const message = festive ? await getFestiveMessage() : "";

  return (
    <CartProvider>
      {festive && message && <AnnouncementBar message={message} />}
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <WhatsAppFab />
    </CartProvider>
  );
}
