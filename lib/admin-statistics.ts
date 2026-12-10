import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import {
  calculateGrossProfitMinor,
  profitMarginPercent,
  toMinorUnits,
} from "@/lib/profit";

const MONTHS_TO_SHOW = 12;

export type GrowthMetric = {
  current: number;
  previous: number;
};

export type StatisticsDashboardData = {
  metrics: {
    revenue: number;
    profit: number;
    profitMargin: number | null;
    orders: number;
    activeProducts: number;
    customers: number;
  };
  growth: {
    revenue: GrowthMetric;
    profit: GrowthMetric;
    orders: GrowthMetric;
    activeProducts: GrowthMetric;
    customers: GrowthMetric;
  };
  costCoverage: {
    trackedItems: number;
    untrackedItems: number;
    trackedRevenue: number;
    untrackedRevenue: number;
  };
  revenueTrend: Array<{ date: string; revenue: number; orders: number }>;
  customerGrowth: Array<{ month: string; customers: number }>;
  categorySales: Array<{ name: string; revenue: number }>;
  topProducts: Array<{
    id: string;
    name: string;
    sku: string;
    unitsSold: number;
    revenue: number;
  }>;
  lowStock: Array<{
    id: string;
    name: string;
    sku: string;
    available: number;
    threshold: number;
  }>;
  topCustomers: Array<{
    id: string;
    name: string;
    email: string;
    orderCount: number;
    spend: number;
  }>;
};

