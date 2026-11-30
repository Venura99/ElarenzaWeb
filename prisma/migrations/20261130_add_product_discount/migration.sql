-- Per-product discount.
--
-- A percentage off the normal price rather than a second price to type in:
-- the normal price stays in ProductVariant.price and remains the figure
-- struck through, so ending a sale is clearing one field rather than
-- retyping every variant from memory.

-- 0 means no discount. Whole percent, 1-90.
ALTER TABLE "Product" ADD COLUMN "discountPercent" INTEGER NOT NULL DEFAULT 0;

-- Optional last day of the discount, YYYY-MM-DD in Sri Lankan time. After it
-- passes the price returns to normal on its own. NULL means it runs until
-- someone clears it.
ALTER TABLE "Product" ADD COLUMN "discountUntil" TEXT;
