import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const syncCartSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().min(1).nullable(),
        quantity: z.number().int().positive().max(1000),
      })
    )
    .min(1)
    .max(100),
});

export async function POST(request: Request) {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const body: unknown = await request.json();
    const parsedBody = syncCartSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: "Guest cart items are invalid." },
        { status: 400 }
      );
    }

    const itemQuantities = new Map<string, (typeof parsedBody.data.items)[number]>();
    for (const item of parsedBody.data.items) {
      const key = `${item.productId}:${item.variantId ?? ""}`;
      const existing = itemQuantities.get(key);
      const quantity = (existing?.quantity ?? 0) + item.quantity;
      if (!Number.isSafeInteger(quantity)) {
        return NextResponse.json(
          { error: "Guest cart quantity is too large." },
          { status: 400 }
        );
      }
      itemQuantities.set(key, {
        ...item,
        quantity,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findFirst({ where: { userId } });
      const pendingUpdates: Array<{
        productId: string;
        productVariantId: string | null;
        quantity: number;
        price: Prisma.Decimal;
        existingItemId?: string;
      }> = [];

      for (const item of itemQuantities.values()) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
          include: {
            variants: {
              where: { isActive: true },
              include: { inventory: true },
            },
          },
        });
        if (!product || !product.isActive) {
          return {
            ok: false as const,
            status: 404,
            error: "A product in your guest cart is unavailable.",
          };
        }

        const hasActiveVariants = product.variants.length > 0;
        const variant = hasActiveVariants
          ? product.variants.find(({ id }) => id === item.variantId)
          : null;
        if (
          (hasActiveVariants && !variant) ||
          (!hasActiveVariants && item.variantId !== null)
        ) {
          return {
            ok: false as const,
            status: 400,
            error: `${product.name} has an invalid product option.`,
          };
        }

        const existingItem = cart
          ? await tx.cartItem.findFirst({
              where: {
                cartId: cart.id,
                productId: product.id,
                productVariantId: variant?.id ?? null,
              },
            })
          : null;
        const quantity = (existingItem?.quantity ?? 0) + item.quantity;
        const availableQuantity = variant
          ? Math.max(
              0,
              (variant.inventory?.quantity ?? 0) -
                (variant.inventory?.reservedQuantity ?? 0)
            )
          : product.stockQuantity;
        if (quantity > availableQuantity) {
          return {
            ok: false as const,
            status: 409,
            error: `Only ${availableQuantity} of ${product.name} are available.`,
          };
        }

        pendingUpdates.push({
          productId: product.id,
          productVariantId: variant?.id ?? null,
          quantity,
          price: variant?.price ?? product.price,
          existingItemId: existingItem?.id,
        });
      }

      const activeCart =
        cart ??
        (await tx.cart.create({
          data: {
            userId,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        }));

      for (const item of pendingUpdates) {
        if (item.existingItemId) {
          await tx.cartItem.update({
            where: { id: item.existingItemId },
            data: { quantity: item.quantity, price: item.price },
          });
        } else {
          await tx.cartItem.create({
            data: {
              cartId: activeCart.id,
              productId: item.productId,
              productVariantId: item.productVariantId,
              quantity: item.quantity,
              price: item.price,
            },
          });
        }
      }

      const cartItems = await tx.cartItem.findMany({
        where: { cartId: activeCart.id },
        select: { quantity: true },
      });

      return {
        ok: true as const,
        cartCount: cartItems.reduce((sum, item) => sum + item.quantity, 0),
      };
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Guest cart sync failed:", error);
    return NextResponse.json(
      { error: "Failed to sync guest cart." },
      { status: 500 }
    );
  }
}
