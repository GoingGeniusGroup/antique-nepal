import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAppBaseUrl } from "@/lib/app-url";

const initiationSchema = z.object({
  orderId: z.string().min(1),
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const parsedBody = initiationSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json({ error: "A valid orderId is required" }, { status: 400 });
    }

    const order = await prisma.order.findFirst({
      where: { id: parsedBody.data.orderId, userId },
      include: {
        payments: true,
        user: { select: { email: true } },
      },
    });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const payment = order.payments.find(
      (candidate) =>
        candidate.paymentMethod === "Khalti" && candidate.status === "PENDING"
    );
    if (
      order.status !== "PENDING" ||
      order.paymentStatus !== "PENDING" ||
      order.currency !== "NPR" ||
      !payment ||
      payment.amount.toString() !== order.total.toString()
    ) {
      return NextResponse.json(
        { error: "Order is not awaiting Khalti payment" },
        { status: 409 }
      );
    }

    const secretKey = process.env.KHALTI_SECRET_KEY;
    const baseUrl = getAppBaseUrl();
    const khaltiBaseUrl = process.env.KHALTI_BASE_URL;
    if (!secretKey || !khaltiBaseUrl) {
      return NextResponse.json(
        { error: "Khalti payment is not configured" },
        { status: 500 }
      );
    }

    const grandTotal = Number(order.total.toString());
    const amount = Math.round(grandTotal * 100);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return NextResponse.json({ error: "Invalid order total" }, { status: 400 });
    }

    const gatewayResponse = await fetch(
      `${khaltiBaseUrl.replace(/\/+$/, "")}/epayment/initiate/`,
      {
        method: "POST",
        headers: {
          Authorization: `Key ${secretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          return_url: `${baseUrl}/api/payment/khalti/verify?orderId=${encodeURIComponent(order.id)}`,
          website_url: baseUrl,
          amount,
          purchase_order_id: order.id,
          purchase_order_name: order.orderNumber,
          customer_info: {
            name: order.shippingRecipientName,
            email: order.user.email ?? "",
            phone: order.shippingPhone,
          },
        }),
        cache: "no-store",
      }
    );

    const responseBody: unknown = await gatewayResponse.json();
    if (
      !gatewayResponse.ok ||
      !isRecord(responseBody) ||
      typeof responseBody.pidx !== "string" ||
      typeof responseBody.payment_url !== "string"
    ) {
      console.error("Khalti initiation was rejected", {
        status: gatewayResponse.status,
        response: responseBody,
      });
      return NextResponse.json(
        { error: "Khalti could not start this payment" },
        { status: 502 }
      );
    }

    await prisma.payment.update({
      where: { id: payment.id },
      data: { khaltiPidx: responseBody.pidx },
    });

    return NextResponse.json({ paymentUrl: responseBody.payment_url });
  } catch (error) {
    console.error("Khalti initiation error:", error);
    return NextResponse.json(
      { error: "Failed to initiate Khalti payment" },
      { status: 500 }
    );
  }
}
