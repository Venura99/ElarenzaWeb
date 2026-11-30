import type { Metadata } from "next";
import {
  bankTransferUsable,
  getBankDetails,
  getDeliveryFee,
  getPayzyFeePercent,
} from "@/lib/settings";
import { payzyConfigured } from "@/lib/payzy";
import CheckoutClient from "./CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

// The delivery charge is read per request so a change in the admin panel
// applies to the next checkout immediately.
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const [deliveryFee, payzyFeePercent, bank] = await Promise.all([
    getDeliveryFee(),
    getPayzyFeePercent(),
    getBankDetails(),
  ]);

  return (
    <CheckoutClient
      deliveryFee={deliveryFee}
      onlinePaymentAvailable={payzyConfigured()}
      payzyFeePercent={payzyFeePercent}
      bankTransferAvailable={bankTransferUsable(bank)}
    />
  );
}
