import { BUSINESS } from "@/lib/constants";
import { formatLKR } from "@/lib/format";

export function buildWhatsAppOrderLink(params: {
  orderNumber: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  district: string;
  notes?: string;
  items: {
    productName: string;
    variantLabel: string;
    quantity: number;
    lineTotal: number;
    giftChoice?: string | null;
  }[];
  deliveryFee: number;
  paymentFee: number;
  totalAmount: number;
  paymentMethod?: string;
}) {
  const methodLabel =
    params.paymentMethod === "BANK"
      ? "Bank transfer"
      : params.paymentMethod === "CARD"
        ? "Card (Payzy)"
        : params.paymentMethod === "COD"
          ? "Cash on delivery"
          : null;
  const lines = [
    `Hi Elarenza! I just placed an order.`,
    ``,
    `*Order No:* ${params.orderNumber}`,
    ``,
    `*Order Details*`,
    ...params.items.flatMap((item) => [
      `- ${item.productName} (${item.variantLabel}) x${item.quantity} = ${formatLKR(item.lineTotal)}`,
      ...(item.giftChoice ? [`  + free gift: ${item.giftChoice}`] : []),
    ]),
    `Delivery: ${params.deliveryFee > 0 ? formatLKR(params.deliveryFee) : "Free"}`,
    ...(params.paymentFee > 0 ? [`Payzy fee: ${formatLKR(params.paymentFee)}`] : []),
    `*Total:* ${formatLKR(params.totalAmount)}`,
    ...(methodLabel ? [`*Payment:* ${methodLabel}`] : []),
    ``,
    `*Delivery Details*`,
    `Name: ${params.customerName}`,
    `Phone: ${params.phone}`,
    `Address: ${params.address}`,
    `City: ${params.city}`,
    `District: ${params.district}`,
    ...(params.notes ? [`Notes: ${params.notes}`] : []),
    ``,
    `Please confirm my order. Thank you!`,
  ];

  const text = encodeURIComponent(lines.join("\n"));
  return `https://wa.me/${BUSINESS.phoneWhatsApp}?text=${text}`;
}
