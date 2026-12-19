import React, { useState } from 'react';
import { Package, Plus } from 'lucide-react';
import type { Product } from '../types/store';
import { calculateDiscountPercent, formatINR } from '../utils/formatters';

interface ProductCardProps {
  product: Product;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

const ProductCardComponent: React.FC<ProductCardProps> = ({
  product,
  onOpenProduct,
  onQuickAdd,
}) => {
  const imageSrc = product.imageUrl || product.images?.[0] || '';
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(!imageSrc);

  const discount = calculateDiscountPercent(product.mrp, product.price);

  return (
    <article className="group flex flex-col h-full bg-white border border-neutral-200 hover:border-neutral-900 transition-colors duration-200">
      {/* Fixed aspect-4/3 container prevents CLS while lazy image decodes */}
      <button
        type="button"
        onClick={() => onOpenProduct(product)}
        className="relative w-full aspect-4/3 bg-neutral-100 overflow-hidden text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6B00]"
        aria-label={`View ${product.name}`}
      >
        {!imgLoaded && !imgError && (
          <div className="absolute inset-0 svi-skeleton" aria-hidden="true" />
        )}

        {!imgError && imageSrc ? (
          <img
            src={imageSrc}
            alt={product.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setImgLoaded(true)}
            onError={() => {
              setImgError(true);
              setImgLoaded(true);
            }}
            className={`w-full h-full object-cover transition-all duration-300 group-hover:scale-[1.03] ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-neutral-100 text-neutral-400 p-4 text-center">
            <Package className="w-8 h-8 mb-2 stroke-[1.5]" />
            <span className="text-xs font-medium text-neutral-500 line-clamp-1">
              {product.categoryName}
            </span>
          </div>
        )}
      </button>

      <div className="flex flex-col flex-1 p-4">
        {/* Clean unboxed metadata (no pill enclosures) */}
        <div className="flex items-center gap-1.5 text-xs text-neutral-500 truncate">
          <span className="font-medium text-neutral-700 truncate">{product.brandName}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{product.categoryName}</span>
        </div>

        <button
          type="button"
          onClick={() => onOpenProduct(product)}
          className="mt-1.5 text-left font-display text-[15px] font-semibold leading-snug text-neutral-950 group-hover:text-[#FF6B00] transition-colors line-clamp-2 min-h-[2.6em] cursor-pointer"
        >
          {product.name}
        </button>

        <div className="mt-1 text-xs font-mono text-neutral-500 tabular-nums truncate">
          {product.sku} · GST {product.gstRate}%
        </div>

        <div className="mt-auto pt-4 flex items-end justify-between gap-3 border-t border-neutral-100">
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="font-display text-lg font-bold text-neutral-950 tabular-nums">
                {formatINR(product.price)}
              </span>
              {product.mrp > product.price && (
                <span className="text-xs text-neutral-400 line-through tabular-nums">
                  {formatINR(product.mrp)}
                </span>
              )}
            </div>
            <div className="text-[12px] text-neutral-500 tabular-nums">
              {product.unit ? `Per ${product.unit}` : 'Per Unit'}
              {discount > 0 ? ` · ${discount}% off` : ''}
            </div>
          </div>

          <button
            type="button"
            disabled={!product.inStock}
            onClick={() => onQuickAdd(product)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-neutral-950 text-white hover:bg-[#FF6B00] disabled:bg-neutral-200 disabled:text-neutral-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6B00]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{product.inStock ? 'Add' : 'Out'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};

export const ProductCard = React.memo(ProductCardComponent);
