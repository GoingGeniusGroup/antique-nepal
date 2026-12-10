import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { OrderStatus, PaymentStatus, Prisma, Role } from "@prisma/client";
import { sendReceiptForPaidOrder } from "@/lib/order-receipt";
import { requireAdminApi } from "@/lib/admin-api-auth";
import { revalidatePath } from "next/cache";

function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && Object.values(OrderStatus).includes(value as OrderStatus);
}

function isPaymentStatus(value: unknown): value is PaymentStatus {
  return typeof value === "string" && Object.values(PaymentStatus).includes(value as PaymentStatus);
}

/**
 * GET /api/admin/orders/[orderId] - Get order details
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { response } = await requireAdminApi();
  if (response) return response;

  try {
    const { orderId } = await params;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        deliveryPerson: {
          select: { id: true, name: true, email: true },
        },
        codCollectedBy: {
          select: { id: true, name: true, email: true },
        },
        items: {
          select: {
            id: true,
            productName: true,
            variantName: true,
            sku: true,
            quantity: true,
            price: true,
            total: true,
          },
        },
        user: {
          select: {
            name: true,
            email: true,
          },
        },
        shippingAddress: {
          select: {
            fullName: true,
            phone: true,
            addressLine1: true,
            addressLine2: true,
            city: true,
            state: true,
            postalCode: true,
            country: true,
          },
        },
        billingAddress: {
          select: {
            fullName: true,
            phone: true,
            addressLine1: true,
            addressLine2: true,
            city: true,
            state: true,
            postalCode: true,
            country: true,
          },
        },
        payments: {
          select: {
            paymentMethod: true,
            amount: true,
            status: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 }
      );
    }

    // Convert Decimal fields to strings
    const safeOrder = {
      ...order,
      subtotal: order.subtotal.toString(),
      shippingCost: order.shippingCost.toString(),
      tax: order.tax.toString(),
      total: order.total.toString(),
      items: order.items.map((item) => ({
        ...item,
        price: item.price.toString(),
        total: item.total.toString(),
      })),
      payments: order.payments.map((payment) => ({
        ...payment,
        amount: payment.amount.toString(),
      })),
    };

    return NextResponse.json({ order: safeOrder });
  } catch (error) {
    console.error("Error fetching order:", error);
    return NextResponse.json(
      { error: "Failed to fetch order" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/orders/[orderId] - Update order status
 */
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { response } = await requireAdminApi();
  if (response) return response;

  try {
    const { orderId } = await params;
    const body: unknown = await req.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid order update" }, { status: 400 });
    }
    const update = body as Record<string, unknown>;
    const { status, paymentStatus, adminNote, trackingNumber } = update;
    if (
      (status !== undefined && !isOrderStatus(status)) ||
      (paymentStatus !== undefined && !isPaymentStatus(paymentStatus)) ||
      (adminNote !== undefined &&
        adminNote !== null &&
        typeof adminNote !== "string") ||
      (trackingNumber !== undefined &&
        trackingNumber !== null &&
        typeof trackingNumber !== "string")
    ) {
      return NextResponse.json({ error: "Invalid order update" }, { status: 400 });
    }

    const updateData: Prisma.OrderUncheckedUpdateInput = {
      updatedAt: new Date(),
    };
    if (status !== undefined) updateData.status = status;
    if (paymentStatus !== undefined) updateData.paymentStatus = paymentStatus;
    if (adminNote !== undefined) updateData.adminNote = adminNote;
    if (trackingNumber !== undefined) updateData.trackingNumber = trackingNumber;

    if (Object.prototype.hasOwnProperty.call(update, "deliveryPersonId")) {
      const deliveryPersonId = update.deliveryPersonId;
      if (deliveryPersonId !== null && typeof deliveryPersonId !== "string") {
        return NextResponse.json(
          { error: "Invalid delivery person" },
          { status: 400 }
        );
      }

      if (deliveryPersonId) {
        const deliveryPerson = await prisma.user.findFirst({
          where: { id: deliveryPersonId, role: Role.DELIVERY, isActive: true },
          select: { id: true },
        });
        if (!deliveryPerson) {
          return NextResponse.json(
            { error: "Select an active delivery user" },
            { status: 400 }
          );
        }
      }

      const existingOrder = await prisma.order.findUnique({
        where: { id: orderId },
        select: { status: true },
      });
      if (!existingOrder) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }
      if (existingOrder.status === "DELIVERED") {
        return NextResponse.json(
          { error: "Delivered orders cannot be reassigned" },
          { status: 409 }
        );
      }
      updateData.deliveryPersonId = deliveryPersonId;
    }

    const order = await prisma.order.update({
      where: { id: orderId },
      data: updateData,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true,
        total: true,
        updatedAt: true,
      },
    });

    if (
      (paymentStatus === "PAID" || status === "CONFIRMED") &&
      order.status === "CONFIRMED" &&
      order.paymentStatus === "PAID"
    ) {
      const paidPayment = await prisma.payment.findFirst({
        where: {
          orderId: order.id,
          status: "PAID",
          paymentMethod: { not: null },
        },
        select: { paymentMethod: true },
      });
      if (paidPayment?.paymentMethod) {
        try {
          await sendReceiptForPaidOrder(order.id, paidPayment.paymentMethod);
        } catch (error) {
          console.error(
            `Order ${order.id} is confirmed, but its receipt email failed.`,
            error
          );
        }
      } else {
        console.error(
          `Order ${order.id} was marked paid/confirmed without a paid payment record; receipt was not sent.`
        );
      }
    }

    revalidatePath("/admin/orders");
    revalidatePath("/delivery");

    return NextResponse.json({
      success: true,
      message: "Order updated successfully",
      order: {
        ...order,
        total: order.total.toString(),
      },
    });
  } catch (error) {
    console.error("Error updating order:", error);
    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/orders/[orderId] - Delete an order
 */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { response } = await requireAdminApi();
  if (response) return response;

  try {
    const { orderId } = await params;

    console.log("Attempting to delete order:", orderId);

    // Check if order exists first
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      console.error("Order not found:", orderId);
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404 }
      );
    }

    // Delete in transaction to ensure all related records are removed
    await prisma.$transaction(async (tx) => {
      // 1. Delete all payments associated with this order
      await tx.payment.deleteMany({
        where: { orderId: orderId },
      });

      // 2. Delete all order items (should cascade but explicit for safety)
      await tx.orderItem.deleteMany({
        where: { orderId: orderId },
      });

      // 3. Finally delete the order itself
      await tx.order.delete({
        where: { id: orderId },
      });
    });

    console.log("Order deleted successfully:", orderId);

    return NextResponse.json({
      success: true,
      message: "Order deleted successfully",
    });
  } catch (error: any) {
    console.error("Error deleting order:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete order" },
      { status: 500 }
    );
  }
}
