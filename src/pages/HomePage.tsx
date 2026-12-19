import React, { useCallback, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import type { AppRoute, Product } from '../types/store';

interface HomePageProps {
  onNavigate: (route: AppRoute, categoryId?: string) => void;
  onOpenProduct: (product: Product) => void;
}

const HOME_BATCH_SIZE = 12;

export const HomePage: React.FC<HomePageProps> = ({ onNavigate, onOpenProduct }) => {
  const { products, categories, banners, addToCart } = useStore();
  const [visibleCount, setVisibleCount] = useState(HOME_BATCH_SIZE);
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);

  const activeBanners = useMemo(
    () => banners.filter((b) => b.active !== false),
    [banners]
  );

  const currentBanner = activeBanners[activeBannerIdx % Math.max(activeBanners.length, 1)];

  // All products already sorted Newest First in StoreContext
  const visibleProducts = useMemo(
    () => products.slice(0, visibleCount),
    [products, visibleCount]
  );

  const hasMore = visibleCount < products.length;

  const handleQuickAdd = useCallback(
    (product: Product) => {
      const defaultVariant = product.variants?.[0];
      addToCart({
        productId: product.id,
        variantId: defaultVariant?.id,
        sku: defaultVariant ? `${product.sku}-${defaultVariant.skuSuffix}` : product.sku,
        name: product.name,
        brandName: product.brandName,
        variantLabel: defaultVariant?.label,
        price: defaultVariant?.price ?? product.price,
        mrp: defaultVariant?.mrp ?? product.mrp,
        gstRate: product.gstRate,
        unit: product.unit,
        imageUrl: product.imageUrl || product.images?.[0],
        quantity: 1,
      });
    },
    [addToCart]
  );

  return (
    <div className="bg-white">
      {/* Hero section — split layout with full-height photography */}
      <section className="bg-[#0A0A0A] text-white">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[460px]">
          <div className="lg:col-span-6 px-6 sm:px-10 lg:px-12 py-12 lg:py-16 flex flex-col justify-center">
            <p className="text-xs font-mono tracking-wider text-[#FF6B00] uppercase">
              Sri Siddhi Vinayak Impex
            </p>
            <h1 className="mt-3 font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-balance">
              {currentBanner?.title || 'Site-ready hardware & boards, dispatched fast.'}
            </h1>
            <p className="mt-4 text-base text-neutral-300 leading-relaxed max-w-lg">
              {currentBanner?.subtitle ||
                'Transparent GST pricing, zero minimum order, and wholesale carton rates across architectural hardware, plywood, tools, and electrical essentials.'}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  onNavigate('catalog', currentBanner?.targetCategoryId || 'all')
                }
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#FF6B00] text-white text-sm font-semibold hover:bg-[#E55F00] transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{currentBanner?.ctaLabel || 'Browse Catalog'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('catalog', 'all')}
                className="px-6 py-3 border border-neutral-600 text-white text-sm font-semibold hover:border-white transition-colors whitespace-nowrap cursor-pointer"
              >
                View All {products.length} Items
              </button>
            </div>

            {activeBanners.length > 1 && (
              <div className="mt-8 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setActiveBannerIdx((i) => (i - 1 + activeBanners.length) % activeBanners.length)
                  }
                  className="w-9 h-9 border border-neutral-700 flex items-center justify-center text-neutral-300 hover:text-white hover:border-white transition-colors cursor-pointer"
                  aria-label="Previous banner"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono text-neutral-400 tabular-nums">
                  {activeBannerIdx + 1} / {activeBanners.length}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveBannerIdx((i) => (i + 1) % activeBanners.length)}
                  className="w-9 h-9 border border-neutral-700 flex items-center justify-center text-neutral-300 hover:text-white hover:border-white transition-colors cursor-pointer"
                  aria-label="Next banner"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 relative min-h-[280px] bg-neutral-900 overflow-hidden">
            {currentBanner?.imageUrl && (
              <img
                src={currentBanner.imageUrl}
                alt={currentBanner.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
            )}
            <div className="hidden lg:block absolute inset-0 bg-gradient-to-r from-[#0A0A0A]/45 via-transparent to-transparent pointer-events-none" />
          </div>
        </div>
      </section>

      {/* Quiet service strip (full-width below hero) */}
      <section className="border-b border-neutral-200 bg-neutral-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-[#FF6B00] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-neutral-950">Fast Site Dispatch</p>
              <p className="text-xs text-neutral-600 mt-0.5">
                Same-day dispatch on in-stock orders with zero minimum quantity.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#FF6B00] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-neutral-950">Transparent GST Billing</p>
              <p className="text-xs text-neutral-600 mt-0.5">
                Clear HSN codes, CGST/SGST splits, and optional buyer GSTIN.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ArrowRight className="w-5 h-5 text-[#FF6B00] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-neutral-950">Shop by Department</p>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                {categories.slice(0, 4).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onNavigate('catalog', cat.id)}
                    className="text-neutral-700 hover:text-[#FF6B00] underline underline-offset-2 cursor-pointer"
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Complete Catalog Grid — ALL products sorted Newest First, batched 12/batch */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
              Latest Hardware & Supplies
            </h2>
            <p className="mt-1 text-sm text-neutral-600">
              Showing {visibleProducts.length} of {products.length} products · Sorted newest first
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('catalog', 'all')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-950 hover:text-[#FF6B00] transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Filter Full Catalog</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {visibleProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onOpenProduct={onOpenProduct}
              onQuickAdd={handleQuickAdd}
            />
          ))}
        </div>

        {hasMore && (
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + HOME_BATCH_SIZE)}
              className="px-6 py-3 bg-neutral-950 text-white text-sm font-semibold hover:bg-[#FF6B00] transition-colors cursor-pointer"
            >
              Load More Products ({products.length - visibleCount} remaining)
            </button>
            <button
              type="button"
              onClick={() => setVisibleCount(products.length)}
              className="px-6 py-3 border border-neutral-300 text-neutral-900 text-sm font-semibold hover:border-neutral-950 transition-colors cursor-pointer"
            >
              Show All ({products.length})
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
