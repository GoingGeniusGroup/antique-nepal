import prisma from "@/lib/prisma";
import { sendOrderReceiptEmail } from "@/lib/mailer";

const receiptClaimTimeoutMs = 15 * 60 * 1000;

export async function sendReceiptForPaidOrder(
  orderId: string,
  paymentMethod: string
) {
  const claimTime = new Date();
  const staleClaimBefore = new Date(
    claimTime.getTime() - receiptClaimTimeoutMs
  );
  const claim = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        status: true,
        paymentStatus: true,
        receiptEmailSentAt: true,
        payments: {
          select: { paymentMethod: true, status: true },
        },
      },
    });
    if (
      !order ||
      order.status !== "CONFIRMED" ||
      order.paymentStatus !== "PAID" ||
      !order.payments.some(
        (payment) =>
          payment.paymentMethod === paymentMethod && payment.status === "PAID"
      )
    ) {
      throw new Error(
        `Cannot send receipt for order ${orderId}: paid confirmation was not found`
      );
    }
    if (order.receiptEmailSentAt) {
      return "sent" as const;
    }

    const updated = await tx.order.updateMany({
      where: {
        id: orderId,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        receiptEmailSentAt: null,
        OR: [
          { receiptEmailSendingAt: null },
          { receiptEmailSendingAt: { lt: staleClaimBefore } },
        ],
      },
      data: { receiptEmailSendingAt: claimTime },
    });
    return updated.count === 1 ? ("claimed" as const) : ("busy" as const);
  });

  if (claim !== "claimed") {
    return;
  }

  let emailAccepted = false;
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: true,
        shippingAddress: true,
        billingAddress: true,
        items: {
          include: {
            product: {
              include: { images: { where: { isPrimary: true } } },
            },
            productVariant: { select: { color: true, size: true } },
          },
        },
      },
    });
    if (!order) {
      throw new Error(`Order ${orderId} disappeared before receipt delivery`);
    }
    if (!order.user.email) {
      throw new Error(`Order ${orderId} has no customer email address`);
    }

    await sendOrderReceiptEmail({
      order: {
        ...order,
        subtotal: Number(order.subtotal),
        shippingCost: Number(order.shippingCost),
        shippingFee: Number(order.shippingFee),
        discountAmount: Number(order.discountAmount),
        tax: Number(order.tax),
        total: Number(order.total),
        createdAt: order.createdAt.toISOString(),
        updatedAt: order.updatedAt.toISOString(),
        stockDeductedAt: order.stockDeductedAt?.toISOString() ?? null,
        stockRestoredAt: order.stockRestoredAt?.toISOString() ?? null,
        receiptEmailSentAt: order.receiptEmailSentAt?.toISOString() ?? null,
        receiptEmailSendingAt:
          order.receiptEmailSendingAt?.toISOString() ?? null,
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
        billingAddress: {
          ...order.billingAddress,
          createdAt: order.billingAddress.createdAt.toISOString(),
          updatedAt: order.billingAddress.updatedAt.toISOString(),
        },
        items: order.items.map((item) => ({
          ...item,
          price: Number(item.price),
          total: Number(item.total),
          createdAt: item.createdAt.toISOString(),
          product: {
            images: item.product.images.map((image) => ({
              ...image,
              createdAt: image.createdAt.toISOString(),
            })),
          },
        })),
      },
      customerEmail: order.user.email,
      customerName: order.shippingRecipientName || order.user.name,
      paymentMethod,
    });
    emailAccepted = true;

    const markedSent = await prisma.order.updateMany({
      where: {
        id: orderId,
        receiptEmailSentAt: null,
        receiptEmailSendingAt: claimTime,
      },
      data: {
        receiptEmailSentAt: new Date(),
        receiptEmailSendingAt: null,
      },
    });
    if (markedSent.count !== 1) {
      throw new Error(
        `Receipt was sent for order ${orderId}, but delivery status could not be recorded`
      );
    }
  } catch (error) {
    console.error("Order receipt delivery failed", { orderId, error });
    if (!emailAccepted) {
      try {
        await prisma.order.updateMany({
          where: {
            id: orderId,
            receiptEmailSentAt: null,
            receiptEmailSendingAt: claimTime,
          },
          data: { receiptEmailSendingAt: null },
        });
      } catch (releaseError) {
        console.error("Failed to release order receipt delivery claim", {
          orderId,
          error: releaseError,
        });
      }
    }
    throw error;
  }
}
