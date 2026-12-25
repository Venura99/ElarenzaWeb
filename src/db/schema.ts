import { relations } from "drizzle-orm";
import { sqliteTable, text, integer, real, customType } from "drizzle-orm/sqlite-core";

// Mirrors the tables Prisma already created in Turso, so no data migration is
// needed. Column names must match the existing schema exactly.

// Prisma writes SQLite DateTime values as ISO-8601 *text*, not epoch integers,
// so the existing rows must be read and written in that same shape.
const isoTimestamp = customType<{ data: Date; driverData: string }>({
  dataType() {
    return "text";
  },
  toDriver(value) {
    return value.toISOString();
  },
  fromDriver(value) {
    return new Date(value);
  },
});

export const products = sqliteTable("Product", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  brand: text("brand").notNull(),
  description: text("description").notNull(),
  gender: text("gender").notNull().default("UNISEX"),
  concentration: text("concentration").notNull().default("Eau de Parfum"),
  topNotes: text("topNotes").notNull().default(""),
  middleNotes: text("middleNotes").notNull().default(""),
  baseNotes: text("baseNotes").notNull().default(""),
  featured: integer("featured", { mode: "boolean" }).notNull().default(false),
  isActive: integer("isActive", { mode: "boolean" }).notNull().default(true),
  // One included item per line. Only filled in for bundles / gift sets.
  bundleIncludes: text("bundleIncludes"),
  // Last day the product can be bought, as YYYY-MM-DD in Sri Lankan time.
  // NULL means it is always available.
  availableUntil: text("availableUntil"),
  // Discounted bundles are usually prepaid only.
  codAllowed: integer("codAllowed", { mode: "boolean" }).notNull().default(true),
  // One free-gift option per line; the customer picks exactly one.
  giftOptions: text("giftOptions"),
  // Whole percent off the normal price. 0 means no discount.
  discountPercent: integer("discountPercent").notNull().default(0),
  // Last day of the discount, YYYY-MM-DD. NULL means it runs until cleared.
  discountUntil: text("discountUntil"),
  createdAt: isoTimestamp("createdAt").notNull(),
  updatedAt: isoTimestamp("updatedAt").notNull(),
});

export const productImages = sqliteTable("ProductImage", {
  id: text("id").primaryKey(),
  url: text("url").notNull(),
  publicId: text("publicId"),
  position: integer("position").notNull().default(0),
  productId: text("productId").notNull(),
});

export const productVariants = sqliteTable("ProductVariant", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  sizeMl: integer("sizeMl").notNull(),
  price: real("price").notNull(),
  // What this would cost bought as separate items. Rendered struck through
  // beside the price. NULL means there is no comparison to draw.
  compareAtPrice: real("compareAtPrice"),
  // Whether the product's discount reaches this size. Defaults to true, so
  // a discount with nothing unticked behaves as it always has.
  discountApplies: integer("discountApplies", { mode: "boolean" }).notNull().default(true),
  stock: integer("stock").notNull().default(0),
  productId: text("productId").notNull(),
});

export const orders = sqliteTable("Order", {
  id: text("id").primaryKey(),
  orderNumber: text("orderNumber").notNull().unique(),
  customerName: text("customerName").notNull(),
  phone: text("phone").notNull(),
  address: text("address").notNull(),
  city: text("city").notNull(),
  district: text("district").notNull(),
  notes: text("notes").notNull().default(""),
  status: text("status").notNull().default("PENDING"),
  // Captured per order so that changing the current delivery charge never
  // rewrites what past customers were quoted. totalAmount includes it.
  deliveryFee: real("deliveryFee").notNull().default(0),
  totalAmount: real("totalAmount").notNull(),
  // COD or CARD. Existing orders predate online payment, so COD is the default.
  paymentMethod: text("paymentMethod").notNull().default("COD"),
  // PENDING until the gateway confirms; PAID / FAILED afterwards.
  paymentStatus: text("paymentStatus").notNull().default("PENDING"),
  // The exact field values sent to Payzy. The signature it returns is computed
  // over these, so they must be replayed verbatim to verify the callback.
  // Gateway fee charged on card orders, captured per order so a later rate
  // change never rewrites what a customer was quoted.
  paymentFee: real("paymentFee").notNull().default(0),
  paymentPayload: text("paymentPayload"),
  paymentReference: text("paymentReference"),
  // Bank transfer slip uploaded by the customer after ordering.
  receiptUrl: text("receiptUrl"),
  receiptPublicId: text("receiptPublicId"),
  receiptUploadedAt: text("receiptUploadedAt"),
  paidAt: isoTimestamp("paidAt"),
  // Set when a cancellation put this order’s stock back, so a second
  // cancellation cannot return it twice and un-cancelling knows to take it
  // again. NULL on orders cancelled before stock was ever returned.
  stockRestoredAt: isoTimestamp("stockRestoredAt"),
  createdAt: isoTimestamp("createdAt").notNull(),
  updatedAt: isoTimestamp("updatedAt").notNull(),
});

// Simple key/value store for values the shop owner can change at runtime.
export const settings = sqliteTable("Setting", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const orderItems = sqliteTable("OrderItem", {
  id: text("id").primaryKey(),
  orderId: text("orderId").notNull(),
  productName: text("productName").notNull(),
  variantLabel: text("variantLabel").notNull(),
  unitPrice: real("unitPrice").notNull(),
  quantity: integer("quantity").notNull(),
  lineTotal: real("lineTotal").notNull(),
  // The free gift chosen for this line, when the product offered a choice.
  giftChoice: text("giftChoice"),
  // The variant sold. NULL on lines from before it was recorded.
  variantId: text("variantId"),
});

export const feedback = sqliteTable("Feedback", {
  id: text("id").primaryKey(),
  customerName: text("customerName").notNull(),
  rating: integer("rating").notNull(),
  message: text("message").notNull(),
  isApproved: integer("isApproved", { mode: "boolean" }).notNull().default(false),
  createdAt: isoTimestamp("createdAt").notNull(),
});

export const feedbackImages = sqliteTable("FeedbackImage", {
  id: text("id").primaryKey(),
  url: text("url").notNull(),
  publicId: text("publicId"),
  feedbackId: text("feedbackId").notNull(),
});

export const productsRelations = relations(products, ({ many }) => ({
  images: many(productImages),
  variants: many(productVariants),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, {
    fields: [productImages.productId],
    references: [products.id],
  }),
}));

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
}));

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));

export const feedbackRelations = relations(feedback, ({ many }) => ({
  images: many(feedbackImages),
}));

export const feedbackImagesRelations = relations(feedbackImages, ({ one }) => ({
  feedback: one(feedback, {
    fields: [feedbackImages.feedbackId],
    references: [feedback.id],
  }),
}));
