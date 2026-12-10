import { NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireDeliveryApi } from "@/lib/delivery-api-auth";
import { revalidatePath, revalidateTag } from "next/cache";

const COD_METHODS = ["Cash on Delivery", "COD"];

class CompletionConflict extends Error {}

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const actor = await requireDeliveryApi();
  if (actor.response) return actor.response;

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Order ID is required" }, { status: 400 });
  }

  try {
    const completed = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id },
        include: {
          payments: {
            orderBy: { createdAt: "desc" },
          },
        },
      });

      if (!order) {
        return { error: "Order not found", status: 404 } as const;
      }
      if (order.status === "DELIVERED" || order.paymentStatus === "PAID") {
        return {
          error: "This order is already delivered or paid.",
          status: 409,
        } as const;
      }
      if (
        order.status === "CANCELLED" ||
        order.status === "REFUNDED" ||
        order.paymentStatus !== "PENDING"
      ) {
        return {
          error: "This order is not eligible for COD completion.",
          status: 409,
        } as const;
      }
      if (actor.role === "DELIVERY") {
        if (
          order.deliveryPersonId !== null &&
          order.deliveryPersonId !== actor.userId
        ) {
          return {
            error: "This order is assigned to another delivery user.",
            status: 403,
          } as const;
        }

        if (order.deliveryPersonId === null) {
          const existingAssignment = await tx.order.findFirst({
            where: {
              deliveryPersonId: actor.userId,
              status: { notIn: ["DELIVERED", "CANCELLED", "REFUNDED"] },
            },
            select: { id: true },
          });
          if (existingAssignment) {
            return {
              error:
                "Unassigned COD orders are available only when you have no active assignments.",
              status: 403,
            } as const;
          }
        }
      }

      const codPayment = order.payments.find(
        (payment) =>
          payment.status === PaymentStatus.PENDING &&
          payment.paymentMethod !== null &&
          COD_METHODS.includes(payment.paymentMethod)
      );
      if (!codPayment) {
        return {
          error: "This order does not have a pending COD payment.",
          status: 409,
        } as const;
      }

      const now = new Date();
      const updatedOrder = await tx.order.updateMany({
        where: {
          id: order.id,
          status: order.status as OrderStatus,
          paymentStatus: PaymentStatus.PENDING,
          deliveryPersonId: order.deliveryPersonId,
        },
        data: {
          status: OrderStatus.DELIVERED,
          paymentStatus: PaymentStatus.PAID,
          deliveredAt: now,
          deliveryPersonId: order.deliveryPersonId ?? actor.userId,
          codCollectedById: actor.userId,
          codCollectedAt: now,
        },
      });
      if (updatedOrder.count !== 1) {
        throw new CompletionConflict("Order changed during completion.");
      }

      const updatedPayment = await tx.payment.updateMany({
        where: { id: codPayment.id, status: PaymentStatus.PENDING },
        data: { status: PaymentStatus.PAID },
      });
      if (updatedPayment.count !== 1) {
        throw new CompletionConflict("COD payment changed during completion.");
      }

      return {
        error: null,
        status: 200,
        orderId: order.id,
        deliveredAt: now,
        total: order.total.toString(),
      } as const;
    });

    if (completed.error) {
      return NextResponse.json(
        { error: completed.error },
        { status: completed.status }
      );
    }

    revalidatePath("/admin/orders");
    revalidatePath("/admin/statistics");
    revalidatePath("/admin/statistics/orders");
    revalidatePath("/delivery");
    revalidatePath("/api/admin/orders/stats");
    revalidateTag("admin-order-stats", { expire: 0 });

    return NextResponse.json({
      success: true,
      order: {
        id: completed.orderId,
        status: OrderStatus.DELIVERED,
        paymentStatus: PaymentStatus.PAID,
        deliveredAt: completed.deliveredAt,
        total: completed.total,
        codCollectedById: actor.userId,
        codCollectedAt: completed.deliveredAt,
      },
    });
  } catch (error) {
    if (error instanceof CompletionConflict) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("COD delivery completion failed:", error);
    return NextResponse.json(
      { error: "Failed to complete COD delivery" },
      { status: 500 }
    );
  }
}
