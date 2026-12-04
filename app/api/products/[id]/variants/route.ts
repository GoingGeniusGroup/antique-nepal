import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: productId } = await context.params;

    if (!productId) {
      return NextResponse.json(
        { error: "Product ID is required" },
        { status: 400 }
      );
    }

    const rows = await prisma.productVariant.findMany({
      where: {
        productId,
        isActive: true,
      },
      orderBy: {
        displayOrder: "asc",
      },
      select: {
        id: true,
        sku: true,
        name: true,
        price: true,
        color: true,
        size: true,
        inventory: { select: { quantity: true, reservedQuantity: true } },
      },
    });

    const variants = rows.map((variant) => ({
      ...variant,
      price: variant.price === null ? null : Number(variant.price),
      stockQuantity: Math.max(
        0,
        (variant.inventory?.quantity ?? 0) -
          (variant.inventory?.reservedQuantity ?? 0)
      ),
      inventory: undefined,
    }));

    return NextResponse.json({ variants });
  } catch (error) {
    console.error("Error fetching product variants:", error);
    return NextResponse.json(
      { error: "Failed to fetch product variants" },
      { status: 500 }
    );
  }
}
