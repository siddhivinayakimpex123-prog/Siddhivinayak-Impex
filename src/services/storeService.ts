import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  SEED_BANNERS,
  SEED_BRANDS,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_SUBCATEGORIES,
} from '../data/seedCatalog';
import type {
  AuthUser,
  Banner,
  Brand,
  Category,
  IntroSplashSettings,
  OrderRecord,
  Product,
  Subcategory,
} from '../types/store';
import { isAdminUser, isAuthorizedAdminEmail } from '../utils/authGuard';
import { sanitizeBarcodeText } from '../utils/code128Barcode';

export function sortProductsNewestFirst(items: Product[]): Product[] {
  return [...items].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

export function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out as T;
}

export function subscribeCatalogCollections(handlers: {
  onProducts: (items: Product[]) => void;
  onBrands: (items: Brand[]) => void;
  onCategories: (items: Category[]) => void;
  onSubcategories: (items: Subcategory[]) => void;
  onBanners: (items: Banner[]) => void;
  onIntroSplash: (settings: IntroSplashSettings | null) => void;
  onError?: (info: string) => void;
}): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  const handleErr = (err: unknown, path: string) => {
    const info = handleFirestoreError(err, OperationType.LIST, path, false);
    handlers.onError?.(info.error);
  };

  unsubs.push(
    onSnapshot(
      query(collection(db, 'products'), limit(300)),
      (snap) => {
        const items = snap.docs.map((d) => ({ ...(d.data() as Product), id: d.id }));
        handlers.onProducts(sortProductsNewestFirst(items));
      },
      (err) => handleErr(err, 'products')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'brands'), limit(100)),
      (snap) => {
        const items = snap.docs.map((d) => ({ ...(d.data() as Brand), id: d.id }));
        handlers.onBrands(items.sort((a, b) => a.name.localeCompare(b.name)));
      },
      (err) => handleErr(err, 'brands')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'categories'), limit(100)),
      (snap) => {
        const items = snap.docs.map((d) => ({ ...(d.data() as Category), id: d.id }));
        handlers.onCategories(items.sort((a, b) => a.createdAt - b.createdAt));
      },
      (err) => handleErr(err, 'categories')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'subcategories'), limit(200)),
      (snap) => {
        const items = snap.docs.map((d) => ({ ...(d.data() as Subcategory), id: d.id }));
        handlers.onSubcategories(items.sort((a, b) => a.createdAt - b.createdAt));
      },
      (err) => handleErr(err, 'subcategories')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'banners'), limit(25)),
      (snap) => {
        const items = snap.docs.map((d) => ({ ...(d.data() as Banner), id: d.id }));
        handlers.onBanners(items.sort((a, b) => b.createdAt - a.createdAt));
      },
      (err) => handleErr(err, 'banners')
    )
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'storeSettings', 'introSplash'),
      (snap) => {
        if (snap.exists()) {
          handlers.onIntroSplash(snap.data() as IntroSplashSettings);
        } else {
          handlers.onIntroSplash(null);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'storeSettings/introSplash', false);
      }
    )
  );

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

