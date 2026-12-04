"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import toast from "react-hot-toast";
import { formatNpr } from "@/lib/utils";

interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  price?: number;
  color?: string;
  size?: string;
  stockQuantity: number;
  inStock: boolean;
}

interface VariantModalProps {
  isOpen: boolean;
  onClose: () => void;
  productName: string;
  variants: ProductVariant[];
  basePrice: number;
  onAddToCart: (variantId: string | null, quantity: number) => Promise<void>;
}

export function VariantModal({
  isOpen,
  onClose,
  productName,
  variants,
  basePrice,
  onAddToCart,
}: VariantModalProps) {
  const [selectedVariant, setSelectedVariant] = useState<string>(
    variants[0]?.id || ""
  );
  const [quantity, setQuantity] = useState(1);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedVariant(variants[0]?.id || "");
    }
  }, [isOpen, variants]);

  const selectedVariantData = variants.find((v) => v.id === selectedVariant);
  const displayPrice = selectedVariantData?.price || basePrice;
  const availableStock = selectedVariantData?.stockQuantity ?? 0;

  const handleAddToCart = async () => {
    if (!selectedVariantData || !selectedVariantData.inStock) {
      toast.error("Please select an available variant");
      return;
    }

    if (quantity < 1) {
      toast.error("Quantity must be at least 1");
      return;
    }
    if (quantity > availableStock) {
      toast.error(`Only ${availableStock} available for this option.`);
      return;
    }

    try {
      setIsLoading(true);
      await onAddToCart(selectedVariantData.id, quantity);
      setQuantity(1);
      setSelectedVariant(variants[0]?.id || "");
      onClose();
    } catch (error) {
      console.error(error);
      toast.error("Failed to add to cart");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Select Product Variant</DialogTitle>
          <DialogDescription>{productName}</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Variants Selection */}
          <div className="space-y-4">
            <Label className="text-base font-semibold">Available Options</Label>
            <RadioGroup
              value={selectedVariant}
              onValueChange={setSelectedVariant}
            >
              <div className="space-y-3">
                {variants.map((variant) => (
                  <div
                    key={variant.id}
                    className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-accent/50 cursor-pointer transition-colors"
                    onClick={() => setSelectedVariant(variant.id)}
                  >
                    <RadioGroupItem value={variant.id} id={variant.id} />
                    <Label
                      htmlFor={variant.id}
                      className="flex-1 cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">{variant.name}</p>
                          <div className="flex gap-4 text-sm text-muted-foreground">
                            {variant.color && (
                              <span>Color: {variant.color}</span>
                            )}
                            {variant.size && <span>Size: {variant.size}</span>}
                          </div>
                        </div>
                        {variant.price && variant.price !== basePrice && (
                          <span className="font-semibold">
                            {formatNpr(Number(variant.price))}
                          </span>
                        )}
                      </div>
                    </Label>
                  </div>
                ))}
              </div>
            </RadioGroup>
          </div>

          {/* Quantity Selection */}
          <div className="space-y-2">
            <Label htmlFor="quantity" className="font-semibold">
              Quantity
            </Label>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity === 1 || isLoading}
              >
                −
              </Button>
              <Input
                id="quantity"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) =>
                  setQuantity(Math.max(1, Number.parseInt(e.target.value) || 1))
                }
                className="w-16 text-center"
                disabled={isLoading}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuantity(quantity + 1)}
                disabled={isLoading}
              >
                +
              </Button>
            </div>
          </div>

          {/* Price Summary */}
          <div className="border-t pt-4 space-y-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Unit Price:</span>
              <span className="font-medium">
                {formatNpr(Number(displayPrice))}
              </span>
            </div>
            <div className="flex justify-between text-lg font-bold">
              <span>Total:</span>
              <span className="text-primary">
                {formatNpr(displayPrice * quantity)}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="cursor-pointer"
              onClick={onClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddToCart}
              disabled={isLoading}
              className="flex-1 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Spinner className="w-4 h-4 mr-2" />
                  Adding...
                </>
              ) : (
                "Add to Cart"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
