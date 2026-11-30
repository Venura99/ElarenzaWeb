-- Offer rules and bank transfer.
--
-- All additive: nullable, or defaulted. Existing rows are untouched and code
-- deployed before these existed keeps working.

-- The last day an offer can be bought, as YYYY-MM-DD. NULL means no end date.
-- Compared against the current date in Asia/Colombo, so "valid until 31st
-- December" means through the end of that day in Sri Lanka.
ALTER TABLE "Product" ADD COLUMN "availableUntil" TEXT;

-- Whether cash on delivery may be used for this product. Bundles sold at a
-- discount are usually prepaid only.
ALTER TABLE "Product" ADD COLUMN "codAllowed" INTEGER NOT NULL DEFAULT 1;

-- One free-gift option per line. When set, the customer picks exactly one
-- before the product can be added to the cart.
ALTER TABLE "Product" ADD COLUMN "giftOptions" TEXT;

-- The bank transfer receipt the customer uploads after ordering.
ALTER TABLE "Order" ADD COLUMN "receiptUrl" TEXT;
ALTER TABLE "Order" ADD COLUMN "receiptPublicId" TEXT;
ALTER TABLE "Order" ADD COLUMN "receiptUploadedAt" TEXT;

-- Which gift the customer chose for this line.
ALTER TABLE "OrderItem" ADD COLUMN "giftChoice" TEXT;
