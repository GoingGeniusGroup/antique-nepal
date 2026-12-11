export const CATEGORY_OPTIONS = [
  { slug: "tops", name: "Tops", image: "/images/products/kurthino7.jpg" },
  {
    slug: "kurthi-set",
    name: "Kurthi Set",
    image: "/images/products/kurthaset-8.jpg",
  },
  {
    slug: "cord-set",
    name: "Cord Set",
    image: "/images/products/cordset-01.jpg",
  },
  {
    slug: "ladies-coat",
    name: "Ladies Coat",
    image: "/images/products/coat1.jpg",
  },
  { slug: "sweater", name: "Sweater", image: "/images/products/sweater1.jpg" },
  {
    slug: "hand-bags",
    name: "Hand Bags",
    image: "/images/products/handbag4.jpg",
  },
] as const;

export function getCategoryDisplayName(categoryName: string): string {
  const normalizedName = categoryName.trim().toLowerCase();
  return (
    CATEGORY_OPTIONS.find(
      ({ name, slug }) =>
        name.toLowerCase() === normalizedName || slug === normalizedName
    )?.name ?? categoryName
  );
}

export function getCategoryImage(categoryName: string): string | undefined {
  const normalizedName = categoryName.trim().toLowerCase();
  return CATEGORY_OPTIONS.find(
    ({ name, slug }) =>
      name.toLowerCase() === normalizedName || slug === normalizedName
  )?.image;
}

export function isDeletedCategoryImage(image: string | null | undefined): boolean {
  return image?.startsWith("/uploads/") || image?.startsWith("/catimage/") || false;
}

export function orderCategories<
  T extends { slug: string; name: string; image?: string | null },
>(
  categories: T[]
): Array<T & { name: string; image: string }> {
  const categoriesBySlug = new Map(
    categories.map((category) => [category.slug, category])
  );

  return CATEGORY_OPTIONS.flatMap(({ slug, name, image }) => {
    const category = categoriesBySlug.get(slug);
    const categoryImage = category?.image;
    return category
      ? [
          {
            ...category,
            name,
            image:
              categoryImage && !isDeletedCategoryImage(categoryImage)
                ? categoryImage
                : image,
          },
        ]
      : [];
  });
}
