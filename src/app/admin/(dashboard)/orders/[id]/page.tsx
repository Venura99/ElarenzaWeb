import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatLKR } from "@/lib/format";
import { markOrderPaidAction, updateOrderStatusAction } from "../actions";
import { toWhatsAppNumber } from "@/lib/phone";
import SubmitButton from "@/components/admin/SubmitButton";

// The shop reads dates in its own time, not the server's.
const STOCK_DATE = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Asia/Colombo",
});

const STATUS_OPTIONS = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "COMPLETED",
  "CANCELLED",
];

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await db.query.orders.findFirst({
    where: eq(schema.orders.id, id),
    with: { items: true },
  });

  if (!order) notFound();

  const boundAction = updateOrderStatusAction.bind(null, order.id);
  const markPaid = markOrderPaidAction.bind(null, order.id);

  const awaitingPayment =
    order.paymentStatus !== "PAID" && order.status !== "CANCELLED";

  const METHOD_LABEL: Record<string, string> = {
    COD: "Cash on delivery",
    CARD: "Card (Payzy)",
    BANK: "Bank transfer",
  };

  // When a card payment never got as far as a Payzy session, the reason is
  // recorded on the order so it can be read here rather than in the Worker log.
  let paymentFailure:
    | { failure?: string; mode?: string; shopId?: string | null; at?: string }
    | null = null;
  if (order.paymentStatus === "FAILED" && order.paymentPayload) {
    try {
      const parsed = JSON.parse(order.paymentPayload);
      if (parsed && typeof parsed.failure === "string") paymentFailure = parsed;
    } catch {
      // A payload that is not one of our failure records is simply not shown.
    }
  }

  return (
    <div>
      <h1 className="font-serif text-3xl text-ink">Order {order.orderNumber}</h1>

      {paymentFailure && (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-5">
          <h2 className="font-serif text-lg text-ink">Card payment did not start</h2>
          <p className="mt-1 text-xs uppercase tracking-wide text-red-800">
            {paymentFailure.mode === "live" ? "Live gateway" : "Sandbox gateway"}
            {paymentFailure.shopId ? ` · shop ${paymentFailure.shopId}` : ""}
            {paymentFailure.at ? ` · ${paymentFailure.at}` : ""}
          </p>
          <p className="mt-3 break-words font-mono text-xs text-ink">
            {paymentFailure.failure}
          </p>
          <p className="mt-3 text-sm text-ink-soft">
            Nothing was charged. The customer can be offered cash on delivery.
          </p>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-gold-light/50 bg-white p-6">
          <h2 className="font-serif text-xl text-ink">Items</h2>
          <div className="mt-4 divide-y divide-gold-light/30">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium text-ink">{item.productName}</p>
                  <p className="text-ink-soft">
                    {item.variantLabel} × {item.quantity}
                  </p>
                  {item.giftChoice && (
                    <p className="mt-1 inline-block rounded-sm bg-green-50 px-2 py-0.5 text-xs font-medium text-green-800">
                      Free gift: {item.giftChoice}
                    </p>
                  )}
                </div>
                <p className="font-medium text-ink">{formatLKR(item.lineTotal)}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-2 border-t border-gold-light/40 pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-soft">Subtotal</span>
              <span className="font-medium text-ink">
                {formatLKR(order.totalAmount - order.deliveryFee - order.paymentFee)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-soft">Delivery</span>
              <span className="font-medium text-ink">
                {order.deliveryFee > 0 ? formatLKR(order.deliveryFee) : "Free"}
              </span>
            </div>
            {order.paymentFee > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-soft">Payzy fee</span>
                <span className="font-medium text-ink">{formatLKR(order.paymentFee)}</span>
              </div>
            )}
          </div>
          <div className="mt-3 flex justify-between border-t border-gold-light/40 pt-3 font-serif text-lg text-ink">
            <span>Total</span>
            <span>{formatLKR(order.totalAmount)}</span>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-gold-light/50 bg-white p-6">
            <h2 className="font-serif text-xl text-ink">Customer</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div>
                <dt className="text-ink-soft">Name</dt>
                <dd className="font-medium text-ink">{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-ink-soft">Phone</dt>
                <dd className="font-medium text-ink">{order.phone}</dd>
              </div>
              <div>
                <dt className="text-ink-soft">Address</dt>
                <dd className="font-medium text-ink">
                  {order.address}, {order.city}, {order.district}
                </dd>
              </div>
              {order.notes && (
                <div>
                  <dt className="text-ink-soft">Notes</dt>
                  <dd className="font-medium text-ink">{order.notes}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="rounded-2xl border border-gold-light/50 bg-white p-6">
            <h2 className="font-serif text-xl text-ink">Payment</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Method</dt>
                <dd className="font-medium text-ink">
                  {METHOD_LABEL[order.paymentMethod] ?? order.paymentMethod}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">State</dt>
                <dd
                  className={`font-medium ${
                    order.paymentStatus === "PAID"
                      ? "text-green-700"
                      : order.paymentStatus === "FAILED"
                        ? "text-red-700"
                        : "text-yellow-700"
                  }`}
                >
                  {order.paymentStatus}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Amount</dt>
                <dd className="font-medium text-ink">{formatLKR(order.totalAmount)}</dd>
              </div>
            </dl>

            {order.receiptUrl ? (
              <div className="mt-4">
                <p className="text-sm font-medium text-ink">Transfer slip</p>
                {order.receiptUploadedAt && (
                  <p className="text-xs text-ink-soft">
                    Uploaded {new Date(order.receiptUploadedAt).toLocaleString("en-GB")}
                  </p>
                )}
                <a
                  href={order.receiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 block overflow-hidden rounded-lg border border-gold-light/50"
                >
                  {/* Plain img: an uploaded slip is arbitrary, unoptimised
                      and only ever looked at once, by us. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={order.receiptUrl}
                    alt={`Transfer slip for ${order.orderNumber}`}
                    className="max-h-80 w-full bg-cream-soft object-contain"
                  />
                </a>
                <a
                  href={order.receiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-xs font-medium text-gold-dark hover:underline"
                >
                  Open full size
                </a>
              </div>
            ) : (
              order.paymentMethod === "BANK" && (
                <p className="mt-4 rounded-md bg-yellow-50 px-3 py-2 text-xs text-yellow-800">
                  No slip uploaded yet.
                </p>
              )
            )}

            {awaitingPayment && (
              <form action={markPaid} className="mt-4">
                <SubmitButton
                  pendingLabel="Marking"
                  className="flex w-full items-center justify-center rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60"
                >
                  Mark as Paid
                </SubmitButton>
                <p className="mt-2 text-xs text-ink-soft">
                  Only after you have seen the money arrive. This also moves a
                  pending order to confirmed.
                </p>
              </form>
            )}
          </div>

          <div className="rounded-2xl border border-gold-light/50 bg-white p-6">
            <h2 className="font-serif text-xl text-ink">Status</h2>
            <form action={boundAction} className="mt-3 flex gap-2">
              <select
                name="status"
                // Keyed on the value so confirming a payment, which can move
                // the order to CONFIRMED, remounts the control instead of
                // leaving it showing the status it had on first render.
                key={order.status}
                defaultValue={order.status}
                className="flex-1 rounded-lg border border-gold-light/60 px-3 py-2 text-sm"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <SubmitButton
                pendingLabel="Saving"
                className="flex items-center justify-center rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-cream hover:bg-gold-dark disabled:opacity-60"
              >
                Update
              </SubmitButton>
            </form>
            {order.status === "CANCELLED" && (
              <p className="mt-3 text-xs text-ink-soft">
                {order.stockRestoredAt
                  ? `Stock from this order went back into inventory on ${STOCK_DATE.format(order.stockRestoredAt)}. Re-opening the order takes it out again.`
                  : "This order was cancelled before stock was returned automatically, so its units are still counted as sold. Adjust those products by hand if you need the numbers to match."}
              </p>
            )}
          </div>

          <a
            href={`https://wa.me/${toWhatsAppNumber(order.phone)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-2xl border border-gold-light/50 bg-white p-4 text-center text-sm font-medium text-gold-dark hover:bg-cream-soft"
          >
            Message Customer on WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
