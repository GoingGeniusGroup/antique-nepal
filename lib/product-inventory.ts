import { Prisma } from "@prisma/client";

type ProductInventoryClient = Prisma.TransactionClient;

export async function ensureDefaultProductInventory(
  tx: ProductInventoryClient,
  {
    productId,
    productSku,
    price,
    quantity,
  }: {
    productId: string;
    productSku: string;
    price: number | Prisma.Decimal;
    quantity: number;
  }
) {
  let variant = await tx.productVariant.findFirst({
    where: { productId, name: "Default" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  if (!variant) {
    const baseSku = productSku.trim() || `${productId}-DEFAULT`;
    let sku = baseSku;
    let suffix = 1;
    while (await tx.productVariant.findUnique({ where: { sku } })) {
      sku = `${baseSku}-DEFAULT-${suffix}`;
      suffix += 1;
    }

    variant = await tx.productVariant.create({
      data: {
        productId,
        sku,
        name: "Default",
        price,
        isActive: true,
      },
      select: { id: true },
    });
  } else {
    await tx.productVariant.update({
      where: { id: variant.id },
      data: { price },
    });
  }

  await tx.inventory.upsert({
    where: { productVariantId: variant.id },
    create: {
      productVariantId: variant.id,
      quantity,
      reservedQuantity: 0,
    },
    update: { quantity },
  });

  return variant;
}
