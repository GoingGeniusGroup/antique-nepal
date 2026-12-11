"use server";

import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  calculateShippingTotals,
  shippingAddressSchema,
} from "@/lib/shipping";
import {
  incrementCouponUsage,
  normalizeCouponCode,
  validateCouponCode,
} from "@/lib/coupons";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const checkoutPaymentMethodSchema = z.enum([
  "Cash on Delivery",
  "eSewa",
  "Khalti",
]);

/**
 * Create an order from the user's cart
 */
export async function createOrder(data: {
  shippingAddress: unknown;
  paymentMethod: string;
  customerNote?: string;
  couponCode?: unknown;
}) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const userId = session.user.id;
    const parsedAddress = shippingAddressSchema.safeParse(data.shippingAddress);
    if (!parsedAddress.success) {
      return {
        success: false,
        error: parsedAddress.error.issues[0]?.message || "Invalid shipping address",
      };
    }

    const parsedPaymentMethod = checkoutPaymentMethodSchema.safeParse(
      data.paymentMethod
    );
    if (!parsedPaymentMethod.success) {
      return { success: false, error: "Select a valid payment method" };
    }
    if (
      data.couponCode !== undefined &&
      data.couponCode !== null &&
      typeof data.couponCode !== "string"
    ) {
      return { success: false, error: "Invalid promo code." };
    }
    const addressInput = parsedAddress.data;
    const paymentMethod = parsedPaymentMethod.data;
    const couponCode =
      typeof data.couponCode === "string"
        ? normalizeCouponCode(data.couponCode)
        : "";

    // Get cart with items
    const cart = await prisma.cart.findFirst({
      where: { userId },
      select: {
        id: true,
        items: {
          select: {
            productId: true,
            productVariantId: true,
            quantity: true,
            product: {
              select: {
                name: true,
                sku: true,
                costPrice: true,
                price: true,
                stockQuantity: true,
                isActive: true,
              },
            },
            productVariant: {
              select: {
                name: true,
                sku: true,
                costPrice: true,
                price: true,
                isActive: true,
                inventory: {
                  select: { quantity: true, reservedQuantity: true },
                },
              },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return { success: false, error: "Cart is empty" };
    }

    const checkoutItems = cart.items.map((item) => ({
      ...item,
      price: item.productVariant?.price ?? item.product.price,
    }));
    const unavailableItem = checkoutItems.find((item) => {
      if (!item.product.isActive || item.productVariant?.isActive === false) {
        return true;
      }

      const availableQuantity = item.productVariant
        ? Math.max(
            0,
            (item.productVariant.inventory?.quantity ?? 0) -
              (item.productVariant.inventory?.reservedQuantity ?? 0)
          )
        : item.product.stockQuantity;

      return item.quantity > availableQuantity;
    });

    if (unavailableItem) {
      return {
        success: false,
        error: `${unavailableItem.product.name} no longer has enough stock.`,
      };
    }

    const subtotal = Number(
      checkoutItems
        .reduce((sum, item) => sum + Number(item.price) * item.quantity, 0)
        .toFixed(2)
    );
    const { shippingFee, grandTotal: subtotalWithShipping } = calculateShippingTotals(
      subtotal,
      addressInput.district
    );
    const tax = 0;

    // Generate order number
    const orderNumber = `ORD-${Date.now()}-${Math.random()
      .toString(36)
      .substr(2, 9)
      .toUpperCase()}`;

    // Create order in transaction
    const transactionResult = await prisma.$transaction(async (tx) => {
      let savedCouponCode: string | null = null;
      let discountAmount = 0;
      if (couponCode) {
        const couponResult = await validateCouponCode(tx, couponCode, subtotal);
        if (!couponResult.valid) {
          return { ok: false as const, error: couponResult.error };
        }

        const usageIncremented = await incrementCouponUsage(
          tx,
          couponResult.coupon
        );
        if (!usageIncremented) {
          return {
            ok: false as const,
            error:
              "This promo code is no longer available. Please apply another code.",
          };
        }
        savedCouponCode = couponResult.coupon.code;
        discountAmount = couponResult.discountAmount;
      }

      const grandTotal = Number(
        (subtotalWithShipping - discountAmount).toFixed(2)
      );
      const savedAddress =
        (await tx.address.findFirst({
          where: {
            userId,
            fullName: addressInput.fullName,
            phone: addressInput.phone,
            addressLine1: addressInput.street,
            addressLine2: addressInput.wardLandmark,
            city: addressInput.city,
            district: addressInput.district,
            state: addressInput.province,
            country: "Nepal",
          },
        })) ??
        (await tx.address.create({
          data: {
            userId,
            type: "BOTH",
            fullName: addressInput.fullName,
            phone: addressInput.phone,
            addressLine1: addressInput.street,
            addressLine2: addressInput.wardLandmark,
            city: addressInput.city,
            district: addressInput.district,
            state: addressInput.province,
            postalCode: "",
            country: "Nepal",
          },
        }));

      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          userId,
          status: "PENDING",
          paymentStatus: "PENDING",
          subtotal,
          shippingCost: shippingFee,
          shippingFee,
          couponCode: savedCouponCode,
          discountAmount,
          shippingProvince: addressInput.province,
          shippingDistrict: addressInput.district,
          shippingCity: addressInput.city,
          shippingStreet: addressInput.street,
          shippingWardLandmark: addressInput.wardLandmark,
          shippingRecipientName: addressInput.fullName,
          shippingPhone: addressInput.phone,
          tax,
          total: grandTotal,
          currency: "NPR",
          shippingAddressId: savedAddress.id,
          billingAddressId: savedAddress.id,
          customerNote: data.customerNote,
          items: {
            create: checkoutItems.map((item) => ({
              productId: item.productId,
              productVariantId: item.productVariantId,
              productName: item.product.name,
              variantName: item.productVariant?.name || "",
              sku: item.productVariant?.sku || item.product.sku,
              quantity: item.quantity,
              price: item.price,
              costPrice:
                item.productVariant?.costPrice ?? item.product.costPrice,
              total: Number(item.price) * item.quantity,
            })),
          },
          payments: {
            create: {
              amount: grandTotal,
              currency: "NPR",
              status: "PENDING",
              paymentMethod,
              metadata: {
                paymentType: paymentMethod,
                createdAt: new Date().toISOString(),
              },
            },
          },
        },
      });

      // Clear cart
      await tx.cartItem.deleteMany({
        where: { cartId: cart.id },
      });

      return { ok: true as const, order: newOrder };
    }, { maxWait: 15000, timeout: 25000 });

    if (!transactionResult.ok) {
      return { success: false, error: transactionResult.error };
    }
    const order = transactionResult.order;

    // Revalidate profile page to show new order
    revalidatePath("/profile");

    return {
      success: true,
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        total: order.total.toString(),
        shippingFee: order.shippingFee.toString(),
      },
    };
  } catch (error) {
    console.error("Checkout error:", error);
    return { success: false, error: "Failed to create order" };
  }
}

