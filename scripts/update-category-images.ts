import "dotenv/config";
import prisma from "../lib/prisma";

const applyChanges = process.argv.includes("--apply");
const categoryImages = new Map([
  ["ladies-coat", "/images/products/coat1.jpg"],
  ["cord-set", "/images/products/cordset-01.jpg"],
]);
const legacyCategoryImageWhere = {
  OR: [
    { image: { startsWith: "/uploads/" } },
    { image: { startsWith: "/catimage/" } },
  ],
};
const legacyProductImageWhere = {
  OR: [
    { image: { startsWith: "/uploads/" } },
    { image: { startsWith: "/catimage/" } },
  ],
};
const legacyProductImageRowWhere = {
  OR: [
    { url: { startsWith: "/uploads/" } },
    { url: { startsWith: "/catimage/" } },
  ],
};

async function main() {
  const [targetCategories, staleCategories, staleProducts, staleProductImages] =
    await Promise.all([
      prisma.category.findMany({
        where: { slug: { in: [...categoryImages.keys()] } },
        select: { slug: true, image: true },
      }),
      prisma.category.findMany({
        where: legacyCategoryImageWhere,
        select: { slug: true },
      }),
      prisma.product.findMany({
        where: legacyProductImageWhere,
        select: { id: true, name: true, sku: true },
      }),
      prisma.productImage.count({ where: legacyProductImageRowWhere }),
    ]);
  const existingSlugs = new Set(targetCategories.map(({ slug }) => slug));
  const missingSlugs = [...categoryImages.keys()].filter(
    (slug) => !existingSlugs.has(slug)
  );

  console.log(
    JSON.stringify(
      {
        mode: applyChanges ? "apply" : "dry-run",
        targetCategories: [...categoryImages].map(([slug, image]) => ({
          slug,
          image,
          exists: existingSlugs.has(slug),
        })),
        legacyCategoryImages: staleCategories.length,
        legacyProductImages: staleProducts.map(({ name, sku }) => ({
          name,
          sku,
        })),
        legacyProductImageRows: staleProductImages,
      },
      null,
      2
    )
  );

  if (!applyChanges) return;

  const result = await prisma.$transaction(async (tx) => {
    let updatedTargetCategories = 0;
    for (const [slug, image] of categoryImages) {
      const { count } = await tx.category.updateMany({
        where: { slug },
        data: { image },
      });
      updatedTargetCategories += count;
    }

    const clearedCategoryImages = await tx.category.updateMany({
      where: legacyCategoryImageWhere,
      data: { image: null },
    });
    const clearedProductImages = await tx.product.updateMany({
      where: legacyProductImageWhere,
      data: { image: null },
    });
    const deletedProductImageRows = await tx.productImage.deleteMany({
      where: legacyProductImageRowWhere,
    });

    return {
      updatedTargetCategories,
      clearedCategoryImages: clearedCategoryImages.count,
      clearedProductImages: clearedProductImages.count,
      deletedProductImageRows: deletedProductImageRows.count,
    };
  });

  const remainingLegacyReferences = await Promise.all([
    prisma.category.count({ where: legacyCategoryImageWhere }),
    prisma.product.count({ where: legacyProductImageWhere }),
    prisma.productImage.count({ where: legacyProductImageRowWhere }),
  ]);
  const finalCategories = await prisma.category.findMany({
    where: { slug: { in: [...categoryImages.keys()] } },
    select: { slug: true, image: true },
  });
  console.log(
    JSON.stringify(
      { result, finalCategories, remainingLegacyReferences },
      null,
      2
    )
  );

  if (missingSlugs.length > 0) {
    throw new Error(`Missing expected categories: ${missingSlugs.join(", ")}`);
  }
  if (remainingLegacyReferences.some((count) => count > 0)) {
    throw new Error("Legacy image paths remain in category or product records.");
  }
}

main()
  .catch((error: unknown) => {
    console.error("Category image update failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
