export type ProductData = {
  id?: string;
  name: string;
  description?: string | null;
  shortDescription?: string | null;
  sku: string;
  price: number;
  costPrice?: number | null;
  stockQuantity: number;
  lowStockThreshold: number;
  isActive: boolean;
  isFeatured: boolean;
  metaTitle?: string | null;
  metaDescription?: string | null;
  categoryId?: string;
};

export type ProductImage = {
  id?: string;
  productId?: string;
  variantId?: string;
  file?: File | null;
  url?: string;
  altText?: string | null;
  displayOrder: number;
  isPrimary: boolean;
  uploadcareUuid?: string | null;
};

export type ProductVariant = {
  id?: string;
  productId: string;
  sku: string;
  name: string;
  price?: number;
  costPrice?: number | null;
  color?: string;
  size?: string;
};
