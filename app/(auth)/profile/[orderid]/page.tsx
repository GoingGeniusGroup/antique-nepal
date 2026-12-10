import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import OrderDetailClient from "./components/OrderDetailClient";

async function getOrderDetails(orderId: string, userId: string) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId: userId },
    include: {
      items: {
        include: {
          product: {
            include: {
              images: {
                where: { isPrimary: true },
              },
            },
          },
          productVariant: {
            select: { color: true, size: true },
          },
        },
      },
      shippingAddress: true,
      billingAddress: true,
    },
  });

  if (!order) {
    notFound();
  }

  return order;
}

export default async function OrderDetailPage(props: {
  params: { orderid: string };
}) {
  const { orderid } = await props.params;
  const session = await auth();
  if (!session?.user?.id) {
    notFound();
  }

  const order = await getOrderDetails(orderid, session.user.id);

  const serializableOrder = {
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
    items: order.items.map((item) => {
      const serializedItem = { ...item };
      Reflect.deleteProperty(serializedItem, "costPrice");
      return {
        ...serializedItem,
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
      };
    }),
  };

  return <OrderDetailClient order={serializableOrder} />;
}
