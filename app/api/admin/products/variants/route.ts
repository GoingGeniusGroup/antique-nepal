import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { variantSchema } from "@/app/validations/product/variant/variant-schema";
import { revalidateTag } from "next/cache";
import { requireAdminApi } from "@/lib/admin-api-auth";

// CREATE VARIANT
export async function POST(req: Request) {
  const { response } = await requireAdminApi();
  if (response) return response;

  try {
    const json = await req.json();

    const parsed = variantSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const variant = await prisma.$transaction(async (tx) => {
      const created = await tx.productVariant.create({ data });
      await tx.inventory.upsert({
        where: { productVariantId: created.id },
        create: {
          productVariantId: created.id,
          quantity: 0,
          reservedQuantity: 0,
        },
        update: {},
      });
      return created;
    });
    revalidateTag("products", "max");

    return NextResponse.json({ variant }, { status: 201 });
  } catch (error) {
    console.error("Error creating variant:", error);
    return NextResponse.json(
      { message: "Failed to create variant" },
      { status: 500 }
    );
  }
}

// GET VARIANTS BY PRODUCT ID
export async function GET(req: Request) {
  const { response } = await requireAdminApi();
  if (response) return response;

  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("productId");

    if (!productId) {
      return NextResponse.json(
        { message: "productId is required" },
        { status: 400 }
      );
    }

    const variants = await prisma.productVariant.findMany({
      where: { productId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ variants }, { status: 200 });
  } catch (error) {
    console.error("Error fetching variants:", error);
    return NextResponse.json(
      { message: "Failed to fetch variants" },
      { status: 500 }
    );
  }
}
