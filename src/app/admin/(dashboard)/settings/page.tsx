import {
  bankTransferUsable,
  getBankDetails,
  getDeliveryFee,
  getFestiveDecor,
  getFestiveMessage,
  getFestiveMode,
  getFestiveSleigh,
  getFestiveSnow,
  getPayzyFeePercent,
} from "@/lib/settings";
import { isPayzyTestMode, payzyConfigured } from "@/lib/payzy";
import DeliveryFeeForm from "@/components/admin/DeliveryFeeForm";
import PayzyFeeForm from "@/components/admin/PayzyFeeForm";
import PayzyStatus from "@/components/admin/PayzyStatus";
import FestiveModeForm from "@/components/admin/FestiveModeForm";
import BankDetailsForm from "@/components/admin/BankDetailsForm";

// Reads live data from the database on every request, so it must not be
// prerendered at build time.
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const [
    deliveryFee,
    payzyFeePercent,
    festiveMode,
    festiveMessage,
    festiveSnow,
    festiveDecor,
    festiveSleigh,
    bankDetails,
  ] = await Promise.all([
    getDeliveryFee(),
    getPayzyFeePercent(),
    getFestiveMode(),
    getFestiveMessage(),
    getFestiveSnow(),
    getFestiveDecor(),
    getFestiveSleigh(),
    getBankDetails(),
  ]);

  return (
    <div>
      <h1 className="font-serif text-3xl text-ink">Settings</h1>
      <div className="mt-6 max-w-xl space-y-6">
        <PayzyStatus
          configured={payzyConfigured()}
          testMode={isPayzyTestMode()}
          shopId={process.env.PAYZY_SHOP_ID ?? null}
        />
        <DeliveryFeeForm currentFee={deliveryFee} />
        <PayzyFeeForm currentPercent={payzyFeePercent} />
        <BankDetailsForm
          details={bankDetails}
          usable={bankTransferUsable(bankDetails)}
        />
        <FestiveModeForm
          enabled={festiveMode}
          message={festiveMessage}
          snow={festiveSnow}
          decorations={festiveDecor}
          sleigh={festiveSleigh}
        />
      </div>
    </div>
  );
}
