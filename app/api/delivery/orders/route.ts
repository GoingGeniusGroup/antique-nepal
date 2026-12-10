import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireDeliveryApi } from "@/lib/delivery-api-auth";

const COD_METHODS = ["Cash on Delivery", "COD"];
const NEPAL_UTC_OFFSET_MINUTES = 5 * 60 + 45;

function getNepalDayStart(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const part = (type: "year" | "month" | "day") =>
    Number(parts.find((value) => value.type === type)?.value);
  return new Date(
    Date.UTC(part("year"), part("month") - 1, part("day")) -
      NEPAL_UTC_OFFSET_MINUTES * 60_000
  );
}

const deliveryOrderSelect = {
  id: true,
  orderNumber: true,
  status: true,
  paymentStatus: true,
  total: true,
  createdAt: true,
  deliveredAt: true,
  codCollectedAt: true,
  shippingRecipientName: true,
  shippingPhone: true,
  shippingProvince: true,
  shippingDistrict: true,
  shippingCity: true,
  shippingStreet: true,
  shippingWardLandmark: true,
  user: { select: { name: true } },
  shippingAddress: {
    select: {
      fullName: true,
      phone: true,
      addressLine1: true,
      addressLine2: true,
      city: true,
      district: true,
      state: true,
      postalCode: true,
      country: true,
    },
  },
  items: {
    select: {
      id: true,
      productName: true,
      variantName: true,
      quantity: true,
    },
  },
  payments: {
    orderBy: { createdAt: "desc" as const },
    take: 1,
    select: { paymentMethod: true },
  },
  deliveryPerson: { select: { id: true, name: true, email: true } },
  codCollectedBy: { select: { id: true, name: true, email: true } },
} satisfies Prisma.OrderSelect;

function serializeOrder(order: Prisma.OrderGetPayload<{ select: typeof deliveryOrderSelect }>) {
  const address = order.shippingAddress;
  const method = order.payments[0]?.paymentMethod ?? null;
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: method,
    total: order.total.toString(),
    createdAt: order.createdAt,
    deliveredAt: order.deliveredAt,
    codCollectedAt: order.codCollectedAt,
    customerName:
      order.shippingRecipientName || address.fullName || order.user.name || "Customer",
    phone: order.shippingPhone || address.phone,
    address: [
      order.shippingStreet || address.addressLine1,
      order.shippingWardLandmark || address.addressLine2,
      order.shippingCity || address.city,
      order.shippingDistrict || address.district,
      order.shippingProvince || address.state,
      address.postalCode,
      address.country,
    ]
      .filter(Boolean)
      .join(", "),
    items: order.items,
    deliveryPerson: order.deliveryPerson,
    codCollectedBy: order.codCollectedBy,
  };
}

export async function GET() {
  const actor = await requireDeliveryApi();
  if (actor.response) return actor.response;

  try {
    const isAdmin = actor.role === "ADMIN";
    const activeWhere: Prisma.OrderWhereInput = {
      status: { notIn: ["DELIVERED", "CANCELLED", "REFUNDED"] },
    };

    const assignedOrders = await prisma.order.findMany({
      where: {
        ...activeWhere,
        ...(isAdmin ? {} : { deliveryPersonId: actor.userId }),
      },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: deliveryOrderSelect,
    });

    const showingUnassignedFallback = !isAdmin && assignedOrders.length === 0;
    const pendingOrders = showingUnassignedFallback
      ? await prisma.order.findMany({
          where: {
            ...activeWhere,
            deliveryPersonId: null,
            paymentStatus: "PENDING",
            payments: {
              some: { paymentMethod: { in: COD_METHODS } },
            },
          },
          orderBy: { createdAt: "asc" },
          take: 100,
          select: deliveryOrderSelect,
        })
      : assignedOrders;

    const completedWhere: Prisma.OrderWhereInput = {
      status: "DELIVERED",
      ...(isAdmin
        ? {}
        : {
            OR: [
              { deliveryPersonId: actor.userId },
              { codCollectedById: actor.userId },
            ],
          }),
    };
    const today = getNepalDayStart(new Date());
    const completedTodayWhere: Prisma.OrderWhereInput = {
      ...completedWhere,
      deliveredAt: { gte: today },
    };
    const cashTodayWhere: Prisma.OrderWhereInput = {
      ...(isAdmin ? {} : { codCollectedById: actor.userId }),
      codCollectedAt: { gte: today },
    };
    const pendingCodWhere: Prisma.OrderWhereInput = showingUnassignedFallback
      ? {
          ...activeWhere,
          deliveryPersonId: null,
          paymentStatus: "PENDING",
          payments: { some: { paymentMethod: { in: COD_METHODS } } },
        }
      : {
          ...activeWhere,
          ...(isAdmin ? {} : { deliveryPersonId: actor.userId }),
          paymentStatus: "PENDING",
          payments: { some: { paymentMethod: { in: COD_METHODS } } },
        };

    const [completedOrders, completedToday, cashCollected, pendingCodOrders] =
      await Promise.all([
        prisma.order.findMany({
          where: completedWhere,
          orderBy: [{ deliveredAt: "desc" }, { createdAt: "desc" }],
          take: 100,
          select: deliveryOrderSelect,
        }),
        prisma.order.count({ where: completedTodayWhere }),
        prisma.order.aggregate({
          where: cashTodayWhere,
          _sum: { total: true },
        }),
        prisma.order.count({ where: pendingCodWhere }),
      ]);

    return NextResponse.json({
      pendingOrders: pendingOrders.map(serializeOrder),
      completedOrders: completedOrders.map(serializeOrder),
      showingUnassignedFallback,
      summary: {
        pendingCodOrders,
        completedToday,
        cashCollectedToday: Number(cashCollected._sum.total ?? 0),
      },
    });
  } catch (error) {
    console.error("Delivery orders fetch failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch delivery orders" },
      { status: 500 }
    );
  }
}
