import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-api-auth";

type CouponRouteContext = {
  params: Promise<{ id: string }>;
};

const couponStatusSchema = z.object({
  isActive: z.boolean(),
});

export async function PATCH(request: Request, { params }: CouponRouteContext) {
  const admin = await requireAdminApi();
  if (admin.response) return admin.response;

  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  const parsed = couponStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "isActive must be a boolean." },
      { status: 400 }
    );
  }

  try {
    const coupon = await prisma.coupon.update({
      where: { id },
      data: { isActive: parsed.data.isActive },
    });
    revalidatePath("/admin/coupons");
    return NextResponse.json({
      coupon: {
        ...coupon,
        discountValue: Number(coupon.discountValue),
        minOrderAmount: Number(coupon.minOrderAmount),
        maxDiscountAmount:
          coupon.maxDiscountAmount === null
            ? null
            : Number(coupon.maxDiscountAmount),
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { error: "Promo code not found." },
        { status: 404 }
      );
    }
    console.error("PATCH /api/admin/coupons/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update promo code." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: CouponRouteContext
) {
  const admin = await requireAdminApi();
  if (admin.response) return admin.response;

  const { id } = await params;
  try {
    await prisma.coupon.delete({ where: { id } });
    revalidatePath("/admin/coupons");
    return NextResponse.json({ success: true });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { error: "Promo code not found." },
        { status: 404 }
      );
    }
    console.error("DELETE /api/admin/coupons/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete promo code." },
      { status: 500 }
    );
  }
}