/**
 * Get user's cart with items
 */
export async function getCart() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const cart = await prisma.cart.findFirst({
      where: { userId: session.user.id },
      select: {
        items: {
          select: {
            id: true,
            quantity: true,
            product: {
              select: {
                name: true,
                price: true,
                images: {
                  take: 1,
                  orderBy: { isPrimary: "desc" },
                  select: { url: true },
                },
              },
            },
            productVariant: {
              select: { color: true, size: true, price: true },
            },
          },
        },
      },
    });

    const cartItems =
      cart?.items.map((ci) => ({
        id: ci.id,
        name: ci.product.name,
        price: Number(ci.productVariant?.price ?? ci.product.price),
        quantity: ci.quantity,
        color: ci.productVariant?.color || "",
        size: ci.productVariant?.size || "",
        image: ci.product.images[0]?.url || "",
      })) || [];

    return { success: true, items: cartItems };
  } catch (error) {
    console.error("Get cart error:", error);
    return { success: false, error: "Failed to get cart" };
  }
}

/**
 * Get user's addresses
 */
export async function getUserAddresses() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const addresses = await prisma.address.findMany({
      where: { userId: session.user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });

    return { success: true, addresses };
  } catch (error) {
    console.error("Get addresses error:", error);
    return { success: false, error: "Failed to get addresses" };
  }
}

export async function getLatestShippingAddress() {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) {
      return { success: false, error: "Unauthorized" };
    }

    const order = await prisma.order.findFirst({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        shippingAddress: {
          select: {
            fullName: true,
            phone: true,
            state: true,
            district: true,
            city: true,
            addressLine1: true,
            addressLine2: true,
          },
        },
      },
    });
    const address = order?.shippingAddress;

    return {
      success: true,
      address: address
        ? {
            fullName: address.fullName,
            phone: address.phone,
            province: address.state,
            district: address.district ?? "",
            city: address.city,
            street: address.addressLine1,
            wardLandmark: address.addressLine2 ?? "",
          }
        : null,
    };
  } catch (error) {
    console.error("Get latest shipping address error:", error);
    return { success: false, error: "Failed to get saved delivery address" };
  }
}
