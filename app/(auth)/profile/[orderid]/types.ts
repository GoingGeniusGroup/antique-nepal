import type {
  Address,
  Order,
  OrderItem,
  ProductImage,
  ProductVariant,
} from "@prisma/client";

type SerializableAddress = Omit<Address, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
};

type SerializableProductImage = Omit<ProductImage, "createdAt"> & {
  createdAt: string;
};

type SerializableOrderItem = Omit<
  OrderItem,
  "price" | "costPrice" | "total" | "createdAt"
> & {
  price: number;
  total: number;
  createdAt: string;
  product: { images: SerializableProductImage[] };
  productVariant: Pick<ProductVariant, "color" | "size"> | null;
};

export type SerializableOrder = Omit<
  Order,
  | "subtotal"
  | "shippingCost"
  | "shippingFee"
  | "discountAmount"
  | "tax"
  | "total"
  | "createdAt"
  | "updatedAt"
  | "stockDeductedAt"
  | "stockRestoredAt"
  | "receiptEmailSentAt"
  | "receiptEmailSendingAt"
> & {
  subtotal: number;
  shippingCost: number;
  shippingFee: number;
  discountAmount: number;
  tax: number;
  total: number;
  createdAt: string;
  updatedAt: string;
  stockDeductedAt: string | null;
  stockRestoredAt: string | null;
  receiptEmailSentAt: string | null;
  receiptEmailSendingAt: string | null;
  items: SerializableOrderItem[];
  shippingAddress: SerializableAddress;
  billingAddress: SerializableAddress;
};
