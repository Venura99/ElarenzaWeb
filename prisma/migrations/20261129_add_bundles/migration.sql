-- Bundle / gift-set support.
--
-- Both columns are nullable additions, so existing rows are untouched and the
-- previous build keeps working against this schema.

-- What the contents would cost bought separately. Rendered struck through next
-- to the price so the saving is visible. NULL means "no comparison price".
ALTER TABLE "ProductVariant" ADD COLUMN "compareAtPrice" REAL;

-- One line per included item, shown as a ticked list on a bundle's page.
ALTER TABLE "Product" ADD COLUMN "bundleIncludes" TEXT;
