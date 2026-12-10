import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma, Role } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin-api-auth";

export async function GET(req: Request) {
  const { response } = await requireAdminApi();
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const page = Number(searchParams.get("page") || 1);
  const pageSize = Math.min(Number(searchParams.get("pageSize") || 10), 100);
  const q = (searchParams.get("q") || "").trim();
  const requestedSort = searchParams.get("sort") || "createdAt";
  const sortableFields = ["createdAt", "email", "name", "role", "isActive"] as const;
  const sort = sortableFields.includes(
    requestedSort as (typeof sortableFields)[number]
  )
    ? (requestedSort as (typeof sortableFields)[number])
    : "createdAt";
  const order = (searchParams.get("order") || "desc") as "asc" | "desc";
  const requestedRole = searchParams.get("role");
  if (
    requestedRole &&
    !Object.values(Role).includes(requestedRole as Role)
  ) {
    return NextResponse.json({ error: "Invalid role filter" }, { status: 400 });
  }

  const where: Prisma.UserWhereInput = {
    ...(requestedRole ? { role: requestedRole as Role } : {}),
    ...(q
      ? {
        OR: [
          { email: { contains: q, mode: Prisma.QueryMode.insensitive } },
          { name: { contains: q, mode: Prisma.QueryMode.insensitive } },
        ],
      }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { [sort]: order },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return NextResponse.json({ page, pageSize, total, data });
}
