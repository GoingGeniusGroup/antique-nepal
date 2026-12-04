"use client";

import {
  Star,
  Heart,
  Share2,
  Minus,
  Plus,
  ShoppingCart,
  Truck,
  RotateCcw,
  Shield,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import toast from "react-hot-toast";
import type { Product, ProductReview } from "@/lib/product";
import { formatNpr } from "@/lib/utils";

export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  price?: number;
  color?: string;
  size?: string;
  images?: { url: string; altText?: string }[];
  inventory?: { quantity: number };
  stockQuantity: number;
}

interface ProductInfoProps {
  product: Pick<Product, "id" | "name" | "description" | "price" | "reviews">;
  isWishlisted: boolean;
  wishlistLoading: boolean;
  handleWishlistToggle: () => void;
  isAdmin: boolean;
  onAddToCartClick: () => void;
  isAddingToCart: boolean;
  variants: ProductVariant[];
  selectedVariantId: string | null;
  onVariantChange: (variantId: string) => void;
  productStock: number;
  variantsLoaded: boolean;
  quantity: number;
  onQuantityChange: (quantity: number) => void;
}

const calculateAverageRating = (reviews: ProductReview[]) => {
  if (reviews.length === 0) return 0;
  const sum = reviews.reduce((acc, review) => acc + review.rating, 0);
  return (sum / reviews.length).toFixed(1);
};

export const ProductInfo = ({
  product,
  isWishlisted,
  wishlistLoading,
  handleWishlistToggle,
  isAdmin,
  onAddToCartClick,
  isAddingToCart,
  variants,
  selectedVariantId,
  onVariantChange,
  productStock,
  variantsLoaded,
  quantity,
  onQuantityChange,
}: ProductInfoProps) => {
  const averageRating = calculateAverageRating(product.reviews);
  const selectedVariant = variants.find((variant) => variant.id === selectedVariantId);
  const availableStock = variants.length > 0 ? selectedVariant?.stockQuantity ?? 0 : productStock;
  const isOutOfStock = variantsLoaded && availableStock <= 0;

  const handleShare = async () => {
    const shareData = {
      title: product.name,
      text: "Check out this amazing product!",
      url: typeof window !== "undefined" ? window.location.href : "",
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        toast.success("Shared successfully!");
      } else {
        await navigator.clipboard.writeText(shareData.url);
        toast.success("Link copied to clipboard!");
      }
    } catch (error) {
      console.error("Error sharing:", error);
      toast.error("Failed to share product.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <div className="flex items-center gap-1">
            <Star className="h-4 w-4 fill-orange-400 text-orange-400" />
            <span className="font-medium text-orange-400">{averageRating}</span>
            <span className="text-sm text-muted-foreground">
              ({product.reviews.length}{" "}
              {product.reviews.length === 1 ? "review" : "reviews"})
            </span>
          </div>
        </div>

        <h1 className="font-serif text-3xl font-bold mb-4 break-words sm:text-4xl">{product.name}</h1>

        <div className="flex flex-wrap items-center gap-3 mb-6">
          <span className="text-3xl font-bold text-primary sm:text-4xl">
            {formatNpr(Number(selectedVariant?.price ?? product.price))}
          </span>
          <Badge variant={isOutOfStock ? "destructive" : "default"} className="px-3 py-1">
            {isOutOfStock ? "Out of Stock" : "In Stock"}
          </Badge>
        </div>

        {product.description && (
          <p className="text-muted-foreground leading-relaxed">
            {product.description}
          </p>
        )}
      </div>

      {variants.length > 0 && (
        <div>
          <Separator />
          <div className="space-y-4 mt-6">
            <h2 className="text-lg font-semibold tracking-tight">
              Available Variants ({variants.length})
            </h2>

            <label htmlFor="product-variant" className="block text-sm font-medium">Choose a size or option</label>
            <select id="product-variant" value={selectedVariantId ?? ""} onChange={(event) => onVariantChange(event.target.value)} className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm" disabled={!variantsLoaded}>
              {variants.map((variant) => {
                const label =
                  [variant.color, variant.size || variant.name]
                    .filter(Boolean)
                    .join(" / ") || variant.name;
                return (
                  <option
                    key={variant.id}
                    value={variant.id}
                    disabled={variant.stockQuantity <= 0}
                  >
                    {label}{" "}
                    {variant.stockQuantity <= 0
                      ? "(Out of Stock)"
                      : `(${variant.stockQuantity} available)`}
                  </option>
                );
              })}
            </select>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="product-quantity" className="mb-2 block text-sm font-medium">Quantity</label>
          <div className="flex h-11 items-center rounded-md border bg-background">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Decrease quantity"
              onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
              disabled={!variantsLoaded || isOutOfStock || quantity <= 1}
            >
              <Minus className="h-4 w-4" />
            </Button>
            <span
              id="product-quantity"
              className="min-w-8 text-center"
              aria-live="polite"
            >
              {quantity}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Increase quantity"
              onClick={() => onQuantityChange(Math.min(availableStock, quantity + 1))}
              disabled={!variantsLoaded || isOutOfStock || quantity >= availableStock}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <Button
          size="lg"
          onClick={onAddToCartClick}
          disabled={isAddingToCart || !variantsLoaded || isOutOfStock}
          className="min-h-11 flex-1 text-white cursor-pointer bg-[#8F6948] hover:bg-[#76563b] duration-100 gap-2"
        >
          {isAddingToCart ? (
            <>
              <Spinner className="h-5 w-5" />
              Adding...
            </>
          ) : (
            <>
              <ShoppingCart className="h-5 w-5" />
              {isOutOfStock ? "Out of Stock" : "Add to Cart"}
            </>
          )}
        </Button>
      </div>

      <Separator />

      <div className="space-y-4">
        <div className="flex flex-wrap gap-3">
          {!isAdmin && (
            <>
              <Button
                size="lg"
                variant="outline"
                className="cursor-pointer bg-transparent"
                onClick={handleWishlistToggle}
                disabled={wishlistLoading}
              >
                {wishlistLoading ? (
                  <Spinner className="h-5 w-5" />
                ) : (
                  <Heart
                    className={`h-5 w-5 ${
                      isWishlisted ? "fill-red-500 text-red-500" : ""
                    }`}
                  />
                )}
              </Button>
            </>
          )}

          <Button
            className="cursor-pointer bg-transparent"
            size="lg"
            onClick={handleShare}
            variant="outline"
          >
            <Share2 className="h-5 w-5" />
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-4 text-center sm:grid-cols-3">
            <div className="space-y-2">
              <Truck className="h-6 w-6 mx-auto text-primary" />
              <p className="text-xs font-medium">Free Shipping</p>
              <p className="text-xs text-muted-foreground">
                On orders over {formatNpr(3500)}
              </p>
            </div>
            <div className="space-y-2">
              <RotateCcw className="h-6 w-6 mx-auto text-primary" />
              <p className="text-xs font-medium">Easy Returns</p>
              <p className="text-xs text-muted-foreground">
                30-day return policy
              </p>
            </div>
            <div className="space-y-2">
              <Shield className="h-6 w-6 mx-auto text-primary" />
              <p className="text-xs font-medium">Secure Payment</p>
              <p className="text-xs text-muted-foreground">
                100% secure checkout
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
