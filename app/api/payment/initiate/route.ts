import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getAppBaseUrl } from "@/lib/app-url";

const initiationSchema = z.object({
  orderId: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const parsedBody = initiationSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json({ error: "A valid orderId is required" }, { status: 400 });
    }

    const order = await prisma.order.findFirst({
      where: { id: parsedBody.data.orderId, userId },
      include: { payments: true },
    });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const payment = order.payments.find(
      (candidate) =>
        candidate.paymentMethod === "eSewa" && candidate.status === "PENDING"
    );
    if (
      order.status !== "PENDING" ||
      order.paymentStatus !== "PENDING" ||
      order.currency !== "NPR" ||
      !payment ||
      payment.amount.toString() !== order.total.toString()
    ) {
      return NextResponse.json(
        { error: "Order is not awaiting eSewa payment" },
        { status: 409 }
      );
    }

    const productCode = process.env.ESEWA_MERCHANT_CODE;
    const secretKey = process.env.ESEWA_SECRET_KEY;
    const formUrl = process.env.ESEWA_FORM_URL;
    const baseUrl = getAppBaseUrl();
    if (!productCode || !secretKey || !formUrl) {
      return NextResponse.json(
        { error: "eSewa payment is not configured" },
        { status: 500 }
      );
    }

    const transactionUuid = `${order.id}-${Date.now()}`;
    const discountedSubtotal = Math.max(
      0,
      Number(
        (Number(order.subtotal.toString()) -
          Number(order.discountAmount.toString())).toFixed(2)
      )
    );
    const amount = discountedSubtotal.toFixed(2);
    const tax = order.tax.toFixed(2);
    const shippingFee = order.shippingFee.toFixed(2);
    const grandTotal = order.total.toFixed(2);
    const signatureString = `total_amount=${grandTotal},transaction_uuid=${transactionUuid},product_code=${productCode}`;
    const signature = crypto
      .createHmac("sha256", secretKey)
      .update(signatureString)
      .digest("base64");

    return NextResponse.json({
      formUrl,
      payload: {
        amount,
        tax_amount: tax,
        product_service_charge: "0",
        product_delivery_charge: shippingFee,
        total_amount: grandTotal,
        transaction_uuid: transactionUuid,
        product_code: productCode,
        success_url: `${baseUrl}/api/payment/verify`,
        failure_url: `${baseUrl}/checkout?status=failed`,
        signed_field_names: "total_amount,transaction_uuid,product_code",
        signature,
      },
    });
  } catch (error) {
    console.error("eSewa initiation error:", error);
    return NextResponse.json(
      { error: "Failed to initiate eSewa payment" },
      { status: 500 }
    );
  }
}
