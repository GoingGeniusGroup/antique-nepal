import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { ensureDefaultProductInventory } from "../lib/product-inventory";

const prisma = new PrismaClient();
const applyChanges = process.argv.includes("--apply");

async function main() {
  const products = await prisma.product.findMany({
    select: {
      id: true,
      sku: true,
      price: true,
      stockQuantity: true,
      variants: {
        select: {
          id: true,
          name: true,
          inventory: { select: { id: true, quantity: true } },
        },
      },
    },
  });

  const plan = products.map((product) => {
    const defaultVariant = product.variants.find(
      (variant) => variant.name === "Default"
    );
    return {
      productId: product.id,
      createDefaultVariant: !defaultVariant,
      createInventoryRows:
        product.variants.filter((variant) => !variant.inventory).length +
        (defaultVariant ? 0 : 1),
    };
  });

  console.log(
    JSON.stringify(
      {
        mode: applyChanges ? "apply" : "dry-run",
        products: products.length,
        missingDefaultVariants: plan.filter((item) => item.createDefaultVariant)
          .length,
        missingInventoryRows: plan.reduce(
          (total, item) => total + item.createInventoryRows,
          0
        ),
      },
      null,
      2
    )
  );

  if (!applyChanges) return;

  for (const product of products) {
    await prisma.$transaction(async (tx) => {
      const current = await tx.product.findUnique({
        where: { id: product.id },
        select: {
          id: true,
          sku: true,
          price: true,
          stockQuantity: true,
          variants: {
            where: { name: "Default" },
            orderBy: { createdAt: "asc" },
            take: 1,
            select: {
              id: true,
              inventory: { select: { quantity: true } },
            },
          },
        },
      });

      if (!current) return;

      const defaultVariant = await ensureDefaultProductInventory(tx, {
        productId: current.id,
        productSku: current.sku,
        price: current.price,
        quantity:
          current.variants[0]?.inventory?.quantity ?? current.stockQuantity,
      });

      const variants = await tx.productVariant.findMany({
        where: { productId: current.id },
        select: {
          id: true,
          inventory: { select: { id: true } },
        },
      });

      for (const variant of variants) {
        if (variant.id === defaultVariant.id) continue;

        await tx.inventory.upsert({
          where: { productVariantId: variant.id },
          create: {
            productVariantId: variant.id,
            quantity: 0,
            reservedQuantity: 0,
          },
          update: {},
        });
      }
    });
  }

  console.log("Product variant inventory backfill completed.");
}

main()
  .catch((error: unknown) => {
    console.error("Product inventory backfill failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
