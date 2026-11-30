-- Which sizes a product's discount applies to.
--
-- The discount percentage stays on Product, so it is still typed once and
-- cleared once. This says which variants it reaches: a shop will often cut
-- the full bottle while leaving decants, which are already priced keenly,
-- exactly where they are.
--
-- Defaults to 1 so every existing variant keeps the behaviour it has today.
ALTER TABLE "ProductVariant" ADD COLUMN "discountApplies" INTEGER NOT NULL DEFAULT 1;