function monthStart(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function monthKey(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function decimalToNumber(value: { toString(): string } | null | undefined) {
  return value ? Number(value.toString()) : 0;
}

function profitFromGroups(
  groups: Array<{
    price: Prisma.Decimal;
    costPrice: Prisma.Decimal | null;
    _sum: { quantity: number | null };
  }>
) {
  return (
    groups.reduce(
      (sum, group) =>
        sum +
        (calculateGrossProfitMinor(
          group.price,
          group.costPrice,
          group._sum.quantity ?? 0
        ) ?? 0),
      0
    ) / 100
  );
}

function addGrowthValue(
  map: Map<string, { name: string; revenue: number }>,
  id: string,
  name: string,
  revenue: number,
) {
  const entry = map.get(id) ?? { name, revenue: 0 };
  entry.revenue += revenue;
  map.set(id, entry);
}

export async function requireStatisticsAdmin() {
  const session = await auth();
  if (!session?.user || !("role" in session.user) || session.user.role !== "ADMIN") {
    redirect("/admin/login");
  }
}

export async function getStatisticsDashboardData(): Promise<StatisticsDashboardData> {
  const now = new Date();
  const thisMonthStart = monthStart(now);
  const chartStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS_TO_SHOW - 1), 1));
  const previousMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const previousComparableEnd = new Date(
    Math.min(
      previousMonthStart.getTime() + now.getTime() - thisMonthStart.getTime(),
      thisMonthStart.getTime(),
    ),
  );

  const productSalesArgs = {
    by: ["productId"],
    where: { order: { paymentStatus: "PAID" } },
    _sum: { quantity: true, total: true },
  } satisfies Prisma.OrderItemGroupByArgs;
  const productSalesQuery = prisma.orderItem.groupBy(productSalesArgs);
  const customerSalesQuery = prisma.order.groupBy({
    by: ["userId"],
    where: { paymentStatus: "PAID" },
    _sum: { total: true },
    _count: { _all: true },
  });
  const paidProfitGroupsQuery = prisma.orderItem.groupBy({
    by: ["price", "costPrice"],
    where: { order: { paymentStatus: "PAID" } },
    _sum: { quantity: true, total: true },
    _count: { _all: true },
  });
  const currentProfitGroupsQuery = prisma.orderItem.groupBy({
    by: ["price", "costPrice"],
    where: {
      order: {
        paymentStatus: "PAID",
        createdAt: { gte: thisMonthStart, lt: now },
      },
    },
    _sum: { quantity: true, total: true },
  });
  const previousProfitGroupsQuery = prisma.orderItem.groupBy({
    by: ["price", "costPrice"],
    where: {
      order: {
        paymentStatus: "PAID",
        createdAt: { gte: previousMonthStart, lt: previousComparableEnd },
      },
    },
    _sum: { quantity: true, total: true },
  });

  const [
    lifetimeRevenue,
    totalOrders,
    activeProducts,
    totalCustomers,
    paidOrders,
    placedOrders,
    newCustomers,
    newActiveProducts,
    productSales,
    lowStockInventory,
    baseStockProducts,
    customerSales,
    paidProfitGroups,
    currentProfitGroups,
    previousProfitGroups,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: { paymentStatus: "PAID" },
      _sum: { total: true },
    }),
    prisma.order.count(),
    prisma.product.count({ where: { isActive: true } }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.order.findMany({
      where: {
        paymentStatus: "PAID",
        createdAt: { gte: chartStart, lt: now },
      },
      select: { createdAt: true, total: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.order.findMany({
      where: { createdAt: { gte: previousMonthStart, lt: now } },
      select: { createdAt: true },
    }),
    prisma.user.findMany({
      where: {
        role: "CUSTOMER",
        createdAt: { gte: chartStart, lt: now },
      },
      select: { createdAt: true },
    }),
    prisma.product.findMany({
      where: {
        isActive: true,
        createdAt: { gte: previousMonthStart, lt: now },
      },
      select: { createdAt: true },
    }),
    productSalesQuery,
    prisma.inventory.findMany({
      where: { productVariant: { product: { isActive: true } } },
      select: {
        quantity: true,
        reservedQuantity: true,
        lowStockThreshold: true,
        productVariant: {
          select: {
            id: true,
            name: true,
            sku: true,
            product: { select: { name: true } },
          },
        },
      },
    }),
    prisma.product.findMany({
      where: {
        isActive: true,
        variants: { none: { isActive: true } },
      },
      select: {
        id: true,
        name: true,
        sku: true,
        stockQuantity: true,
        lowStockThreshold: true,
      },
    }),
    customerSalesQuery,
    paidProfitGroupsQuery,
    currentProfitGroupsQuery,
    previousProfitGroupsQuery,
  ]);

  let totalProfitMinor = 0;
  let trackedRevenueMinor = 0;
  let untrackedRevenueMinor = 0;
  let trackedItems = 0;
  let untrackedItems = 0;
  for (const group of paidProfitGroups) {
    if (group.costPrice === null) {
      untrackedItems += group._count._all;
      untrackedRevenueMinor += toMinorUnits(group._sum.total);
      continue;
    }

    trackedItems += group._count._all;
    trackedRevenueMinor += toMinorUnits(group._sum.total);
    totalProfitMinor +=
      calculateGrossProfitMinor(
        group.price,
        group.costPrice,
        group._sum.quantity ?? 0
      ) ?? 0;
  }

  const topCustomerSales = customerSales
    .sort(
      (a, b) =>
        decimalToNumber(b._sum.total) - decimalToNumber(a._sum.total),
    )
    .slice(0, 5);

  const revenueByDate = new Map<string, { revenue: number; orders: number }>();
  const monthlyRevenue = new Map<string, { revenue: number; orders: number }>();
  for (const order of paidOrders) {
    const day = dateKey(order.createdAt);
    const daily = revenueByDate.get(day) ?? { revenue: 0, orders: 0 };
    daily.revenue += decimalToNumber(order.total);
    daily.orders += 1;
    revenueByDate.set(day, daily);

    const month = monthKey(order.createdAt);
    const monthly = monthlyRevenue.get(month) ?? { revenue: 0, orders: 0 };
    monthly.revenue += decimalToNumber(order.total);
    monthly.orders += 1;
    monthlyRevenue.set(month, monthly);
  }

  const customerCounts = new Map<string, number>();
  for (const customer of newCustomers) {
    const month = monthKey(customer.createdAt);
    customerCounts.set(month, (customerCounts.get(month) ?? 0) + 1);
  }

  const orderCountFor = (start: Date, end: Date) =>
    placedOrders.filter((order) => order.createdAt >= start && order.createdAt < end).length;
  const revenueFor = (start: Date, end: Date) =>
    paidOrders
      .filter((order) => order.createdAt >= start && order.createdAt < end)
      .reduce((sum, order) => sum + decimalToNumber(order.total), 0);
  const customerCountFor = (start: Date, end: Date) =>
    newCustomers.filter((customer) => customer.createdAt >= start && customer.createdAt < end).length;
  const activeProductCountFor = (start: Date, end: Date) =>
    newActiveProducts.filter((product) => product.createdAt >= start && product.createdAt < end).length;

  const salesByProduct = new Map<
    string,
    { unitsSold: number; revenue: number }
  >(
    productSales.map((sale) => [
      sale.productId,
      {
        unitsSold: sale._sum.quantity ?? 0,
        revenue: decimalToNumber(sale._sum.total),
      },
    ]),
  );
  const productsWithSales = salesByProduct.size
    ? await prisma.product.findMany({
        where: { id: { in: Array.from(salesByProduct.keys()) } },
        select: {
          id: true,
          name: true,
          sku: true,
          categories: {
            select: { category: { select: { id: true, name: true } } },
          },
        },
      })
    : [];
  const productTotals = new Map<
    string,
    { name: string; sku: string; unitsSold: number; revenue: number }
  >();
  const categoryTotals = new Map<string, { name: string; revenue: number }>();
  for (const product of productsWithSales) {
    const sale = salesByProduct.get(product.id);
    if (!sale) continue;

    const currentProduct = productTotals.get(product.id) ?? {
      name: product.name,
      sku: product.sku,
      unitsSold: 0,
      revenue: 0,
    };
    currentProduct.unitsSold += sale.unitsSold;
    currentProduct.revenue += sale.revenue;
    productTotals.set(product.id, currentProduct);

    const categories = product.categories;
    if (categories.length === 0) {
      addGrowthValue(categoryTotals, "uncategorized", "Uncategorized", sale.revenue);
    } else {
      for (const { category } of categories) {
        addGrowthValue(categoryTotals, category.id, category.name, sale.revenue / categories.length);
      }
    }
  }

  const customerIds = topCustomerSales.map((customer) => customer.userId);
  const customers = customerIds.length
    ? await prisma.user.findMany({
        where: { id: { in: customerIds } },
        select: { id: true, name: true, email: true },
      })
    : [];
  const customerById = new Map(customers.map((customer) => [customer.id, customer]));

  const lowStockItems: StatisticsDashboardData["lowStock"] = [];
  for (const inventory of lowStockInventory) {
    const available = Math.max(0, inventory.quantity - inventory.reservedQuantity);
    if (available > inventory.lowStockThreshold) continue;

    lowStockItems.push({
      id: inventory.productVariant.id,
      name: `${inventory.productVariant.product.name} · ${inventory.productVariant.name}`,
      sku: inventory.productVariant.sku,
      available,
      threshold: inventory.lowStockThreshold,
    });
  }
  for (const product of baseStockProducts) {
    if (product.stockQuantity > product.lowStockThreshold) continue;

    lowStockItems.push({
      id: product.id,
      name: product.name,
      sku: product.sku,
      available: product.stockQuantity,
      threshold: product.lowStockThreshold,
    });
  }

  const monthTrend = Array.from({ length: MONTHS_TO_SHOW }, (_, index) => {
    const month = new Date(Date.UTC(chartStart.getUTCFullYear(), chartStart.getUTCMonth() + index, 1));
    const key = monthKey(month);
    return {
      month: key,
      customers: customerCounts.get(key) ?? 0,
    };
  });

  return {
    metrics: {
      revenue: decimalToNumber(lifetimeRevenue._sum.total),
      profit: totalProfitMinor / 100,
      profitMargin: profitMarginPercent(
        totalProfitMinor,
        trackedRevenueMinor
      ),
      orders: totalOrders,
      activeProducts,
      customers: totalCustomers,
    },
    costCoverage: {
      trackedItems,
      untrackedItems,
      trackedRevenue: trackedRevenueMinor / 100,
      untrackedRevenue: untrackedRevenueMinor / 100,
    },
    growth: {
      revenue: {
        current: revenueFor(thisMonthStart, now),
        previous: revenueFor(previousMonthStart, previousComparableEnd),
      },
      profit: {
        current: profitFromGroups(currentProfitGroups),
        previous: profitFromGroups(previousProfitGroups),
      },
      orders: {
        current: orderCountFor(thisMonthStart, now),
        previous: orderCountFor(previousMonthStart, previousComparableEnd),
      },
      activeProducts: {
        current: activeProductCountFor(thisMonthStart, now),
        previous: activeProductCountFor(previousMonthStart, previousComparableEnd),
      },
      customers: {
        current: customerCountFor(thisMonthStart, now),
        previous: customerCountFor(previousMonthStart, previousComparableEnd),
      },
    },
    revenueTrend: Array.from(revenueByDate, ([date, totals]) => ({
      date,
      ...totals,
    })),
    customerGrowth: monthTrend,
    categorySales: Array.from(categoryTotals.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5),
    topProducts: Array.from(productTotals, ([id, product]) => ({ id, ...product }))
      .sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue)
      .slice(0, 5),
    lowStock: lowStockItems.sort((a, b) => a.available - b.available),
    topCustomers: topCustomerSales.flatMap((sale) => {
      const customer = customerById.get(sale.userId);
      return customer
        ? [{
            id: customer.id,
            name: customer.name || "Unnamed customer",
            email: customer.email,
            orderCount: sale._count._all,
            spend: decimalToNumber(sale._sum.total),
          }]
        : [];
    }),
  };
}
