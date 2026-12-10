type MonetaryValue = { toString(): string } | number | null | undefined;

export function toMinorUnits(value: MonetaryValue) {
  const amount =
    typeof value === "number" ? value : value ? Number(value.toString()) : 0;
  return Math.round(amount * 100);
}

export function calculateGrossProfitMinor(
  unitPrice: MonetaryValue,
  unitCost: MonetaryValue,
  quantity: number
) {
  if (unitCost == null) return null;
  return (toMinorUnits(unitPrice) - toMinorUnits(unitCost)) * quantity;
}

export function profitMarginPercent(
  profitMinor: number,
  trackedRevenueMinor: number
) {
  return trackedRevenueMinor > 0
    ? (profitMinor / trackedRevenueMinor) * 100
    : null;
}
