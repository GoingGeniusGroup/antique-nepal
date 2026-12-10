import { Eye, Package, Trophy } from "lucide-react";
import { StatCard } from "@/components/admin/statistics/stat-card";
import { PageHeader } from "@/components/admin/page-header";
import { PageTransition } from "@/components/admin/page-transition";
import prisma from "@/lib/prisma";
import { requireStatisticsAdmin } from "@/lib/admin-statistics";
import {
  calculateGrossProfitMinor,
  profitMarginPercent,
  toMinorUnits,
} from "@/lib/profit";

const formatNpr = (value: number) =>
  `NPR ${value.toLocaleString("en-NP", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function StatisticsProductsPage() {
  await requireStatisticsAdmin();
  const [products, orderItems] = await Promise.all([
    prisma.product.findMany({
      select: {
        id: true,
        name: true,
        sku: true,
        stockQuantity: true,
        lowStockThreshold: true,
        viewCount: true,
        variants: {
          where: { isActive: true },
          select: { inventory: { select: { quantity: true, reservedQuantity: true, lowStockThreshold: true } } },
        },
      },
    }),
    prisma.orderItem.groupBy({
      by: ["productId", "price", "costPrice"],
      where: { order: { paymentStatus: "PAID" } },
      _sum: { quantity: true, total: true },
      _count: { _all: true },
    }),
  ]);
  const sales = new Map<
    string,
    {
      quantity: number;
      revenueMinor: number;
      profitMinor: number;
      trackedRevenueMinor: number;
      untrackedItems: number;
      untrackedRevenueMinor: number;
    }
  >();
  for (const item of orderItems) {
    const current = sales.get(item.productId) ?? {
      quantity: 0,
      revenueMinor: 0,
      profitMinor: 0,
      trackedRevenueMinor: 0,
      untrackedItems: 0,
      untrackedRevenueMinor: 0,
    };
    const quantity = item._sum.quantity ?? 0;
    current.quantity += quantity;
    current.revenueMinor += toMinorUnits(item._sum.total);
    const itemProfitMinor = calculateGrossProfitMinor(
      item.price,
      item.costPrice,
      quantity
    );
    if (itemProfitMinor === null) {
      current.untrackedItems += item._count._all;
      current.untrackedRevenueMinor += toMinorUnits(item._sum.total);
    } else {
      current.trackedRevenueMinor += toMinorUnits(item._sum.total);
      current.profitMinor += itemProfitMinor;
    }
    sales.set(item.productId, current);
  }
  const costCoverage = Array.from(sales.values()).reduce(
    (totals, sale) => ({
      untrackedItems: totals.untrackedItems + sale.untrackedItems,
      untrackedRevenueMinor:
        totals.untrackedRevenueMinor + sale.untrackedRevenueMinor,
    }),
    { untrackedItems: 0, untrackedRevenueMinor: 0 }
  );
  const inventory = products.map((product) => {
    const isVariantless = product.variants.length === 0;
    const available = isVariantless
      ? product.stockQuantity
      : product.variants.reduce(
          (sum, variant) =>
            sum +
            Math.max(
              0,
              (variant.inventory?.quantity ?? 0) -
                (variant.inventory?.reservedQuantity ?? 0)
            ),
          0
        );
    const lowStockVariants = product.variants.filter((variant) =>
      variant.inventory && variant.inventory.quantity - variant.inventory.reservedQuantity <= variant.inventory.lowStockThreshold
    ).length;
    const lowStock = isVariantless
      ? product.stockQuantity <= product.lowStockThreshold
      : lowStockVariants > 0;
    return { product, available, lowStockVariants, lowStock };
  });
  const ranked = products
    .map((product) => {
      const sale = sales.get(product.id);
      const revenueMinor = sale?.revenueMinor ?? 0;
      const trackedRevenueMinor = sale?.trackedRevenueMinor ?? 0;
      const profitMinor = sale?.profitMinor ?? 0;
      return {
        ...product,
        quantity: sale?.quantity ?? 0,
        revenue: revenueMinor / 100,
        profit: trackedRevenueMinor > 0 ? profitMinor / 100 : null,
        margin: profitMarginPercent(profitMinor, trackedRevenueMinor),
        costCoverage:
          revenueMinor > 0
            ? (trackedRevenueMinor / revenueMinor) * 100
            : null,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);
  const bestRevenue = ranked[0];
  const bestQuantity = [...ranked].sort((a, b) => b.quantity - a.quantity)[0];
  const lowStock = inventory.filter((item) => item.lowStock)
    .sort((a, b) => a.available - b.available);

  return (
    <PageTransition>
      <div className="space-y-6">
        <PageHeader title="Product Statistics" description="Bestsellers, product interest, and inventory alerts." />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard title="Top by Revenue" value={bestRevenue?.name ?? "—"} description={bestRevenue ? formatNpr(bestRevenue.revenue) : "No paid sales yet"} icon={Trophy} accent="bg-amber-500/10 text-amber-700 dark:text-amber-300" />
          <StatCard title="Top by Quantity Sold" value={bestQuantity?.name ?? "—"} description={bestQuantity ? `${bestQuantity.quantity.toLocaleString("en-NP")} units sold` : "No paid sales yet"} icon={Package} accent="bg-sky-500/10 text-sky-700 dark:text-sky-300" />
          <StatCard title="Low-stock Products" value={lowStock.length.toLocaleString("en-NP")} description="A base product or one of its variants is below its threshold" icon={Eye} accent="bg-rose-500/10 text-rose-700 dark:text-rose-300" />
        </div>
        <p className="-mt-3 text-xs text-muted-foreground">
          Profit and margin include paid item sales with recorded costs only.
          {" "}{costCoverage.untrackedItems.toLocaleString("en-NP")} paid item
          {" "}{costCoverage.untrackedItems === 1 ? "line" : "lines"}{" "}
          ({formatNpr(costCoverage.untrackedRevenueMinor / 100)}) have no cost
          snapshot and are excluded. Per-product cost coverage appears under profit.
        </p>
        <section className="overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm">
          <div className="border-b p-5">
            <h2 className="font-semibold">Bestsellers and product views</h2>
            <p className="mt-1 text-sm text-muted-foreground">Ranked by revenue from paid order items; profit and margin use cost-tracked sales.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Product</th>
                  <th className="px-5 py-3 font-medium">Units sold</th>
                  <th className="px-5 py-3 font-medium">Revenue</th>
                  <th className="px-5 py-3 font-medium">Profit</th>
                  <th className="px-5 py-3 font-medium">Margin %</th>
                  <th className="px-5 py-3 font-medium">Product views</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {ranked.slice(0, 20).map((product, index) => (
                  <tr key={product.id} className="hover:bg-muted/30">
                    <td className="px-5 py-3.5">
                      <div className="font-medium">{index + 1}. {product.name}</div>
                      <div className="text-xs text-muted-foreground">{product.sku}</div>
                    </td>
                    <td className="px-5 py-3.5">{product.quantity.toLocaleString("en-NP")}</td>
                    <td className="px-5 py-3.5">{formatNpr(product.revenue)}</td>
                    <td className="px-5 py-3.5">
                      {product.profit === null ? "—" : formatNpr(product.profit)}
                      <div className="text-xs text-muted-foreground">
                        {product.costCoverage === null
                          ? "No paid sales"
                          : `${product.costCoverage.toFixed(0)}% cost coverage`}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      {product.margin === null ? "—" : `${product.margin.toFixed(1)}%`}
                      {product.margin !== null && (
                        <div className="text-xs text-muted-foreground">
                          of tracked sales
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">{product.viewCount.toLocaleString("en-NP")}</td>
                  </tr>
                ))}
                {ranked.length === 0 && (
                  <tr><td colSpan={6} className="px-5 py-10 text-center text-muted-foreground">No products available.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
        <section className="rounded-xl border bg-card p-5 text-card-foreground shadow-sm">
          <div className="mb-4">
            <h2 className="font-semibold">Low-stock alerts</h2>
            <p className="mt-1 text-sm text-muted-foreground">Based on base-product and variant low-stock thresholds.</p>
          </div>
          {lowStock.length ? (
            <ul className="divide-y">
              {lowStock.slice(0, 10).map(({ product, available, lowStockVariants }) => (
                <li key={product.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <span className="font-medium">{product.name}</span>
                  <span className="text-sm text-rose-700 dark:text-rose-300">
                    {available} available · {lowStockVariants > 0 ? `${lowStockVariants} low-stock ${lowStockVariants === 1 ? "variant" : "variants"}` : "low stock"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No products are currently below their stock thresholds.</p>
          )}
        </section>
      </div>
    </PageTransition>
  );
}
