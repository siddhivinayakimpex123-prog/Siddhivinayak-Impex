export type UserRole = 'admin' | 'customer';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  emailVerified: boolean;
  photoURL?: string;
}

export interface ProductVariant {
  id: string;
  label: string; // e.g., "4 inch / Matte Black"
  skuSuffix: string;
  mrp: number;
  price: number;
  wholesaleRate?: number;
  inStock: boolean;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  brandId: string;
  brandName: string;
  categoryId: string;
  categoryName: string;
  subcategoryId?: string;
  subcategoryName?: string;
  description?: string;
  mrp: number;
  price: number;
  wholesaleRate?: number;
  gstRate: number; // e.g., 18, 12, 5, 28
  hsnCode?: string;
  unit?: string; // e.g., "Box", "Set", "Sheet", "Coil"
  inStock: boolean;
  stockQty?: number;
  imageUrl?: string;
  images?: string[];
  variants?: ProductVariant[];
  createdAt: number;
  updatedAt: number;
}

export interface Brand {
  id: string;
  name: string;
  code: string;
  description?: string;
  createdAt: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string;
  createdAt: number;
}

export interface Subcategory {
  id: string;
  categoryId: string;
  name: string;
  createdAt: number;
}

export interface Banner {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl: string;
  ctaLabel?: string;
  targetCategoryId?: string;
  active: boolean;
  createdAt: number;
}

export interface IntroSplashSettings {
  enabled: boolean;
  videoUrl: string;
  mobileFit: 'contain' | 'cover';
  useDefaultLogo: boolean;
  hasLocalUpload?: boolean;
  localVideoName?: string;
  updatedAt: number;
}

export interface CartItem {
  productId: string;
  variantId?: string;
  sku: string;
  name: string;
  brandName: string;
  variantLabel?: string;
  price: number;
  mrp: number;
  gstRate: number;
  unit?: string;
  imageUrl?: string;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  gstin?: string;
  paymentMethod: 'COD' | 'UPI_ON_DELIVERY';
  subtotal: number;
  gstTotal: number;
  grandTotal: number;
  itemCount: number;
  status: 'pending' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';
  createdAt: number;
  updatedAt: number;
}

export interface CatalogSnapshot {
  products: Product[];
  brands: Brand[];
  categories: Category[];
  subcategories: Subcategory[];
  banners: Banner[];
  updatedAt: number;
}

export type AppRoute = 'home' | 'catalog' | 'product' | 'login' | 'admin';
