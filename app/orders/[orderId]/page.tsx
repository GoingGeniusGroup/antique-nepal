import { auth } from "@/lib/auth";
import { sendReceiptForPaidOrder } from "@/lib/order-receipt";
import prisma from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";

export default async function OrderPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, userId: session.user.id },
    select: {
      id: true,
      status: true,
      paymentStatus: true,
      payments: {
        select: { paymentMethod: true, status: true },
      },
    },
  });
  if (!order) {
    notFound();
  }

  const paidPayment = order.payments.find(
    (payment) => payment.status === "PAID" && payment.paymentMethod
  );
  if (
    order.status !== "CONFIRMED" ||
    order.paymentStatus !== "PAID" ||
    !paidPayment?.paymentMethod
  ) {
    redirect(`/profile/${encodeURIComponent(orderId)}`);
  }

  try {
    await sendReceiptForPaidOrder(order.id, paidPayment.paymentMethod);
  } catch (error) {
    console.error(
      `Order ${order.id} is confirmed, but its receipt email failed.`,
      error
    );
  }

  redirect(`/profile/${encodeURIComponent(orderId)}?payment=success`);
}
