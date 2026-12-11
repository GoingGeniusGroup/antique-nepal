import React from "react";
import nodemailer from "nodemailer";
import { renderToBuffer } from "@react-pdf/renderer";
import type { DocumentProps } from "@react-pdf/renderer";
import { getResendClient } from "@/lib/resend";
import OrderDetailPDF from "@/app/(auth)/profile/[orderid]/components/OrderDetailPDF";
import { getAppBaseUrl } from "@/lib/app-url";

export async function sendVerificationEmail(email: string, token: string) {
  const transporter = nodemailer.createTransport({
    service: "Gmail", // or any email service
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  const verificationUrl = new URL(
    "/action/auth/email-verification",
    getAppBaseUrl()
  );
  verificationUrl.searchParams.set("token", token);

  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: email,
    subject: "Verify your email",
    html: `<p>Click <a href="${verificationUrl.toString()}">here</a> to verify your email. This link expires in 24 hours.</p>`,
  };

  await transporter.sendMail(mailOptions);
}

type OrderDetailPDFProps = React.ComponentProps<typeof OrderDetailPDF>["order"];

export interface SendOrderReceiptParams {
  order: OrderDetailPDFProps;
  customerEmail: string;
  customerName?: string | null;
  paymentMethod: string;
}

export async function sendOrderReceiptEmail({
  order,
  customerEmail,
  customerName,
  paymentMethod,
}: SendOrderReceiptParams) {
  const normalizedEmail = customerEmail.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error(`Invalid customer email address for order ${order.id}`);
  }

  let pdfBuffer: Buffer;
  try {
    const pdfDocument = React.createElement(OrderDetailPDF, {
      order,
      paymentMethod,
    });
    pdfBuffer = await renderToBuffer(
      pdfDocument as React.ReactElement<DocumentProps>
    );
    if (!pdfBuffer.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
      throw new Error("Renderer output does not have a PDF signature");
    }
  } catch (error) {
    console.error("Failed to render order receipt PDF", {
      orderId: order.id,
      error,
    });
    throw new Error(
      `Failed to render PDF receipt for order ${order.id}: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }

  const configuredFrom = process.env.EMAIL_FROM?.trim();
  const configuredAddress =
    configuredFrom ||
    (process.env.NODE_ENV === "development"
      ? "Alena Collection <onboarding@resend.dev>"
      : "");
  const fromAddress = configuredAddress.replace(/^(['"])(.*)\1$/, "$2").trim();
  if (!fromAddress) {
    throw new Error(
      "Missing EMAIL_FROM. Configure a sender address on a verified Resend domain."
    );
  }
  const fromEmail = fromAddress.match(/<([^<>]+)>/)?.[1] ?? fromAddress;
  const isResendTestSender =
    fromEmail.toLowerCase() === "onboarding@resend.dev";
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fromEmail) ||
    (process.env.NODE_ENV === "production" &&
      fromEmail.toLowerCase().endsWith("@resend.dev") &&
      !isResendTestSender)
  ) {
    throw new Error(
      "EMAIL_FROM must be a valid address on a verified sending domain in production."
    );
  }

  const recipientName =
    customerName || order.shippingAddress?.fullName || "Valued Customer";
  const formattedTotal = Number(order.total).toLocaleString();
  const discountAmount = Number(order.discountAmount);
  const couponDiscountLine =
    discountAmount > 0
      ? `<p style="margin: 0 0 16px; color: #3f3f46;">Promo code ${order.couponCode ? `(${escapeHtml(order.couponCode)}) ` : ""}discount: <strong>- NPR ${discountAmount.toLocaleString()}</strong></p>`
      : "";
  const resend = getResendClient();

  const { data, error } = await resend.emails
    .send(
      {
        from: fromAddress,
        to: [normalizedEmail],
        subject: `Order Receipt #${order.orderNumber} — Alena Collection`,
        html: `
      <div style="font-family: Arial, Helvetica, sans-serif; color: #18181b; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e4e4e7; border-radius: 8px;">
        <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; color: #c6933a; margin: 0 0 8px;">
          ALENA COLLECTION
        </p>
        <h2 style="margin: 0 0 12px; font-size: 22px; color: #18181b;">
          Thank you for your order, ${escapeHtml(recipientName)}!
        </h2>
        <p style="margin: 0 0 16px; line-height: 1.6; color: #3f3f46;">
          Your payment of <strong>NPR ${formattedTotal}</strong> for order
          <strong>#${order.orderNumber}</strong> has been confirmed. Your official PDF
          receipt is attached to this email.
        </p>
        ${couponDiscountLine}
        <p style="margin: 24px 0 0; font-size: 12px; color: #71717a;">
          If you have any questions about your order, simply reply to this email.
        </p>
      </div>
    `,
        attachments: [
          {
            filename: `Receipt-${order.id}.pdf`,
            content: pdfBuffer,
          },
        ],
      },
      { idempotencyKey: `order-receipt-${order.id}` }
    )
    .catch((sendError: unknown) => {
      console.error("Resend request failed for order receipt", {
        orderId: order.id,
        error: sendError,
      });
      throw new Error(
        `Resend request failed for order ${order.id}: ${
          sendError instanceof Error ? sendError.message : String(sendError)
        }`
      );
    });

  if (error || !data?.id) {
    console.error("Resend failed to send order receipt", {
      orderId: order.id,
      error,
    });
    throw new Error(
      `Resend delivery failed for order ${order.id}: ${
        error?.message ?? "No email ID was returned"
      }`
    );
  }

  console.info("Order receipt email sent", {
    orderId: order.id,
    emailId: data.id,
  });

  return { success: true, emailId: data.id };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const replacements: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return replacements[character];
  });
}
