import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";

// Adjust these weights to change the importance of each metric
const WEIGHTS = {
  VIEW_COUNT: 0.2,
  WISHLIST_COUNT: 0.4,
  REVIEW_COUNT: 0.3,
  AVERAGE_RATING: 0.1,
};

const formatImageUrl = (url: string | undefined) => {
  if (!url) return "/product_placeholder.jpeg";
  const cleanUrl = url.trim().replace(/^["']|["']$/g, "").replace(/^\/+/g, "");
  return cleanUrl.startsWith("http") ? cleanUrl : `/${cleanUrl}`;
};

const normalizeCategory = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

const spotlightCategories = [
  {
    label: "Kurthi Set",
    matches: new Set(["kurthiset"]),
  },
  {
    label: "Hand Bag",
    matches: new Set(["handbags", "handbag"]),
  },
  {
    label: "Coat",
    matches: new Set(["coat", "ladiescoat", "coats"]),
  },
] as const;

export async function getHomepageSpotlightProducts() {
  return unstable_cache(
    async () => {
      try {
        const productsQuery = {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            slug: true,
            price: true,
            description: true,
            isFeatured: true,
            viewCount: true,
            createdAt: true,
            images: {
              take: 1,
              where: { url: { not: "" } },
              orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }],
              select: { url: true },
            },
            categories: {
              select: {
                category: {
                  select: { name: true, slug: true },
                },
              },
            },
            _count: { select: { wishlistItems: true } },
          },
        } satisfies Prisma.ProductFindManyArgs;

        const [products, reviewRatings] = await Promise.all([
          prisma.product.findMany(productsQuery),
          prisma.review.groupBy({
            by: ["productId"],
            _avg: { rating: true },
            _count: { _all: true },
          }),
        ]);
        const reviewStats = new Map(
          reviewRatings.map((review) => [
            review.productId,
            {
              count: review._count._all,
              averageRating: review._avg.rating ?? 0,
            },
          ])
        );
        const rankedProducts = products
          .map((product) => {
            const review = reviewStats.get(product.id);
            const popularityScore =
              product.viewCount * WEIGHTS.VIEW_COUNT +
              product._count.wishlistItems * WEIGHTS.WISHLIST_COUNT +
              (review?.count ?? 0) * WEIGHTS.REVIEW_COUNT +
              (review?.averageRating ?? 0) * WEIGHTS.AVERAGE_RATING;

            return { ...product, popularityScore };
          })
          .sort(
            (a, b) =>
              Number(b.isFeatured) - Number(a.isFeatured) ||
              b.popularityScore - a.popularityScore ||
              b.createdAt.getTime() - a.createdAt.getTime() ||
              a.id.localeCompare(b.id)
          );

        const selectedIds = new Set<string>();

        return spotlightCategories.flatMap((slot) => {
          const matchesSlot = (product: (typeof rankedProducts)[number]) =>
            product.categories.some(({ category }) =>
              [category.name, category.slug].some((value) =>
                slot.matches.has(normalizeCategory(value))
              )
            );
          const product =
            rankedProducts.find(
              (candidate) =>
                !selectedIds.has(candidate.id) && matchesSlot(candidate)
            ) ?? rankedProducts.find((candidate) => !selectedIds.has(candidate.id));

          if (!product) return [];
          selectedIds.add(product.id);

          const fallbackCategory = product.categories[0]?.category.name;
          const tag = matchesSlot(product)
            ? slot.label
            : fallbackCategory || "Featured";

          return [
            {
              id: product.id,
              name: product.name,
              slug: product.slug,
              price: Number(product.price),
              description: product.description,
              images: product.images.map((image) => ({
                url: formatImageUrl(image.url),
              })),
              popularityScore: product.popularityScore,
              tag,
            },
          ];
        });
      } catch (error) {
        console.error("[GET_HOMEPAGE_SPOTLIGHT_PRODUCTS_ERROR]", error);
        return [];
      }
    },
    ["homepage-spotlight-products"],
    {
      revalidate: 3600,
      tags: ["products"],
    }
  )();
}

