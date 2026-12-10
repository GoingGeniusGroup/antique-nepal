import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { AddProductSchema } from "@/app/validations/product/product-schema";
import { success, ZodError } from "zod";
import { revalidateTag } from "next/cache";
import { requireAdminApi } from "@/lib/admin-api-auth";
import { ensureDefaultProductInventory } from "@/lib/product-inventory";

// helper to generate slug
function generateSlug(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "") // remove special characters
    .replace(/\s+/g, "-"); // replace spaces with hyphen
}

// Fetch all products
export async function GET(req: NextRequest) {
  const { response } = await requireAdminApi();
  if (response) return response;

  const { searchParams } = new URL(req.url);
  const page = Number(searchParams.get("page") || 1);
  const pageSize = Math.min(Number(searchParams.get("pageSize") || 10), 100);
  const q = (searchParams.get("q") || "").trim();
  const sort = searchParams.get("sort") || "createdAt"; // createdAt | name | price | isActive
  const order = (searchParams.get("order") || "desc") as "asc" | "desc";

  const where: Prisma.ProductWhereInput | undefined = q
    ? {
        OR: [
          { name: { contains: q, mode: Prisma.QueryMode.insensitive } },
          { sku: { contains: q, mode: Prisma.QueryMode.insensitive } },
        ],
      }
    : {};

  // Fetch total count + paginated data
  const [total, data] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: { [sort]: order },
      include: {
        categories: { include: { category: true } },
        images: true,
        variants: {
          include: {
            inventory: { select: { quantity: true } },
          },
        },
        reviews: true,
        wishlistItems: true,
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  // Map to frontend-friendly format
  const safe = data.map((p) => ({
    ...p,
    price: (p.price as unknown as Prisma.Decimal).toString(),
    stockQuantity:
      p.variants.find((variant) => variant.name === "Default")?.inventory
        ?.quantity ?? p.stockQuantity,
    categories:
      p.categories?.map((pc) => ({
        id: pc.category.id,
        name: pc.category.name,
      })) || [],
  }));

  return NextResponse.json({ page, pageSize, total, data: safe });
}

// Create Products
export async function POST(req: NextRequest) {
  const { response } = await requireAdminApi();
  if (response) return response;

  try {
    const body = await req.json();
    const data = AddProductSchema.parse(body);

    // generate slug automatically from name
    const slug = generateSlug(data.name);

    // Check duplicate slug or sku
    const existing = await prisma.product.findFirst({
      where: {
        OR: [{ sku: data.sku }],
      },
    });

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          message: "Product with this slug or SKU already exists",
        },
        { status: 400 }
      );
    }

    // Create product
    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          ...data,
          slug,
        },
      });

      await ensureDefaultProductInventory(tx, {
        productId: created.id,
        productSku: created.sku,
        price: created.price,
        quantity: created.stockQuantity,
      });

      return created;
    });
    revalidateTag("products", "max");
    return NextResponse.json({ success: true, product }, { status: 201 });
  } catch (error) {
    console.error("Product create error:", error);

    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, errors: error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Server error" },
      { status: 500 }
    );
  }
}
