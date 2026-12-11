import { existsSync } from "node:fs";
import path from "node:path";
import prisma from "@/lib/prisma";
import { getCategoryImage, isDeletedCategoryImage } from "@/data/category-options";
import { unstable_cache } from "next/cache";

function isMissingPublicImage(image: string) {
  if (!image.startsWith("/")) return false;

  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(image, "http://localhost").pathname);
  } catch {
    return true;
  }

  const publicDirectory = path.resolve(process.cwd(), "public");
  const imagePath = path.resolve(publicDirectory, `.${pathname}`);
  return (
    !imagePath.startsWith(`${publicDirectory}${path.sep}`) ||
    !existsSync(imagePath)
  );
}

export const getActiveStorefrontCategories = unstable_cache(
  async () => {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        image: true,
        displayOrder: true,
        _count: { select: { products: true } },
      },
    });

    return categories.map((category) => {
      const categoryImage = category.image;
      const image =
        !categoryImage ||
        isDeletedCategoryImage(categoryImage) ||
        isMissingPublicImage(categoryImage)
          ? getCategoryImage(category.slug) ?? null
          : categoryImage;

      return {
        ...category,
        image,
        count: category._count.products,
      };
    });
  },
  ["active-storefront-categories"],
  { revalidate: 3600, tags: ["categories"] }
);
