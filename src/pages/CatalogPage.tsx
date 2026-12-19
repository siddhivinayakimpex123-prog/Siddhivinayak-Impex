import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import type { Product } from '../types/store';

interface CatalogPageProps {
  initialCategoryId: string;
  onOpenProduct: (product: Product) => void;
}

const CATALOG_BATCH_SIZE = 16;

export const CatalogPage: React.FC<CatalogPageProps> = ({
  initialCategoryId,
  onOpenProduct,
}) => {
  const { products, categories, brands, addToCart } = useStore();
  const [selectedCategory, setSelectedCategory] = useState(initialCategoryId || 'all');
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(CATALOG_BATCH_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedCategory(initialCategoryId || 'all');
    setVisibleCount(CATALOG_BATCH_SIZE);
  }, [initialCategoryId]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (selectedBrand !== 'all' && p.brandId !== selectedBrand) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        (p.hsnCode || '').toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, selectedBrand, searchQuery]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const hasMore = visibleCount < filteredProducts.length;

  // Infinite scroll using IntersectionObserver (16 items per batch)
  useEffect(() => {
    if (!hasMore || !sentinelRef.current) return;
    const el = sentinelRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(filteredProducts.length, prev + CATALOG_BATCH_SIZE));
        }
      },
      { rootMargin: '240px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, filteredProducts.length]);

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 min-h-[70vh]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-neutral-950">
            Product Catalog
          </h1>
          <p className="mt-1 text-sm text-neutral-600 tabular-nums">
            Showing {visibleProducts.length} of {filteredProducts.length} products · Sorted newest first
          </p>
        </div>

        {/* Search input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(CATALOG_BATCH_SIZE);
            }}
            placeholder="Search name, SKU, brand, or HSN"
            className="w-full pl-9 pr-9 py-2.5 text-sm border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-900 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive Filter Controls */}
      <div className="py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-neutral-100">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setVisibleCount(CATALOG_BATCH_SIZE);
            }}
            className={`px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-neutral-950 text-white'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            All Departments
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.id);
                setVisibleCount(CATALOG_BATCH_SIZE);
              }}
              className={`px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-[#FF6B00] text-white'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="svi-brand-filter" className="text-xs font-medium text-neutral-500">
            Brand
          </label>
          <select
            id="svi-brand-filter"
            value={selectedBrand}
            onChange={(e) => {
              setSelectedBrand(e.target.value);
              setVisibleCount(CATALOG_BATCH_SIZE);
            }}
            className="px-3 py-2 text-xs font-medium border border-neutral-300 bg-white focus:border-[#FF6B00] focus:outline-none"
          >
            <option value="all">All Brands</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Product Grid */}
      {visibleProducts.length === 0 ? (
        <div className="py-20 text-center">
          <p className="font-display text-xl font-semibold text-neutral-900">
            No matching products found
          </p>
          <p className="mt-1 text-sm text-neutral-500">
            Try clearing your search or selecting another department.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSelectedBrand('all');
              setSearchQuery('');
            }}
            className="mt-5 px-5 py-2.5 bg-neutral-950 text-white text-sm font-semibold hover:bg-[#FF6B00] transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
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
            <div ref={sentinelRef} className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + CATALOG_BATCH_SIZE)}
                className="px-6 py-3 bg-neutral-950 text-white text-sm font-semibold hover:bg-[#FF6B00] transition-colors cursor-pointer"
              >
                Load More ({filteredProducts.length - visibleCount} remaining)
              </button>
              <button
                type="button"
                onClick={() => setVisibleCount(filteredProducts.length)}
                className="px-6 py-3 border border-neutral-300 text-neutral-900 text-sm font-semibold hover:border-neutral-950 transition-colors cursor-pointer"
              >
                Show All ({filteredProducts.length})
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