export async function getPopularProduct() {
  return unstable_cache(async () => {
    try {
    const productsQuery = {
      where: {
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        description: true,
        viewCount: true,
        images: {
          take: 1,
          where: { url: { not: "" } },
          orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }],
          select: { url: true },
        },
        _count: { select: { wishlistItems: true } },
      },
    } satisfies Prisma.ProductFindManyArgs;

    const [products, reviewRatings] = await Promise.all([
      prisma.product.findMany(productsQuery),
      prisma.review.groupBy({
        by: ["productId"],
        _avg: { rating: true },
        _count: { _all: true },
      }),
    ]);
    const reviewStats = new Map(
      reviewRatings.map((review) => [
        review.productId,
        {
          count: review._count._all,
          averageRating: review._avg.rating ?? 0,
        },
      ])
    );

    const productsWithPopularity = products.map((product) => {
      const { count: reviewCount = 0, averageRating = 0 } =
        reviewStats.get(product.id) ?? {};
      const wishlistCount = product._count.wishlistItems;

      const popularityScore =
        (product.viewCount || 0) * WEIGHTS.VIEW_COUNT +
        wishlistCount * WEIGHTS.WISHLIST_COUNT +
        reviewCount * WEIGHTS.REVIEW_COUNT +
        averageRating * WEIGHTS.AVERAGE_RATING;

      return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        price: Number(product.price),
        description: product.description,
        images: product.images.map(img => ({ url: formatImageUrl(img.url) })),
        popularityScore,
      };
    });

    const popularProducts = productsWithPopularity.sort(
      (a, b) => b.popularityScore - a.popularityScore
    );

    if (popularProducts.length === 0) {
      return null;
    }

    const topProduct = {
      ...popularProducts[0],
      tag: "Popular",
    };

    return topProduct;
    } catch (error) {
      console.error("[GET_POPULAR_PRODUCT_ERROR]", error);
      return null;
    }
  }, ["featured-product", "popular"], {
    revalidate: 3600,
    tags: ["products"],
  })();
}

export async function getBestSellerProduct() {
  return unstable_cache(async () => {
    try {
        const bestSeller = await prisma.orderItem.groupBy({
          by: ["productId"] as const,
          _sum: {
            quantity: true,
          },
          orderBy: { _sum: { quantity: "desc" } },
          take: 1,
        });
    
        if (bestSeller.length > 0 && bestSeller[0].productId) {
          const productQuery = {
            where: {
              id: bestSeller[0].productId,
            },
            select: {
              id: true,
              name: true,
              price: true,
              description: true,
              images: {
                take: 1,
                where: { url: { not: "" } },
                orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }],
                select: { url: true },
              },
            },
          } satisfies Prisma.ProductFindUniqueArgs;
          type ProductWithImages = Prisma.ProductGetPayload<
            typeof productQuery
          >;
          const product: ProductWithImages | null =
            await prisma.product.findUnique(productQuery);
    
          if (product) {
            const productData = {
              id: product.id,
              name: product.name,
              price: Number(product.price),
              description: product.description,
              images: product.images.map(img => ({ url: formatImageUrl(img.url) })),
              tag: "Best Seller",
            };
    
            return productData;
          }
        }
    
        return null;
    
      } catch (error) {
        console.error("[GET_BEST_SELLER_PRODUCT_ERROR]", error);
        return null;
      }
  }, ["featured-product", "best-seller"], {
    revalidate: 3600,
    tags: ["products"],
  })();
}

export async function getLatestProduct() {
  return unstable_cache(async () => {
  try {
    const latestProductQuery = {
      where: {
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        name: true,
        price: true,
        description: true,
        images: {
          take: 1,
          where: { url: { not: "" } },
          orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }],
          select: { url: true },
        },
      },
    } satisfies Prisma.ProductFindFirstArgs;
    type LatestProduct = Prisma.ProductGetPayload<typeof latestProductQuery>;
    const latestProduct: LatestProduct | null =
      await prisma.product.findFirst(latestProductQuery);

    if (!latestProduct) {
      return null;
    }

    const productData = {
      id: latestProduct.id,
      name: latestProduct.name,
      price: Number(latestProduct.price),
      description: latestProduct.description,
      images: latestProduct.images.map(img => ({ url: formatImageUrl(img.url) })),
      tag: "Latest",
    };

    return productData;
  } catch (error) {
    console.error("[GET_LATEST_PRODUCT_ERROR]", error);
    return null;
  }
  }, ["featured-product", "latest"], {
    revalidate: 3600,
    tags: ["products"],
  })();
}
