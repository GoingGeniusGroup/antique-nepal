import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import ProfileView from "./components/ProfileView";
import type { UserWithRelations } from "./components/ProfileContent";

const ORDERS_PER_PAGE = 5;

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const requestedPage = (await searchParams).page;
  const parsedPage = Number.parseInt(
    Array.isArray(requestedPage)
      ? requestedPage[0] ?? "1"
      : requestedPage ?? "1",
    10
  );
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [user, orderCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        image: true,
        createdAt: true,
        addresses: true,
      },
    }),
    prisma.order.count({ where: { userId: session.user.id } }),
  ]);

  if (!user) redirect("/login");

  const totalPages = Math.ceil(orderCount / ORDERS_PER_PAGE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const orders = await prisma.order.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    skip: (currentPage - 1) * ORDERS_PER_PAGE,
    take: ORDERS_PER_PAGE,
    select: {
      id: true,
      orderNumber: true,
      status: true,
      total: true,
      createdAt: true,
      payments: {
        select: { paymentMethod: true, status: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  const serializableUser: UserWithRelations = {
    ...user,
    createdAt: user.createdAt.toISOString(),
    orders: orders.map((order) => ({
      ...order,
      createdAt: order.createdAt.toISOString(),
      total: Number(order.total),
      payments: order.payments.map((payment) => ({
        paymentMethod: payment.paymentMethod,
        status: payment.status,
      })),
    })),
    orderCount,
    orderPage: currentPage,
    addresses: user.addresses.map((address) => ({
      ...address,
      createdAt: address.createdAt.toISOString(),
      updatedAt: address.updatedAt.toISOString(),
    })),
  };

  return <ProfileView user={serializableUser} />;
}
