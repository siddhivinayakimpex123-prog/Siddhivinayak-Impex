import React, { useState } from 'react';
import { ArrowLeft, Minus, Package, Plus, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/store';
import { calculateDiscountPercent, formatINR } from '../utils/formatters';

interface ProductDetailPageProps {
  product: Product;
  onBack: () => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ product, onBack }) => {
  const { addToCart, setCartOpen } = useStore();
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const activeVariant = product.variants?.[selectedVariantIdx];
  const unitPrice = activeVariant?.price ?? product.price;
  const unitMrp = activeVariant?.mrp ?? product.mrp;
  const activeSku = activeVariant ? `${product.sku}-${activeVariant.skuSuffix}` : product.sku;
  const discount = calculateDiscountPercent(unitMrp, unitPrice);
  const imageSrc = product.imageUrl || product.images?.[0] || '';

  const gstFactor = 1 + product.gstRate / 100;
  const taxableValue = unitPrice / gstFactor;
  const gstAmount = unitPrice - taxableValue;

  const handleAdd = (openDrawer = false) => {
    addToCart({
      productId: product.id,
      variantId: activeVariant?.id,
      sku: activeSku,
      name: product.name,
      brandName: product.brandName,
      variantLabel: activeVariant?.label,
      price: unitPrice,
      mrp: unitMrp,
      gstRate: product.gstRate,
      unit: product.unit,
      imageUrl: imageSrc,
      quantity,
    });
    if (openDrawer) setCartOpen(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-neutral-950 transition-colors mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Catalog</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-6 bg-neutral-100 border border-neutral-200 aspect-4/3 overflow-hidden flex items-center justify-center">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <Package className="w-16 h-16 text-neutral-300" />
          )}
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div>
            <p className="text-xs text-neutral-500">
              <span className="font-semibold text-neutral-800">{product.brandName}</span>
              {' · '}
              {product.categoryName}
              {product.subcategoryName ? ` · ${product.subcategoryName}` : ''}
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-neutral-950 text-balance">
              {product.name}
            </h1>
            <p className="mt-2 text-xs font-mono text-neutral-500 tabular-nums">
              SKU: {activeSku}
              {product.hsnCode ? ` · HSN: ${product.hsnCode}` : ''}
              {` · GST ${product.gstRate}%`}
            </p>
          </div>

          <div className="py-5 border-y border-neutral-200">
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="font-display text-3xl font-bold text-neutral-950 tabular-nums">
                {formatINR(unitPrice)}
              </span>
              {unitMrp > unitPrice && (
                <span className="text-base text-neutral-400 line-through tabular-nums">
                  {formatINR(unitMrp)}
                </span>
              )}
              {discount > 0 && (
                <span className="text-sm font-semibold text-[#FF6B00] tabular-nums">
                  Save {discount}%
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs text-neutral-600 tabular-nums">
              Inclusive of {product.gstRate}% GST ({formatINR(taxableValue)} taxable +{' '}
              {formatINR(gstAmount)} GST) · Sold per {product.unit || 'Unit'}
            </p>
          </div>

          {product.variants && product.variants.length > 0 && (
            <div>
              <span className="block text-xs font-semibold text-neutral-700 mb-2">
                Select Size / Finish
              </span>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant, idx) => (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setSelectedVariantIdx(idx)}
                    className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                      idx === selectedVariantIdx
                        ? 'border-[#FF6B00] bg-orange-50 text-neutral-950'
                        : 'border-neutral-300 text-neutral-700 hover:border-neutral-950'
                    }`}
                  >
                    {variant.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="inline-flex items-center border border-neutral-300 self-start">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-11 h-11 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-12 text-center text-sm font-semibold tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(500, q + 1))}
                className="w-11 h-11 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!product.inStock}
              onClick={() => handleAdd(false)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 bg-neutral-950 text-white text-sm font-semibold hover:bg-[#FF6B00] disabled:bg-neutral-200 disabled:text-neutral-500 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Add to Cart</span>
            </button>

            <button
              type="button"
              disabled={!product.inStock}
              onClick={() => handleAdd(true)}
              className="px-6 py-3 bg-[#FF6B00] text-white text-sm font-semibold hover:bg-[#E55F00] disabled:bg-neutral-200 disabled:text-neutral-500 transition-colors cursor-pointer"
            >
              Buy Now
            </button>
          </div>

          {product.description && (
            <div className="pt-4 border-t border-neutral-200">
              <h2 className="font-display text-sm font-bold text-neutral-950 mb-2">
                Specifications & Usage
              </h2>
              <p className="text-sm text-neutral-600 leading-relaxed">{product.description}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
