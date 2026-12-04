import { Prisma, type Coupon } from "@prisma/client";

type CouponStore = Pick<Prisma.TransactionClient, "coupon">;

export type CouponValidationResult =
  | { valid: true; coupon: Coupon; discountAmount: number }
  | { valid: false; error: string };

export function normalizeCouponCode(code: string) {
  return code.trim().toUpperCase();
}

function roundCurrency(amount: number) {
  return Number((Math.round((amount + Number.EPSILON) * 100) / 100).toFixed(2));
}

export async function validateCouponCode(
  store: CouponStore,
  rawCode: string,
  subtotal: number,
  now = new Date()
): Promise<CouponValidationResult> {
  const code = normalizeCouponCode(rawCode);
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) {
    return { valid: false, error: "Enter a valid promo code." };
  }
  if (!Number.isFinite(subtotal) || subtotal < 0) {
    return { valid: false, error: "The order subtotal is invalid." };
  }

  const coupon = await store.coupon.findUnique({ where: { code } });
  if (!coupon) {
    return { valid: false, error: "This promo code is not valid." };
  }
  if (!coupon.isActive) {
    return { valid: false, error: "This promo code is inactive." };
  }
  if (coupon.expiresAt && coupon.expiresAt <= now) {
    return { valid: false, error: "This promo code has expired." };
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return {
      valid: false,
      error: "This promo code has reached its usage limit.",
    };
  }

  const minOrderAmount = Number(coupon.minOrderAmount);
  if (subtotal < minOrderAmount) {
    return {
      valid: false,
      error: `A minimum subtotal of NPR ${minOrderAmount.toLocaleString()} is required for this code.`,
    };
  }

  const discountValue = Number(coupon.discountValue);
  const uncappedDiscount =
    coupon.discountType === "PERCENTAGE"
      ? (subtotal * discountValue) / 100
      : discountValue;
  const maxDiscount =
    coupon.maxDiscountAmount === null
      ? Number.POSITIVE_INFINITY
      : Number(coupon.maxDiscountAmount);
  const discountAmount = roundCurrency(
    Math.min(subtotal, uncappedDiscount, maxDiscount)
  );

  return { valid: true, coupon, discountAmount };
}

export async function incrementCouponUsage(
  store: CouponStore,
  coupon: Coupon,
  now = new Date()
) {
  const conditions: Prisma.CouponWhereInput[] = [
    { isActive: true },
    { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
  ];
  if (coupon.maxUses !== null) {
    conditions.push({ usedCount: { lt: coupon.maxUses } });
  }

  const updated = await store.coupon.updateMany({
    where: { id: coupon.id, AND: conditions },
    data: { usedCount: { increment: 1 } },
  });
  return updated.count === 1;
}
