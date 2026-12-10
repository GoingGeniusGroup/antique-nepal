import { z } from "zod";

const optionalCostPrice = z.preprocess(
  (value) => (value === "" ? null : value),
  z.coerce.number().nonnegative("Cost price cannot be negative").nullable().optional()
);

export const variantSchema = z.object({
  productId: z.string().min(1, "Product ID is required"),
  sku: z.string().min(1, "SKU is required"),
  name: z.string().min(1, "Variant name is required"),
  price: z.number().min(0, "Price must be positive").optional().nullable(),
  costPrice: optionalCostPrice,
  color: z.string().optional().nullable(),
  size: z.string().optional().nullable(),
});

// For PATCH (partial update allowed)
export const variantUpdateSchema = variantSchema.partial();
