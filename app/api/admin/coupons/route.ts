import { Prisma, type Coupon } from "@prisma/client";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-api-auth";

const createCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3)
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, hyphens, or underscores.")
      .transform((code) => code.toUpperCase()),
    discountType: z.enum(["PERCENTAGE", "FIXED"]),
    discountValue: z.number().positive(),
    minOrderAmount: z.number().nonnegative().default(0),
    maxDiscountAmount: z.number().positive().nullable().optional(),
    expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
    maxUses: z.number().int().positive().nullable().optional(),
  })
  .superRefine((coupon, context) => {
    if (
      coupon.discountType === "PERCENTAGE" &&
      coupon.discountValue > 100
    ) {
      context.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Percentage discounts cannot exceed 100%.",
      });
    }
    if (
      coupon.discountType === "FIXED" &&
      coupon.maxDiscountAmount != null
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxDiscountAmount"],
        message: "A maximum discount cap is only available for percentage codes.",
      });
    }
  });

function serializeCoupon(coupon: Coupon) {
  return {
    ...coupon,
    discountValue: Number(coupon.discountValue),
    minOrderAmount: Number(coupon.minOrderAmount),
    maxDiscountAmount:
      coupon.maxDiscountAmount === null
        ? null
        : Number(coupon.maxDiscountAmount),
  };
}

export async function GET() {
  const admin = await requireAdminApi();
  if (admin.response) return admin.response;

  try {
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ coupons: coupons.map(serializeCoupon) });
  } catch (error) {
    console.error("GET /api/admin/coupons failed:", error);
    return NextResponse.json(
      { error: "Failed to load promo codes." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const admin = await requireAdminApi();
  if (admin.response) return admin.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  const parsed = createCouponSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid promo code details.",
      },
      { status: 400 }
    );
  }

  try {
    const coupon = await prisma.coupon.create({
      data: {
        ...parsed.data,
        maxDiscountAmount: parsed.data.maxDiscountAmount ?? null,
        expiresAt: parsed.data.expiresAt
          ? new Date(parsed.data.expiresAt)
          : null,
        maxUses: parsed.data.maxUses ?? null,
      },
    });
    revalidatePath("/admin/coupons");
    return NextResponse.json(
      { coupon: serializeCoupon(coupon) },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "A promo code with this code already exists." },
        { status: 409 }
      );
    }
    console.error("POST /api/admin/coupons failed:", error);
    return NextResponse.json(
      { error: "Failed to create promo code." },
      { status: 500 }
    );
  }
}
