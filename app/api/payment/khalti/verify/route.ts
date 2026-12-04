import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { sendReceiptForPaidOrder } from "@/lib/order-receipt";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isJsonObject(
  value: Prisma.JsonValue | null | undefined
): value is Prisma.JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkoutRedirect(request: NextRequest, status: "failed" | "success", orderId?: string) {
  const baseUrl =
    process.env.NODE_ENV === "development"
      ? request.nextUrl.origin
      : process.env.NEXT_PUBLIC_BASE_URL || request.nextUrl.origin;
  const url = new URL("/checkout", baseUrl);
  url.searchParams.set("status", status);
  if (orderId) url.searchParams.set("orderId", orderId);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  try {
    const pidx = request.nextUrl.searchParams.get("pidx");
    const orderId =
      request.nextUrl.searchParams.get("orderId") ??
      request.nextUrl.searchParams.get("purchase_order_id");
    const secretKey = process.env.KHALTI_SECRET_KEY;
    const khaltiBaseUrl = process.env.KHALTI_BASE_URL;
    if (!pidx || !orderId || !secretKey || !khaltiBaseUrl) {
      return checkoutRedirect(request, "failed");
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: true },
    });
    const payment = order?.payments.find(
      (candidate) =>
        candidate.paymentMethod === "Khalti" &&
        candidate.khaltiPidx === pidx
    );
    if (
      !order ||
      !payment ||
      order.currency !== "NPR" ||
      payment.amount.toString() !== order.total.toString()
    ) {
      return checkoutRedirect(request, "failed");
    }

    if (order.status === "CONFIRMED" && order.paymentStatus === "PAID" && payment.status === "PAID") {
      try {
        await sendReceiptForPaidOrder(order.id, "Khalti");
      } catch (error) {
        console.error(
          `Order ${order.id} is confirmed, but its receipt email failed.`,
          error
        );
      }
      return checkoutRedirect(request, "success", order.id);
    }
    if (
      order.status !== "PENDING" ||
      order.paymentStatus !== "PENDING" ||
      payment.status !== "PENDING"
    ) {
      return checkoutRedirect(request, "failed");
    }

    const lookupResponse = await fetch(
      `${khaltiBaseUrl.replace(/\/+$/, "")}/epayment/lookup/`,
      {
        method: "POST",
        headers: {
          Authorization: `Key ${secretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ pidx }),
        cache: "no-store",
      }
    );
    const lookupData: unknown = await lookupResponse.json();
    const expectedAmount = Math.round(Number(order.total.toString()) * 100);
    if (
      !lookupResponse.ok ||
      !isRecord(lookupData) ||
      lookupData.status !== "Completed" ||
      lookupData.pidx !== pidx ||
      lookupData.total_amount !== expectedAmount ||
      (typeof lookupData.purchase_order_id === "string" &&
        lookupData.purchase_order_id !== order.id)
    ) {
      return checkoutRedirect(request, "failed");
    }

    const confirmation = await prisma.$transaction(async (tx) => {
      const currentOrder = await tx.order.findUnique({
        where: { id: order.id },
        include: { payments: true },
      });
      const currentPayment = currentOrder?.payments.find(
        (candidate) =>
          candidate.paymentMethod === "Khalti" &&
          candidate.khaltiPidx === pidx
      );
      if (!currentOrder || !currentPayment) return false;
      if (
        currentOrder.status === "CONFIRMED" &&
        currentOrder.paymentStatus === "PAID" &&
        currentPayment.status === "PAID"
      ) {
        return "already-confirmed";
      }
      if (
        currentOrder.status !== "PENDING" ||
        currentOrder.paymentStatus !== "PENDING" ||
        currentPayment.status !== "PENDING"
      ) {
        return false;
      }

      const existingMetadata = isJsonObject(currentPayment.metadata)
        ? currentPayment.metadata
        : {};
      const metadata: Prisma.InputJsonObject = {
        ...existingMetadata,
        khalti: {
          pidx,
          transactionId:
            typeof lookupData.transaction_id === "string"
              ? lookupData.transaction_id
              : null,
        },
      };
      const updatedPayment = await tx.payment.updateMany({
        where: { id: currentPayment.id, status: "PENDING" },
        data: { status: "PAID", metadata },
      });
      const updatedOrder = await tx.order.updateMany({
        where: {
          id: currentOrder.id,
          status: "PENDING",
          paymentStatus: "PENDING",
        },
        data: { status: "CONFIRMED", paymentStatus: "PAID" },
      });
      if (updatedPayment.count !== 1 || updatedOrder.count !== 1) {
        throw new Error("Order or payment status changed during Khalti verification");
      }
      return "newly-confirmed";
    });

    if (!confirmation) {
      return checkoutRedirect(request, "failed");
    }

    if (
      confirmation === "newly-confirmed" ||
      confirmation === "already-confirmed"
    ) {
      try {
        await sendReceiptForPaidOrder(order.id, "Khalti");
      } catch (error) {
        console.error(
          `Order ${order.id} is confirmed, but its receipt email failed.`,
          error
        );
      }
    }

    return checkoutRedirect(request, "success", order.id);
  } catch (error) {
    console.error("Khalti payment verification failed:", error);
    return checkoutRedirect(request, "failed");
  }
}
