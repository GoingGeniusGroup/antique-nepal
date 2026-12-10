"use client";

import { SafeChartContainer } from "@/components/admin/statistics/safe-chart-container";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";

type TopCategory = {
  id: string;
  name: string;
  totalSales: number;
};

type PopularProductStat = {
  id: string;
  name: string;
  wishlistCount: number;
  cartCount: number;
  orderCount: number;
};

const CATEGORY_COLORS = [
  "#7b5b4b",
  "#4f756a",
  "#a46d77",
  "#71808a",
  "#b5775d",
];

function formatCategoryName(name: string) {
  return name
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("en")
    .replace(/\b[a-z]/g, (letter) => letter.toLocaleUpperCase("en"));
}

function isTopCategory(value: unknown): value is TopCategory {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "name" in value &&
    typeof value.name === "string" &&
    "totalSales" in value &&
    typeof value.totalSales === "number"
  );
}

function createCategoryTooltip(totalSales: number) {
  return function CategoryTooltip({
    active,
    payload,
  }: TooltipContentProps<number, string>) {
    if (!active || !payload?.length) return null;

    const entry: unknown = payload[0];
    if (
      typeof entry !== "object" ||
      entry === null ||
      !("payload" in entry) ||
      !isTopCategory(entry.payload)
    ) {
      return null;
    }

    const category = entry.payload;
    const share =
      totalSales > 0 ? (category.totalSales / totalSales) * 100 : 0;
    const formattedShare = share.toLocaleString("en-NP", {
      maximumFractionDigits: 1,
    });
    const formattedSales = category.totalSales.toLocaleString("en-NP", {
      maximumFractionDigits: 0,
    });

    return (
      <div className="min-w-40 rounded-lg border border-border bg-card px-3 py-2 text-card-foreground shadow-lg">
        <p className="text-sm font-semibold">
          {formatCategoryName(category.name)}
        </p>
        <p className="mt-1 flex items-center justify-between gap-4 text-xs">
          <span className="text-muted-foreground">Sales</span>
          <span className="font-medium">NPR {formattedSales}</span>
        </p>
        <p className="mt-1 flex items-center justify-between gap-4 text-xs">
          <span className="text-muted-foreground">Share</span>
          <span className="font-medium">{formattedShare}%</span>
        </p>
      </div>
    );
  };
}

export function CategorySalesChart({ data }: { data: TopCategory[] }) {
  const totalSales = data.reduce((sum, category) => sum + category.totalSales, 0);

  return (
    <div className="w-full min-w-0">
      <SafeChartContainer height={144}>
        <PieChart>
          <Pie
            data={data}
            dataKey="totalSales"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="58%"
            outerRadius="78%"
            paddingAngle={2}
            label={false}
          >
            {data.map((entry, index) => (
              <Cell
                key={entry.id}
                fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
              />
            ))}
          </Pie>
          <Tooltip content={createCategoryTooltip(totalSales)} />
        </PieChart>
      </SafeChartContainer>
      <ul className="mt-4 flex flex-wrap justify-center gap-4 text-xs text-foreground">
        {data.map((category, index) => (
          <li key={category.id} className="flex items-center gap-2 whitespace-nowrap">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor:
                  CATEGORY_COLORS[index % CATEGORY_COLORS.length],
              }}
            />
            <span>{formatCategoryName(category.name)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PopularProductsChart({
  data,
}: {
  data: PopularProductStat[];
}) {
  return (
    <SafeChartContainer height={256}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 10 }}
          tickLine={false}
          axisLine={{ stroke: "#e5e7eb" }}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fontSize: 10 }}
          tickLine={false}
          axisLine={{ stroke: "#e5e7eb" }}
        />
        <Tooltip />
        <Legend />
        <Bar
          dataKey="orderCount"
          name="Ordered"
          fill="#3b82f6"
          radius={[4, 4, 0, 0]}
        />
        <Bar
          dataKey="cartCount"
          name="In Carts"
          fill="#22c55e"
          radius={[4, 4, 0, 0]}
        />
        <Bar
          dataKey="wishlistCount"
          name="Wishlisted"
          fill="#f97316"
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </SafeChartContainer>
  );
}
