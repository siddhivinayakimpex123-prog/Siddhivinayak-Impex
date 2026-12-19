import type { CartItem } from '../types/store';

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function calculateDiscountPercent(mrp: number, price: number): number {
  if (mrp <= 0 || price >= mrp) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

export interface CartTotals {
  subtotalExGst: number;
  gstTotal: number;
  cgst: number;
  sgst: number;
  grandTotal: number;
  totalSavings: number;
  itemCount: number;
}

/**
 * Calculates Indian GST breakdown treating listed unit price as GST-inclusive MRP/selling price
 * or transparently splitting taxable value + CGST/SGST for trade invoices.
 */
export function calculateCartTotals(items: CartItem[]): CartTotals {
  let subtotalExGst = 0;
  let gstTotal = 0;
  let grandTotal = 0;
  let totalSavings = 0;
  let itemCount = 0;

  for (const item of items) {
    const qty = Math.max(0, item.quantity);
    const lineGross = item.price * qty;
    const rate = Math.max(0, item.gstRate) / 100;
    const lineTaxable = rate > 0 ? lineGross / (1 + rate) : lineGross;
    const lineGst = lineGross - lineTaxable;

    subtotalExGst += lineTaxable;
    gstTotal += lineGst;
    grandTotal += lineGross;
    totalSavings += Math.max(0, (item.mrp - item.price) * qty);
    itemCount += qty;
  }

  return {
    subtotalExGst,
    gstTotal,
    cgst: gstTotal / 2,
    sgst: gstTotal / 2,
    grandTotal,
    totalSavings,
    itemCount,
  };
}
