import { OrderStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const { id } = await params;
    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id },
        include: { items: { select: { productVariantId: true, quantity: true } } },
      });

      if (!order) {
        return { error: "Order not found", status: 404 } as const;
      }
      if (order.userId !== userId) {
        return { error: "You do not have permission to cancel this order", status: 403 } as const;
      }
      if (order.status !== OrderStatus.PENDING) {
        return {
          error: "Only pending orders can be canceled.",
          status: 400,
        } as const;
      }

      const restoreStock =
        order.stockDeductedAt !== null && order.stockRestoredAt === null;
      const updated = await tx.order.updateMany({
        where: { id, userId, status: OrderStatus.PENDING },
        data: {
          status: OrderStatus.CANCELLED,
          ...(restoreStock ? { stockRestoredAt: new Date() } : {}),
        },
      });

      if (updated.count !== 1) {
        return {
          error: "Only pending orders can be canceled.",
          status: 400,
        } as const;
      }

      if (restoreStock) {
        for (const item of order.items) {
          if (!item.productVariantId) continue;

          const inventory = await tx.inventory.updateMany({
            where: { productVariantId: item.productVariantId },
            data: { quantity: { increment: item.quantity } },
          });
          if (inventory.count !== 1) {
            throw new Error(
              `Inventory record not found for variant ${item.productVariantId}`
            );
          }
        }
      }

      const updatedOrder = await tx.order.findUnique({
        where: { id },
        include: {
          items: true,
          shippingAddress: true,
          billingAddress: true,
        },
      });

      if (!updatedOrder) {
        throw new Error(`Canceled order ${id} could not be loaded`);
      }

      return { order: updatedOrder } as const;
    });

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    revalidatePath("/profile");
    revalidatePath(`/profile/${id}`);

    return NextResponse.json({ order: result.order });
  } catch (error) {
    console.error("Failed to cancel customer order:", error);
    return NextResponse.json(
      { error: "Failed to cancel order" },
      { status: 500 }
    );
  }
}
