import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import ProfileView from "./components/ProfileView";
import type { UserWithRelations } from "./components/ProfileContent";

export default async function ProfilePage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      orders: {
        include: {
          items: {
            include: {
              product: {
                include: {
                  images: true,
                },
              },
              productVariant: {
                select: { color: true, size: true },
              },
            },
          },
          payments: {
            select: {
              paymentMethod: true,
              status: true,
            },
            take: 1,
          },
        },
        orderBy: { createdAt: "desc" },
      },
      addresses: true,
    },
  });

  if (!user) redirect("/login");

  const serializableUser: UserWithRelations = {
    ...user,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    emailVerified: user.emailVerified ? user.emailVerified.toISOString() : null,
    verificationExpiry: user.verificationExpiry?.toISOString() ?? null,
    orders: user.orders.map((order) => ({
      ...order,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      subtotal: Number(order.subtotal),
      shippingCost: Number(order.shippingCost),
      shippingFee: Number(order.shippingFee),
      discountAmount: Number(order.discountAmount),
      tax: Number(order.tax),
      total: Number(order.total),
      stockDeductedAt: order.stockDeductedAt?.toISOString() ?? null,
      stockRestoredAt: order.stockRestoredAt?.toISOString() ?? null,
      receiptEmailSentAt: order.receiptEmailSentAt?.toISOString() ?? null,
      receiptEmailSendingAt: order.receiptEmailSendingAt?.toISOString() ?? null,
      shippingRecipientName: order.shippingRecipientName,
      shippingPhone: order.shippingPhone,
      shippingProvince: order.shippingProvince,
      shippingDistrict: order.shippingDistrict,
      shippingCity: order.shippingCity,
      shippingStreet: order.shippingStreet,
      shippingWardLandmark: order.shippingWardLandmark,
      items: order.items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
        price: Number(item.price),
        total: Number(item.total),
        product: {
          images: item.product.images.map((image) => ({
            ...image,
            createdAt: image.createdAt.toISOString(),
          })),
        },
        productVariant: item.productVariant,
      })),
      payments: order.payments.map((payment) => ({
        paymentMethod: payment.paymentMethod,
        status: payment.status,
      })),
    })),
    addresses: user.addresses.map((address) => ({
      ...address,
      createdAt: address.createdAt.toISOString(),
      updatedAt: address.updatedAt.toISOString(),
    })),
  };

  return <ProfileView user={serializableUser} />;
}
