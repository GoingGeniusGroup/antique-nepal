import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { unstable_cache } from "next/cache";
import { requireAdminApi } from "@/lib/admin-api-auth";

/**
 * GET /api/admin/orders/stats
 * Calculate total income from paid orders and top sales categories
 *
 * Uses unstable_cache similar to getProducts to avoid recalculating
 * heavy stats on every dashboard load.
 */
const getAdminOrderStats = unstable_cache(
  async () => {
    const [
      paidOrderSummary,
      ordersByStatusRaw,
      paidProductSales,
      wishlistCounts,
      cartCounts,
    ] = await Promise.all([
      prisma.order.aggregate({
        where: { paymentStatus: "PAID" },
        _sum: { total: true },
        _count: { _all: true },
      }),
      prisma.order.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.orderItem.groupBy({
        by: ["productId"],
        where: { order: { paymentStatus: "PAID" } },
        _sum: { total: true, quantity: true },
      }),
      prisma.wishlistItem.groupBy({
        by: ["productId"],
        _count: { _all: true },
      }),
      prisma.cartItem.groupBy({
        by: ["productId"],
        _sum: { quantity: true },
      }),
    ]);

    const totalIncome = Number(paidOrderSummary._sum.total ?? 0);
    const totalPaidOrders = paidOrderSummary._count._all;
    const ordersByStatus = ordersByStatusRaw.map((item) => ({
      status: item.status,
      count: item._count._all,
    }));

    const categorySalesMap = new Map<
      string,
      {
        name: string;
        totalSales: number;
      }
    >();

    const productStatsMap = new Map<
      string,
      {
        wishlistCount: number;
        cartCount: number;
        orderCount: number;
      }
    >();

    for (const item of wishlistCounts) {
      productStatsMap.set(item.productId, {
        wishlistCount: item._count._all,
        cartCount: 0,
        orderCount: 0,
      });
    }

    for (const item of cartCounts) {
      const productId = item.productId;
      const existing =
        productStatsMap.get(productId) ??
        {
          wishlistCount: 0,
          cartCount: 0,
          orderCount: 0,
        };

      existing.cartCount += item._sum.quantity ?? 0;
      productStatsMap.set(productId, existing);
    }

    for (const item of paidProductSales) {
      const productId = item.productId;
      const existing =
        productStatsMap.get(productId) ??
        {
          wishlistCount: 0,
          cartCount: 0,
          orderCount: 0,
        };

      existing.orderCount += item._sum.quantity ?? 0;
      productStatsMap.set(productId, existing);
    }

    const productIds = Array.from(productStatsMap.keys());

    const [products, salesProducts] = await Promise.all([
      prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, name: true },
      }),
      prisma.product.findMany({
        where: { id: { in: paidProductSales.map((sale) => sale.productId) } },
        select: {
          id: true,
          categories: {
            select: { category: { select: { id: true, name: true } } },
          },
        },
      }),
    ]);

    const productNameMap = new Map(products.map((p) => [p.id, p.name]));
    const salesCategories = new Map(
      salesProducts.map((product) => [
        product.id,
        product.categories.map(({ category }) => category),
      ])
    );

    for (const sale of paidProductSales) {
      const itemTotal = Number(sale._sum.total ?? 0);
      for (const category of salesCategories.get(sale.productId) ?? []) {
        const existing = categorySalesMap.get(category.id) ?? {
          name: category.name,
          totalSales: 0,
        };
        existing.totalSales += itemTotal;
        categorySalesMap.set(category.id, existing);
      }
    }

    const topCategories = Array.from(categorySalesMap.entries())
      .map(([id, value]) => ({
        id,
        name: value.name,
        totalSales: value.totalSales,
      }))
      .sort((a, b) => b.totalSales - a.totalSales)
      .slice(0, 5);

    const popularProducts = Array.from(productStatsMap.entries())
      .map(([id, stats]) => {
        const name = productNameMap.get(id) ?? "Unknown product";
        const score =
          stats.orderCount * 3 + stats.cartCount * 2 + stats.wishlistCount;

        return {
          id,
          name,
          wishlistCount: stats.wishlistCount,
          cartCount: stats.cartCount,
          orderCount: stats.orderCount,
          score,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((category) => ({
        id: category.id,
        name: category.name,
        wishlistCount: category.wishlistCount,
        cartCount: category.cartCount,
        orderCount: category.orderCount,
      }));

    return {
      totalIncome,
      totalPaidOrders,
      ordersByStatus,
      topCategories,
      popularProducts,
    };
  },
  ["admin-order-stats"],
  {
    revalidate: 30,
    tags: ["admin-order-stats"],
  }
);

export async function GET() {
  const { response } = await requireAdminApi();
  if (response) return response;

  try {
    const data = await getAdminOrderStats();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error calculating order stats:", error);
    return NextResponse.json(
      { error: "Failed to calculate order statistics" },
      { status: 500 }
    );
  }
}