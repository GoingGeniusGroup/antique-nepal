"use client";
import Image from "next/image";
import type React from "react";
import dynamic from "next/dynamic";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, ShoppingCart } from "lucide-react";
import { cn, formatNpr } from "@/lib/utils";
import {
  getCategoryDisplayName,
  getCategoryImage,
} from "@/data/category-options";
import toast from "react-hot-toast";
import { useTheme } from "@/contexts/theme-context";
import { motion } from "framer-motion";
import { useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import type { ProductData } from "@/actions/products";
import { useSession } from "next-auth/react";
import {
  addGuestCartItem,
  updateStoredCartCount,
} from "@/lib/client-cart";

const VariantModal = dynamic(
  () => import("./variant-modal").then((module) => module.VariantModal),
  { ssr: false }
);

interface ProductCardProps {
  product: ProductData;
  index?: number;
  isWishlisted: boolean;
  toggleWishlist: (productId: string) => Promise<void>;
  wishlistLoaded?: boolean;
  productVariants?: ProductData["variants"];
}

export function ProductCard({
  product,
  index = 0,
  isWishlisted,
  toggleWishlist,
  wishlistLoaded,
  productVariants,
}: ProductCardProps) {
  const router = useRouter();
  const { theme, isReady } = useTheme();
  const isDark = isReady && theme === "dark";
  const productImage =
    product.image && product.image !== "/product_placeholder.jpeg"
      ? product.image
      : getCategoryImage(product.category) ?? "/product_placeholder.jpeg";
  const { data: session } = useSession();
  const userRole = (session?.user as { role?: string })?.role;
  const isAdmin = userRole === "ADMIN";
  const [loading, setLoading] = useState(false);
  const [showVariantModal, setShowVariantModal] = useState(false);
  const activeVariants =
    productVariants?.length ? productVariants : product.variants;

  const handleWishlistToggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    if (loading) return;

    if (isAdmin) {
      toast.error("Admin users cannot use wishlist");
      return;
    }

    try {
      setLoading(true);
      await toggleWishlist(product.id);
    } catch {
      toast.error("Failed to update wishlist");
    } finally {
      setLoading(false);
    }
  };

  const handleCartClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();

    if (isAdmin) {
      toast.error("Admin users cannot add to cart");
      return;
    }

    if (!product.inStock) {
      toast.error("Product is out of stock");
      return;
    }

    // If product has variants, show modal
    if (activeVariants.length > 0) {
      setShowVariantModal(true);
    } else {
      void handleAddToCart(null, 1);
    }
  };

  const handleAddToCart = async (
    variantId: string | null,
    quantity: number
  ) => {
    if (
      activeVariants.length > 0 &&
      (!variantId || !activeVariants.some((variant) => variant.id === variantId))
    ) {
      toast.error("Please select an available product option.");
      return;
    }

    if (!session?.user?.id) {
      addGuestCartItem(product.id, variantId, quantity);
      toast.success("Added to your cart");
      return;
    }

    if (activeVariants.length === 0 && variantId !== null) {
      toast.error("This product does not have selectable options.");
      return;
    }

    updateStoredCartCount(quantity, true);

    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          variantId,
          quantity,
        }),
      });

      if (res.status === 401) {
        updateStoredCartCount(-quantity);
        toast.error("Your session expired. Please sign in again.");
        router.push("/login");
        return;
      }

      if (!res.ok) {
        const result: unknown = await res.json().catch(() => null);
        const message =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Failed to add to cart";
        throw new Error(message);
      }

      toast.success("Added to cart!");
    } catch (error) {
      updateStoredCartCount(-quantity);
      console.error("[v0] Error adding to cart:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to add to cart"
      );
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: index * 0.05 }}
        whileHover={{ y: -4, scale: 1.02 }}
        className={cn(
          "group h-full flex flex-col rounded-lg md:rounded-xl overflow-hidden border hover:shadow-lg transition-all duration-300",
          isDark
            ? "border-white/10 bg-linear-to-br from-[#1f1f1f] to-[#2a2a2a]"
            : "border-[#e8e0d8] bg-white"
        )}
      >
        <Link
          href={`/products/${product.id}`}
          prefetch={true}
          className="flex flex-col h-full"
        >
          <div className="relative w-full aspect-square bg-muted overflow-hidden">
            <Image
              src={productImage}
              alt={product.name}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              className="object-cover group-hover:scale-105 transition-transform duration-300"
            />

            {!isAdmin && (
              <button
                onClick={handleWishlistToggle}
                className={cn(
                  "absolute top-2 right-2 cursor-pointer md:top-4 md:right-4 p-1.5 md:p-2 rounded-full transition-colors z-10 flex items-center justify-center",
                  isDark
                    ? "bg-white/90 hover:bg-white"
                    : "bg-white/95 hover:bg-white shadow-md"
                )}
                aria-label="Add to wishlist"
                disabled={loading}
              >
                {loading ? (
                  <Spinner className="w-4 h-4 text-red-500" />
                ) : (
                  <Heart
                    size={16}
                    className={cn(
                      "md:w-5 md:h-5 transition-colors",
                      !wishlistLoaded
                        ? "stroke-gray-400 opacity-50"
                        : isWishlisted
                        ? "fill-red-500 stroke-red-500"
                        : "stroke-black"
                    )}
                  />
                )}
              </button>
            )}

            {!product.inStock && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                <p className="text-white font-semibold">Out of Stock</p>
              </div>
            )}
          </div>

          {/* Product info */}
          <div
            className={cn(
              "flex-1 p-2 md:p-3 lg:p-4 flex flex-col gap-1.5 md:gap-2 lg:gap-3",
              isDark
                ? "bg-linear-to-br from-[#1f1f1f] to-[#2a2a2a] text-white"
                : "bg-white text-[#2d2520]"
            )}
          >
            {product.badge && (
              <div className="flex gap-2">
                <span
                  className={cn(
                    "inline-block px-2 py-0.5 text-[10px] md:text-xs font-medium rounded-full",
                    isDark
                      ? "bg-emerald-600 text-white"
                      : "bg-emerald-500/20 text-emerald-700"
                  )}
                >
                  {getCategoryDisplayName(product.badge)}
                </span>
              </div>
            )}

            <p
              className={cn(
                "font-semibold text-[11px] md:text-xs lg:text-sm leading-tight line-clamp-2",
                isDark ? "text-white" : "text-[#2d2520]"
              )}
            >
              {product.name}
            </p>

            <div
              className={cn(
                "flex items-center justify-between pt-1.5 md:pt-2 border-t",
                isDark ? "border-white/20" : "border-white/20"
              )}
            >
              <span
                className={cn(
                  "text-sm md:text-base lg:text-lg font-semibold font-cinzel",
                  isDark ? "text-slate-200" : "text-primary"
                )}
              >
                {formatNpr(product.price)}
              </span>

              {!isAdmin && (
                <button
                  className={cn(
                    "p-1.5 md:p-2 cursor-pointer rounded-lg transition-colors",
                    isDark ? "hover:bg-white/10" : "hover:bg-[#e8e0d8]/50"
                  )}
                  aria-label="Add to cart"
                  onClick={handleCartClick}
                  disabled={!product.inStock}
                >
                  <ShoppingCart
                    size={16}
                    className={cn(
                      "md:w-5 md:h-5",
                      isDark ? "text-white" : "text-[#2d2520]"
                    )}
                  />
                </button>
              )}
            </div>
          </div>
        </Link>
      </motion.div>

      {showVariantModal && (
        <VariantModal
          isOpen={showVariantModal}
          onClose={() => setShowVariantModal(false)}
          productName={product.name}
          variants={activeVariants}
          basePrice={product.price}
          onAddToCart={handleAddToCart}
        />
      )}
    </>
  );
}
