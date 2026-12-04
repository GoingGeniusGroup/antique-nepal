import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { validateCouponCode } from "@/lib/coupons";

const validationSchema = z.object({
  code: z.string().trim().min(1).max(40),
  subtotal: z.number().finite().nonnegative(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request body." },
      { status: 400 }
    );
  }

  const parsed = validationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Enter a valid promo code and order subtotal." },
      { status: 400 }
    );
  }

  try {
    const result = await validateCouponCode(
      prisma,
      parsed.data.code,
      parsed.data.subtotal
    );
    if (!result.valid) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      code: result.coupon.code,
      discountAmount: result.discountAmount,
      message: "Promo code applied.",
    });
  } catch (error) {
    console.error("Coupon validation failed:", error);
    return NextResponse.json(
      { success: false, error: "Unable to validate this promo code right now." },
      { status: 500 }
    );
  }
}