export async function saveProduct(product: Product, currentUser: AuthUser | null): Promise<Product> {
  if (!isAdminUser(currentUser)) {
    throw new Error('Unauthorized: Verified admin access is required to save products.');
  }

  const now = Date.now();
  const id = sanitizeId(product.id || `prod-${now}`);
  const safeSku = sanitizeBarcodeText(product.sku).replace(/[^A-Z0-9\-_]/g, '').slice(0, 64) || `SVI-${now.toString(36).toUpperCase()}`;

  const rawImages = Array.isArray(product.images)
    ? product.images.filter((s) => typeof s === 'string' && s.length > 0 && s.length <= 120000).slice(0, 4)
    : [];
  const primaryImage =
    product.imageUrl && product.imageUrl.length <= 120000 ? product.imageUrl : rawImages[0] || '';

  const payload = stripUndefined({
    id,
    sku: safeSku,
    name: product.name.trim().slice(0, 140),
    brandId: sanitizeId(product.brandId || 'brand-svi'),
    brandName: (product.brandName || 'SVI Pro').trim().slice(0, 80),
    categoryId: sanitizeId(product.categoryId || 'cat-doors'),
    categoryName: (product.categoryName || 'Door Hardware').trim().slice(0, 80),
    subcategoryId: product.subcategoryId ? product.subcategoryId.slice(0, 128) : undefined,
    subcategoryName: product.subcategoryName ? product.subcategoryName.slice(0, 80) : undefined,
    description: (product.description ?? '').trim().slice(0, 1200),
    mrp: Math.max(0, Math.min(10000000, Number(product.mrp) || 0)),
    price: Math.max(0, Math.min(10000000, Number(product.price) || 0)),
    wholesaleRate:
      product.wholesaleRate !== undefined
        ? Math.max(0, Math.min(10000000, Number(product.wholesaleRate) || 0))
        : undefined,
    gstRate: Math.max(0, Math.min(28, Number(product.gstRate) || 18)),
    hsnCode: (product.hsnCode ?? '').trim().slice(0, 20),
    unit: (product.unit ?? 'Unit').trim().slice(0, 32),
    inStock: Boolean(product.inStock),
    stockQty: Math.max(0, Math.min(1000000, Number(product.stockQty) || 0)),
    imageUrl: primaryImage,
    images: rawImages.length > 0 ? rawImages : primaryImage ? [primaryImage] : [],
    variants: Array.isArray(product.variants) ? product.variants.slice(0, 20) : [],
    createdAt: product.createdAt && product.createdAt > 0 ? product.createdAt : now,
    updatedAt: now,
  }) as Product;

  try {
    await setDoc(doc(db, 'products', id), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
    throw err;
  }
}

export async function deleteProduct(productId: string, currentUser: AuthUser | null): Promise<void> {
  if (!isAdminUser(currentUser)) {
    throw new Error('Unauthorized: Verified admin access is required to delete products.');
  }
  const safeId = sanitizeId(productId);
  try {
    await deleteDoc(doc(db, 'products', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${safeId}`);
  }
}

export async function saveIntroSplashSettings(
  settings: IntroSplashSettings,
  currentUser: AuthUser | null
): Promise<IntroSplashSettings> {
  if (!isAdminUser(currentUser)) {
    throw new Error('Unauthorized: Verified admin access is required to update intro splash settings.');
  }

  const payload = {
    enabled: Boolean(settings.enabled),
    videoUrl: (settings.videoUrl || '').trim().slice(0, 1000),
    mobileFit: settings.mobileFit === 'cover' ? 'cover' : 'contain',
    useDefaultLogo: Boolean(settings.useDefaultLogo),
    updatedAt: Date.now(),
  } satisfies IntroSplashSettings;

  try {
    await setDoc(doc(db, 'storeSettings', 'introSplash'), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'storeSettings/introSplash');
    throw err;
  }
}

export async function saveBrand(brand: Brand, currentUser: AuthUser | null): Promise<Brand> {
  if (!isAdminUser(currentUser)) {
    throw new Error('Unauthorized: Verified admin access is required.');
  }
  const id = sanitizeId(brand.id || `brand-${Date.now()}`);
  const payload = stripUndefined({
    id,
    name: brand.name.trim().slice(0, 80),
    code: brand.code.trim().toUpperCase().slice(0, 16),
    description: brand.description?.trim().slice(0, 300),
    createdAt: brand.createdAt || Date.now(),
  }) as Brand;
  try {
    await setDoc(doc(db, 'brands', id), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `brands/${id}`);
    throw err;
  }
}

export async function saveCategory(category: Category, currentUser: AuthUser | null): Promise<Category> {
  if (!isAdminUser(currentUser)) {
    throw new Error('Unauthorized: Verified admin access is required.');
  }
  const id = sanitizeId(category.id || `cat-${Date.now()}`);
  const payload = stripUndefined({
    id,
    name: category.name.trim().slice(0, 80),
    slug: (category.slug || category.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).slice(0, 80),
    imageUrl: category.imageUrl && category.imageUrl.length <= 120000 ? category.imageUrl : '',
    createdAt: category.createdAt || Date.now(),
  }) as Category;
  try {
    await setDoc(doc(db, 'categories', id), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
    throw err;
  }
}

export async function seedCatalogIfAdmin(currentUser: AuthUser | null): Promise<number> {
  if (!isAdminUser(currentUser)) {
    throw new Error('Unauthorized: Only verified admin can sync catalog seed data.');
  }

  try {
    const batch = writeBatch(db);
    for (const brand of SEED_BRANDS) {
      batch.set(doc(db, 'brands', brand.id), stripUndefined({ ...brand }));
    }
    for (const cat of SEED_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), stripUndefined({ ...cat }));
    }
    for (const sub of SEED_SUBCATEGORIES) {
      batch.set(doc(db, 'subcategories', sub.id), stripUndefined({ ...sub }));
    }
    for (const banner of SEED_BANNERS) {
      batch.set(doc(db, 'banners', banner.id), stripUndefined({ ...banner }));
    }
    for (const prod of SEED_PRODUCTS) {
      batch.set(doc(db, 'products', prod.id), stripUndefined({ ...prod }));
    }
    await batch.commit();
    return SEED_PRODUCTS.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'products/seed-batch');
    return 0;
  }
}

export async function ensureUserProfile(firebaseUser: {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  photoURL: string | null;
}): Promise<AuthUser> {
  const email = (firebaseUser.email || '').trim().toLowerCase();
  const isVerifiedAdmin = firebaseUser.emailVerified && isAuthorizedAdminEmail(email);
  const now = Date.now();

  if (!isVerifiedAdmin && firebaseUser.emailVerified) {
    const userRef = doc(db, 'users', firebaseUser.uid);
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          uid: firebaseUser.uid,
          email,
          displayName: (firebaseUser.displayName || 'Customer').slice(0, 100),
          role: 'customer',
          createdAt: now,
          updatedAt: now,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`, false);
    }
  }

  return {
    uid: firebaseUser.uid,
    email,
    displayName: firebaseUser.displayName || (isVerifiedAdmin ? 'Store Admin' : 'Customer'),
    role: isVerifiedAdmin ? 'admin' : 'customer',
    emailVerified: firebaseUser.emailVerified,
    photoURL: firebaseUser.photoURL || undefined,
  };
}

export async function createOrder(
  order: Omit<OrderRecord, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
  currentUser: AuthUser
): Promise<OrderRecord> {
  const now = Date.now();
  const id = `ORD-${now.toString(36).toUpperCase()}`;
  const payload = stripUndefined({
    id,
    userId: currentUser.uid,
    customerName: order.customerName.trim().slice(0, 100),
    customerPhone: order.customerPhone.trim().slice(0, 20),
    deliveryAddress: order.deliveryAddress.trim().slice(0, 400),
    gstin: order.gstin?.trim().slice(0, 20) || undefined,
    paymentMethod: order.paymentMethod,
    subtotal: Number(order.subtotal.toFixed(2)),
    gstTotal: Number(order.gstTotal.toFixed(2)),
    grandTotal: Number(order.grandTotal.toFixed(2)),
    itemCount: Math.max(1, Math.min(500, Math.round(order.itemCount))),
    status: 'pending' as const,
    createdAt: now,
    updatedAt: now,
  }) as OrderRecord;

  try {
    await setDoc(doc(db, 'orders', id), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${id}`);
    throw err;
  }
}

export async function fetchOrdersForUser(currentUser: AuthUser): Promise<OrderRecord[]> {
  const uid = currentUser.uid;
  try {
    const q = isAdminUser(currentUser)
      ? query(collection(db, 'orders'), limit(100))
      : query(collection(db, 'orders'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as OrderRecord), id: d.id }))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders', false);
    return [];
  }
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderRecord['status'],
  currentUser: AuthUser | null
): Promise<void> {
  if (!isAdminUser(currentUser)) {
    throw new Error('Unauthorized: Verified admin access required to update order status.');
  }
  const safeId = sanitizeId(orderId);
  try {
    await updateDoc(doc(db, 'orders', safeId), {
      status,
      updatedAt: Date.now(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${safeId}`);
  }
}
