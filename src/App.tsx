import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { StoreProvider, useStore } from './context/StoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { IntroSplashOverlay } from './components/IntroSplashOverlay';
import { RouteSkeleton } from './components/RouteSkeleton';
import { HomePage } from './pages/HomePage';
import type { AppRoute, Product } from './types/store';

// Code-split secondary routes and AdminDashboardPage so customers never download admin code on initial load
const CatalogPage = React.lazy(() =>
  import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage }))
);
const ProductDetailPage = React.lazy(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const LoginPage = React.lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const AdminDashboardPage = React.lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);

function parseInitialRoute(): AppRoute {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (path.startsWith('/admin') || hash.startsWith('admin')) return 'admin';
  if (path.startsWith('/login') || hash.startsWith('login')) return 'login';
  if (path.startsWith('/catalog') || hash.startsWith('catalog')) return 'catalog';
  return 'home';
}

const AppShell: React.FC = () => {
  const {
    products,
    cart,
    setCartOpen,
    user,
    isAdmin,
    logout,
    introSettings,
    localIntroVideoUrl,
    previewIntroNonce,
    toast,
    dismissToast,
  } = useStore();

  const [route, setRoute] = useState<AppRoute>(parseInitialRoute);
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  const navigate = useCallback((nextRoute: AppRoute, categoryId?: string) => {
    if (categoryId) {
      setSelectedCategoryId(categoryId);
    }
    setRoute(nextRoute);
    const nextHash = nextRoute === 'home' ? '' : `#/${nextRoute}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash || window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenProduct = useCallback((product: Product) => {
    setActiveProduct(product);
    setRoute('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseInitialRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Keep activeProduct synced if updated live
  useEffect(() => {
    if (activeProduct) {
      const fresh = products.find((p) => p.id === activeProduct.id);
      if (fresh) setActiveProduct(fresh);
    }
  }, [products, activeProduct]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const skipIntroForRoute = route === 'admin' || route === 'login';

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-950">
      {/* Non-blocking 3-second intro video splash rendered above pre-loaded catalog */}
      <IntroSplashOverlay
        settings={introSettings}
        localVideoUrl={localIntroVideoUrl}
        skipForRoute={skipIntroForRoute}
        previewNonce={previewIntroNonce}
      />

      <Header
        route={route}
        cartCount={cartCount}
        isAdmin={isAdmin}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {route === 'home' && (
          <HomePage onNavigate={navigate} onOpenProduct={handleOpenProduct} />
        )}

        {route === 'catalog' && (
          <Suspense fallback={<RouteSkeleton label="Loading catalog" />}>
            <CatalogPage
              initialCategoryId={selectedCategoryId}
              onOpenProduct={handleOpenProduct}
            />
          </Suspense>
        )}

        {route === 'product' && activeProduct && (
          <Suspense fallback={<RouteSkeleton label="Loading product" />}>
            <ProductDetailPage
              product={activeProduct}
              onBack={() => navigate('catalog', activeProduct.categoryId)}
            />
          </Suspense>
        )}

        {route === 'login' && (
          <Suspense fallback={<RouteSkeleton label="Loading account" />}>
            <LoginPage onNavigate={navigate} />
          </Suspense>
        )}

        {route === 'admin' && (
          <Suspense fallback={<RouteSkeleton label="Loading console" />}>
            <AdminDashboardPage onNavigate={navigate} />
          </Suspense>
        )}
      </main>

      <Footer user={user} isAdmin={isAdmin} onNavigate={navigate} onLogout={logout} />
      <CartDrawer />

      {/* Subtle feedback toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 text-sm font-medium shadow-lg flex items-center gap-3 border max-w-[92vw] ${
            toast.tone === 'error'
              ? 'bg-red-700 text-white border-red-800'
              : toast.tone === 'success'
                ? 'bg-[#0A0A0A] text-white border-[#FF6B00]'
                : 'bg-[#0A0A0A] text-white border-neutral-800'
          }`}
        >
          <span className="truncate">{toast.text}</span>
          <button
            type="button"
            onClick={dismissToast}
            className="text-neutral-300 hover:text-white shrink-0 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
