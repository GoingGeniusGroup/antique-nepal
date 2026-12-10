import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { variantUpdateSchema } from "@/app/validations/product/variant/variant-schema";
import { revalidateTag } from "next/cache";
import { requireAdminApi } from "@/lib/admin-api-auth";

// UPDATE VARIANT
export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { response } = await requireAdminApi();
  if (response) return response;

  const { params } = await context;
  const { id } = await params;
  try {
    const json = await req.json();
    const parsed = variantUpdateSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.update({
        where: { id },
        data: parsed.data,
      });
      await tx.inventory.upsert({
        where: { productVariantId: variant.id },
        create: {
          productVariantId: variant.id,
          quantity: 0,
          reservedQuantity: 0,
        },
        update: {},
      });
      return variant;
    });
    revalidateTag("products", "max");
    return NextResponse.json({ updated });
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "Failed to update variant" },
      { status: 500 }
    );
  }
}

// DELETE VARIANT
export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { response } = await requireAdminApi();
  if (response) return response;

  const { params } = await context;
  const { id } = await params;
  try {
    await prisma.productVariant.delete({
      where: { id },
    });
    revalidateTag("products", "max");
    return NextResponse.json(
      { message: "Variant deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error deleting variant:", error);
    return NextResponse.json(
      { message: "Failed to delete variant" },
      { status: 500 }
    );
  }
}
