import prisma from "@/lib/prisma";
import { unstable_cache } from "next/cache";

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

    return categories.map((category) => ({
      ...category,
      count: category._count.products,
    }));
  },
  ["active-storefront-categories"],
  { revalidate: 3600, tags: ["categories"] }
);
