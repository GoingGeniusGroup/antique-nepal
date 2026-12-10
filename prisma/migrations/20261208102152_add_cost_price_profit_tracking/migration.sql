ALTER TABLE "products"
ADD COLUMN "costPrice" DECIMAL(10,2);

ALTER TABLE "product_variants"
ADD COLUMN "costPrice" DECIMAL(10,2);

ALTER TABLE "order_items"
ADD COLUMN "costPrice" DECIMAL(10,2);
