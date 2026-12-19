import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  DEFAULT_INTRO_SETTINGS,
  SEED_BANNERS,
  SEED_BRANDS,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_SUBCATEGORIES,
} from '../data/seedCatalog';
import {
  deleteProduct as fsDeleteProduct,
  ensureUserProfile,
  saveBrand as fsSaveBrand,
  saveCategory as fsSaveCategory,
  saveIntroSplashSettings as fsSaveIntroSplashSettings,
  saveProduct as fsSaveProduct,
  seedCatalogIfAdmin,
  sortProductsNewestFirst,
  subscribeCatalogCollections,
} from '../services/storeService';
import type {
  AuthUser,
  Banner,
  Brand,
  CartItem,
  CatalogSnapshot,
  Category,
  IntroSplashSettings,
  Product,
  Subcategory,
} from '../types/store';
import { isAdminUser, isAuthorizedAdminEmail } from '../utils/authGuard';
import {
  clearLocalIntroVideoBlob,
  hasSeededCatalogLocally,
  markCatalogSeededLocally,
  readCatalogFromIndexedDb,
  readInstantCatalogCache,
  readIntroSplashCache,
  readLocalIntroVideoBlob,
  saveLocalIntroVideoBlob,
  writeCatalogCache,
  writeIntroSplashCache,
} from '../utils/catalogCache';

const CART_STORAGE_KEY = 'svi_cart_items_v1';

function loadInitialSnapshot(): CatalogSnapshot {
  const cached = readInstantCatalogCache();
  if (cached && cached.products.length > 0) {
    return {
      ...cached,
      products: sortProductsNewestFirst(cached.products),
    };
  }
  return {
    products: sortProductsNewestFirst(SEED_PRODUCTS),
    brands: SEED_BRANDS,
    categories: SEED_CATEGORIES,
    subcategories: SEED_SUBCATEGORIES,
    banners: SEED_BANNERS,
    updatedAt: Date.now(),
  };
}

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}

interface StoreContextValue {
  products: Product[];
  brands: Brand[];
  categories: Category[];
  subcategories: Subcategory[];
  banners: Banner[];
  introSettings: IntroSplashSettings;
  localIntroVideoUrl: string | null;
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  user: AuthUser | null;
  authReady: boolean;
  isAdmin: boolean;
  lastSyncSource: 'cache' | 'live';
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;
  addToCart: (item: CartItem) => void;
  updateCartQty: (productId: string, variantId: string | undefined, qty: number) => void;
  removeFromCart: (productId: string, variantId: string | undefined) => void;
  clearCart: () => void;
  loginWithGoogle: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
  saveProduct: (product: Product) => Promise<Product>;
  deleteProduct: (productId: string) => Promise<void>;
  saveBrand: (brand: Brand) => Promise<Brand>;
  saveCategory: (category: Category) => Promise<Category>;
  syncSeedCatalog: () => Promise<number>;
  updateIntroSettings: (settings: IntroSplashSettings) => Promise<IntroSplashSettings>;
  uploadLocalIntroVideo: (file: File) => Promise<string>;
  resetIntroSettings: () => Promise<void>;
  previewIntroNonce: number;
  triggerIntroPreview: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialRef = useRef<CatalogSnapshot | null>(null);
  if (!initialRef.current) {
    initialRef.current = loadInitialSnapshot();
  }

  const [products, setProducts] = useState<Product[]>(initialRef.current.products);
  const [brands, setBrands] = useState<Brand[]>(initialRef.current.brands);
  const [categories, setCategories] = useState<Category[]>(initialRef.current.categories);
  const [subcategories, setSubcategories] = useState<Subcategory[]>(initialRef.current.subcategories);
  const [banners, setBanners] = useState<Banner[]>(initialRef.current.banners);
  const [lastSyncSource, setLastSyncSource] = useState<'cache' | 'live'>('cache');

