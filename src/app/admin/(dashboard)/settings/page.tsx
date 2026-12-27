import {
  bankTransferUsable,
  getBankDetails,
  getDeliveryFee,
  getPayzyFeePercent,
  getSeasonalSettings,
} from "@/lib/settings";
import { isPayzyTestMode, payzyConfigured } from "@/lib/payzy";
import DeliveryFeeForm from "@/components/admin/DeliveryFeeForm";
import PayzyFeeForm from "@/components/admin/PayzyFeeForm";
import PayzyStatus from "@/components/admin/PayzyStatus";
import FestiveModeForm from "@/components/admin/FestiveModeForm";
import NewYearModeForm from "@/components/admin/NewYearModeForm";
import BankDetailsForm from "@/components/admin/BankDetailsForm";

// Reads live data from the database on every request, so it must not be
// prerendered at build time.
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const [deliveryFee, payzyFeePercent, seasonal, bankDetails] =
    await Promise.all([
      getDeliveryFee(),
      getPayzyFeePercent(),
      // Both seasons in the one query the storefront layout already makes,
      // rather than one read per checkbox.
      getSeasonalSettings(),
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
          enabled={seasonal.festive.mode}
          message={seasonal.festive.message}
          snow={seasonal.festive.snow}
          decorations={seasonal.festive.decorations}
          sleigh={seasonal.festive.sleigh}
        />
        <NewYearModeForm
          enabled={seasonal.newYear.mode}
          message={seasonal.newYear.message}
          countdown={seasonal.newYear.countdown}
          fireworks={seasonal.newYear.fireworks}
          decorations={seasonal.newYear.decorations}
          confetti={seasonal.newYear.confetti}
          christmasOn={seasonal.festive.mode}
        />
      </div>
    </div>
  );
}
