"use server";

import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

/**
 * Get user's orders with items and payments
 */
export async function getUserOrders() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const orders = await prisma.order.findMany({
      where: { userId: session.user.id },
      include: {
        items: {
          select: {
            id: true,
            productName: true,
            variantName: true,
            sku: true,
            quantity: true,
            price: true,
            total: true,
            productVariant: {
              select: {
                id: true,
                color: true,
                size: true,
                product: {
                  select: {
                    id: true,
                    name: true,
                    images: {
                      take: 1,
                      select: { url: true },
                    },
                  },
                },
              },
            },
          },
        },
        shippingAddress: true,
        payments: {
          select: {
            id: true,
            paymentMethod: true,
            amount: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const serializedOrders = orders.map((order) => ({
      ...order,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      stockDeductedAt: order.stockDeductedAt?.toISOString() ?? null,
      stockRestoredAt: order.stockRestoredAt?.toISOString() ?? null,
      receiptEmailSentAt: order.receiptEmailSentAt?.toISOString() ?? null,
      receiptEmailSendingAt: order.receiptEmailSendingAt?.toISOString() ?? null,
      subtotal: Number(order.subtotal),
      shippingCost: Number(order.shippingCost),
      shippingFee: Number(order.shippingFee),
      discountAmount: Number(order.discountAmount),
      tax: Number(order.tax),
      total: Number(order.total),
      shippingRecipientName: order.shippingRecipientName,
      shippingPhone: order.shippingPhone,
      shippingProvince: order.shippingProvince,
      shippingDistrict: order.shippingDistrict,
      shippingCity: order.shippingCity,
      shippingStreet: order.shippingStreet,
      shippingWardLandmark: order.shippingWardLandmark,
      shippingAddress: {
        ...order.shippingAddress,
        createdAt: order.shippingAddress.createdAt.toISOString(),
        updatedAt: order.shippingAddress.updatedAt.toISOString(),
      },
      items: order.items.map((item) => ({
        ...item,
        price: Number(item.price),
        total: Number(item.total),
      })),
      payments: order.payments.map((payment) => ({
        ...payment,
        amount: Number(payment.amount),
      })),
    }));

    return { success: true, orders: serializedOrders };
  } catch (error) {
    console.error("Get user orders error:", error);
    return { success: false, error: "Failed to get orders" };
  }
}