  const [introSettings, setIntroSettings] = useState<IntroSplashSettings>(() => {
    return readIntroSplashCache() || DEFAULT_INTRO_SETTINGS;
  });
  const [localIntroVideoUrl, setLocalIntroVideoUrl] = useState<string | null>(null);
  const localVideoUrlRef = useRef<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [cartOpen, setCartOpen] = useState(false);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [previewIntroNonce, setPreviewIntroNonce] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'neutral') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = Date.now();
    setToast({ id, text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const persistSnapshot = useCallback(
    (next: Partial<Omit<CatalogSnapshot, 'updatedAt'>>) => {
      const snapshot: CatalogSnapshot = {
        products: sortProductsNewestFirst(next.products ?? products),
        brands: next.brands ?? brands,
        categories: next.categories ?? categories,
        subcategories: next.subcategories ?? subcategories,
        banners: next.banners ?? banners,
        updatedAt: Date.now(),
      };
      writeCatalogCache(snapshot);
    },
    [products, brands, categories, subcategories, banners]
  );

  // Save cart locally on change
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore quota errors
    }
  }, [cart]);

  // Background IndexedDB hydration for catalog & uploaded local intro video
  useEffect(() => {
    let active = true;
    void (async () => {
      const idbSnap = await readCatalogFromIndexedDb();
      if (active && idbSnap && idbSnap.products.length > 0 && lastSyncSource === 'cache') {
        setProducts(sortProductsNewestFirst(idbSnap.products));
        if (idbSnap.brands.length) setBrands(idbSnap.brands);
        if (idbSnap.categories.length) setCategories(idbSnap.categories);
        if (idbSnap.subcategories.length) setSubcategories(idbSnap.subcategories);
        if (idbSnap.banners.length) setBanners(idbSnap.banners);
      }

      const videoBlob = await readLocalIntroVideoBlob();
      if (active && videoBlob) {
        const objUrl = URL.createObjectURL(videoBlob);
        if (localVideoUrlRef.current) {
          URL.revokeObjectURL(localVideoUrlRef.current);
        }
        localVideoUrlRef.current = objUrl;
        setLocalIntroVideoUrl(objUrl);
      }
    })();

    return () => {
      active = false;
    };
  }, [lastSyncSource]);

  useEffect(() => {
    return () => {
      if (localVideoUrlRef.current) {
        URL.revokeObjectURL(localVideoUrlRef.current);
      }
    };
  }, []);

  // Attach live Firestore onSnapshot listeners immediately on mount (zero waterfall)
  const latestDataRef = useRef<CatalogSnapshot>(initialRef.current);
  useEffect(() => {
    latestDataRef.current = {
      products,
      brands,
      categories,
      subcategories,
      banners,
      updatedAt: Date.now(),
    };
  }, [products, brands, categories, subcategories, banners]);

  const firestoreProductCountRef = useRef<number | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeCatalogCollections({
      onProducts: (items) => {
        firestoreProductCountRef.current = items.length;
        if (items.length > 0) {
          setProducts(items);
          setLastSyncSource('live');
          const next = { ...latestDataRef.current, products: items, updatedAt: Date.now() };
          latestDataRef.current = next;
          writeCatalogCache(next);
        }
      },
      onBrands: (items) => {
        if (items.length > 0) {
          setBrands(items);
          const next = { ...latestDataRef.current, brands: items, updatedAt: Date.now() };
          latestDataRef.current = next;
          writeCatalogCache(next);
        }
      },
      onCategories: (items) => {
        if (items.length > 0) {
          setCategories(items);
          const next = { ...latestDataRef.current, categories: items, updatedAt: Date.now() };
          latestDataRef.current = next;
          writeCatalogCache(next);
        }
      },
      onSubcategories: (items) => {
        if (items.length > 0) {
          setSubcategories(items);
          const next = { ...latestDataRef.current, subcategories: items, updatedAt: Date.now() };
          latestDataRef.current = next;
          writeCatalogCache(next);
        }
      },
      onBanners: (items) => {
        if (items.length > 0) {
          setBanners(items);
          const next = { ...latestDataRef.current, banners: items, updatedAt: Date.now() };
          latestDataRef.current = next;
          writeCatalogCache(next);
        }
      },
      onIntroSplash: (remoteSettings) => {
        if (remoteSettings) {
          setIntroSettings((prev) => {
            const merged: IntroSplashSettings = {
              ...remoteSettings,
              hasLocalUpload: prev.hasLocalUpload,
              localVideoName: prev.localVideoName,
            };
            writeIntroSplashCache(merged);
            return merged;
          });
        }
      },
    });
    return unsubscribe;
  }, []);

  // Auth listener with hardened session restore (role === 'admin' AND verified email match)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      const verifiedEmail = fbUser.emailVerified ? (fbUser.email || '').trim().toLowerCase() : '';
      const role = verifiedEmail && isAuthorizedAdminEmail(verifiedEmail) ? 'admin' : 'customer';

      // Set verified auth state immediately for responsive UI
      const restoredUser: AuthUser = {
        uid: fbUser.uid,
        email: (fbUser.email || '').trim().toLowerCase(),
        displayName: fbUser.displayName || (role === 'admin' ? 'Store Admin' : 'Customer'),
        role,
        emailVerified: fbUser.emailVerified,
        photoURL: fbUser.photoURL || undefined,
      };
      setUser(restoredUser);
      setAuthReady(true);

      // Sync profile & run one-time background catalog seed if empty and verified admin
      void ensureUserProfile(fbUser).then((confirmed) => {
        setUser(confirmed);
        if (
          isAdminUser(confirmed) &&
          !hasSeededCatalogLocally() &&
          firestoreProductCountRef.current === 0
        ) {
          markCatalogSeededLocally();
          void seedCatalogIfAdmin(confirmed).catch(() => {
            // silent background check
          });
        }
      });
    });

    return unsubscribe;
  }, []);

  const isAdmin = useMemo(() => isAdminUser(user), [user]);

  const loginWithGoogle = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const profile = await ensureUserProfile(cred.user);
      setUser(profile);
      showToast(`Signed in as ${profile.displayName}`, 'success');
      return profile;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Unable to sign in right now. Please try again.', 'error');
      }
      return null;
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    showToast('Signed out successfully', 'neutral');
  }, [showToast]);

  const addToCart = useCallback(
    (incoming: CartItem) => {
      setCart((prev) => {
        const idx = prev.findIndex(
          (item) => item.productId === incoming.productId && item.variantId === incoming.variantId
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: updated[idx].quantity + incoming.quantity,
          };
          return updated;
        }
        return [...prev, incoming];
      });
      showToast(`Added ${incoming.name} to cart`, 'success');
    },
    [showToast]
  );

  const updateCartQty = useCallback(
    (productId: string, variantId: string | undefined, qty: number) => {
      if (qty <= 0) {
        setCart((prev) =>
          prev.filter((item) => !(item.productId === productId && item.variantId === variantId))
        );
        return;
      }
      setCart((prev) =>
        prev.map((item) =>
          item.productId === productId && item.variantId === variantId
            ? { ...item, quantity: qty }
            : item
        )
      );
    },
    []
  );

  const removeFromCart = useCallback((productId: string, variantId: string | undefined) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variantId === variantId))
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const saveProduct = useCallback(
    async (product: Product): Promise<Product> => {
      if (!isAdminUser(user)) {
        throw new Error('Unauthorized: Admin access required.');
      }
      const saved = await fsSaveProduct(product, user);
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        const next = sortProductsNewestFirst(
          exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev]
        );
        persistSnapshot({ products: next });
        return next;
      });
      return saved;
    },
    [user, persistSnapshot]
  );

  const deleteProduct = useCallback(
    async (productId: string): Promise<void> => {
      if (!isAdminUser(user)) {
        throw new Error('Unauthorized: Admin access required.');
      }
      await fsDeleteProduct(productId, user);
      setProducts((prev) => {
        const next = prev.filter((p) => p.id !== productId);
        persistSnapshot({ products: next });
        return next;
      });
    },
    [user, persistSnapshot]
  );

  const saveBrand = useCallback(
    async (brand: Brand): Promise<Brand> => {
      const saved = await fsSaveBrand(brand, user);
      setBrands((prev) => {
        const exists = prev.some((b) => b.id === saved.id);
        const next = exists ? prev.map((b) => (b.id === saved.id ? saved : b)) : [...prev, saved];
        next.sort((a, b) => a.name.localeCompare(b.name));
        persistSnapshot({ brands: next });
        return next;
      });
      return saved;
    },
    [user, persistSnapshot]
  );

  const saveCategory = useCallback(
    async (category: Category): Promise<Category> => {
      const saved = await fsSaveCategory(category, user);
      setCategories((prev) => {
        const exists = prev.some((c) => c.id === saved.id);
        const next = exists
          ? prev.map((c) => (c.id === saved.id ? saved : c))
          : [...prev, saved];
        persistSnapshot({ categories: next });
        return next;
      });
      return saved;
    },
    [user, persistSnapshot]
  );

  const syncSeedCatalog = useCallback(async (): Promise<number> => {
    const count = await seedCatalogIfAdmin(user);
    markCatalogSeededLocally();
    const sorted = sortProductsNewestFirst(SEED_PRODUCTS);
    setProducts(sorted);
    setBrands(SEED_BRANDS);
    setCategories(SEED_CATEGORIES);
    setSubcategories(SEED_SUBCATEGORIES);
    setBanners(SEED_BANNERS);
    writeCatalogCache({
      products: sorted,
      brands: SEED_BRANDS,
      categories: SEED_CATEGORIES,
      subcategories: SEED_SUBCATEGORIES,
      banners: SEED_BANNERS,
      updatedAt: Date.now(),
    });
    return count;
  }, [user]);

  const updateIntroSettings = useCallback(
    async (next: IntroSplashSettings): Promise<IntroSplashSettings> => {
      const saved = await fsSaveIntroSplashSettings(next, user);
      const merged: IntroSplashSettings = {
        ...saved,
        hasLocalUpload: next.hasLocalUpload,
        localVideoName: next.localVideoName,
      };
      setIntroSettings(merged);
      writeIntroSplashCache(merged);
      return merged;
    },
    [user]
  );

  const uploadLocalIntroVideo = useCallback(
    async (file: File): Promise<string> => {
      if (!isAdminUser(user)) {
        throw new Error('Unauthorized: Admin access required.');
      }
      await saveLocalIntroVideoBlob(file);
      const objUrl = URL.createObjectURL(file);
      if (localVideoUrlRef.current) {
        URL.revokeObjectURL(localVideoUrlRef.current);
      }
      localVideoUrlRef.current = objUrl;
      setLocalIntroVideoUrl(objUrl);

      const updated: IntroSplashSettings = {
        ...introSettings,
        enabled: true,
        useDefaultLogo: false,
        hasLocalUpload: true,
        localVideoName: file.name,
        updatedAt: Date.now(),
      };
      setIntroSettings(updated);
      writeIntroSplashCache(updated);
      await fsSaveIntroSplashSettings(updated, user);
      return objUrl;
    },
    [user, introSettings]
  );

  const resetIntroSettings = useCallback(async () => {
    if (!isAdminUser(user)) {
      throw new Error('Unauthorized: Admin access required.');
    }
    await clearLocalIntroVideoBlob();
    if (localVideoUrlRef.current) {
      URL.revokeObjectURL(localVideoUrlRef.current);
      localVideoUrlRef.current = null;
    }
    setLocalIntroVideoUrl(null);
    const reset: IntroSplashSettings = {
      ...DEFAULT_INTRO_SETTINGS,
      hasLocalUpload: false,
      localVideoName: undefined,
      updatedAt: Date.now(),
    };
    setIntroSettings(reset);
    writeIntroSplashCache(reset);
    await fsSaveIntroSplashSettings(reset, user);
  }, [user]);

  const triggerIntroPreview = useCallback(() => {
    setPreviewIntroNonce((n) => n + 1);
  }, []);

  const value = useMemo<StoreContextValue>(
    () => ({
      products,
      brands,
      categories,
      subcategories,
      banners,
      introSettings,
      localIntroVideoUrl,
      cart,
      cartOpen,
      setCartOpen,
      user,
      authReady,
      isAdmin,
      lastSyncSource,
      toast,
      showToast,
      dismissToast,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      loginWithGoogle,
      logout,
      saveProduct,
      deleteProduct,
      saveBrand,
      saveCategory,
      syncSeedCatalog,
      updateIntroSettings,
      uploadLocalIntroVideo,
      resetIntroSettings,
      previewIntroNonce,
      triggerIntroPreview,
    }),
    [
      products,
      brands,
      categories,
      subcategories,
      banners,
      introSettings,
      localIntroVideoUrl,
      cart,
      cartOpen,
      user,
      authReady,
      isAdmin,
      lastSyncSource,
      toast,
      showToast,
      dismissToast,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      loginWithGoogle,
      logout,
      saveProduct,
      deleteProduct,
      saveBrand,
      saveCategory,
      syncSeedCatalog,
      updateIntroSettings,
      uploadLocalIntroVideo,
      resetIntroSettings,
      previewIntroNonce,
      triggerIntroPreview,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
