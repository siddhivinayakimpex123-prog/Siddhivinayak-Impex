import React, { useState } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { createOrder } from '../services/storeService';
import type { OrderRecord } from '../types/store';
import { calculateCartTotals, formatINR } from '../utils/formatters';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    clearCart,
    user,
    loginWithGoogle,
    showToast,
  } = useStore();

  const [showCheckout, setShowCheckout] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'UPI_ON_DELIVERY'>('COD');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [formError, setFormError] = useState('');

  if (!cartOpen) return null;

  const totals = calculateCartTotals(cart);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (customerName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 8) {
      setFormError('Please enter a valid phone number.');
      return;
    }
    if (deliveryAddress.trim().length < 5) {
      setFormError('Please enter the site or delivery address.');
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      activeUser = await loginWithGoogle();
      if (!activeUser) {
        setFormError('Please sign in to place and track your order.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const order = await createOrder(
        {
          userId: activeUser.uid,
          customerName,
          customerPhone,
          deliveryAddress,
          gstin: gstin || undefined,
          paymentMethod,
          subtotal: totals.subtotalExGst,
          gstTotal: totals.gstTotal,
          grandTotal: totals.grandTotal,
          itemCount: totals.itemCount,
        },
        activeUser
      );
      setConfirmedOrder(order);
      clearCart();
      setShowCheckout(false);
      showToast(`Order ${order.id} confirmed`, 'success');
    } catch {
      setFormError('Could not save your order right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setConfirmedOrder(null);
    setShowCheckout(false);
    setFormError('');
    setCartOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/50 transition-opacity"
        onClick={resetAndClose}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-label="Shopping cart"
        className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-l border-neutral-200 shadow-2xl"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#FF6B00]" />
            <h2 className="font-display text-lg font-bold text-neutral-950">
              {confirmedOrder ? 'Order Confirmed' : showCheckout ? 'Checkout Details' : 'Your Order'}
            </h2>
            {!confirmedOrder && (
              <span className="text-xs font-mono text-neutral-500 tabular-nums">
                ({totals.itemCount} items)
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="w-9 h-9 flex items-center justify-center text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 transition-colors cursor-pointer"
            aria-label="Close cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {confirmedOrder ? (
            <div className="py-8 space-y-5">
              <div className="flex items-center gap-3 text-neutral-950">
                <CheckCircle2 className="w-8 h-8 text-[#FF6B00] shrink-0" />
                <div>
                  <h3 className="font-display text-xl font-bold">
                    Order #{confirmedOrder.id} Confirmed
                  </h3>
                  <p className="text-sm text-neutral-600">
                    Preparing dispatch from Sri Siddhi Vinayak Impex
                  </p>
                </div>
              </div>

              <div className="border border-neutral-200 p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Customer</span>
                  <span className="font-medium text-neutral-950">{confirmedOrder.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Phone</span>
                  <span className="font-mono tabular-nums text-neutral-950">
                    {confirmedOrder.customerPhone}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Payment</span>
                  <span className="font-medium text-neutral-950">
                    {confirmedOrder.paymentMethod === 'COD' ? 'Cash on Delivery' : 'UPI on Delivery'}
                  </span>
                </div>
                {confirmedOrder.gstin && (
                  <div className="flex justify-between">
                    <span className="text-neutral-500">GSTIN</span>
                    <span className="font-mono text-neutral-950">{confirmedOrder.gstin}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-neutral-100 flex justify-between font-bold text-base">
                  <span>Grand Total (incl. GST)</span>
                  <span className="tabular-nums">{formatINR(confirmedOrder.grandTotal)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={resetAndClose}
                className="w-full py-3 bg-neutral-950 text-white text-sm font-semibold hover:bg-[#FF6B00] transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag className="w-10 h-10 text-neutral-300 mb-3" />
              <p className="font-display text-lg font-semibold text-neutral-900">Your cart is empty</p>
              <p className="mt-1 text-sm text-neutral-500 max-w-xs">
                Add hardware, plywood, tools, or electrical essentials with zero minimum order.
              </p>
            </div>
          ) : showCheckout ? (
            <form id="svi-checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
              {!user && (
                <div className="bg-orange-50 border border-orange-200 p-3 text-xs text-neutral-800">
                  You will be prompted to sign in with Google when placing the order so you can track its GST invoice.
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Rajesh Patel"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 focus:border-[#FF6B00] focus:outline-none font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Site / Delivery Address *
                </label>
                <textarea
                  required
                  rows={3}
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Flat/Plot no., Street, Landmark, Pincode"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 focus:border-[#FF6B00] focus:outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  GSTIN (optional for tax invoice)
                </label>
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="27ABCDE1234F1Z5"
                  maxLength={15}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 focus:border-[#FF6B00] focus:outline-none font-mono uppercase"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-neutral-700 mb-2">
                  Payment Method
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('COD')}
                    className={`py-2.5 px-3 text-xs font-semibold border transition-colors cursor-pointer ${
                      paymentMethod === 'COD'
                        ? 'border-[#FF6B00] bg-orange-50 text-neutral-950'
                        : 'border-neutral-300 text-neutral-600 hover:border-neutral-900'
                    }`}
                  >
                    Cash on Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('UPI_ON_DELIVERY')}
                    className={`py-2.5 px-3 text-xs font-semibold border transition-colors cursor-pointer ${
                      paymentMethod === 'UPI_ON_DELIVERY'
                        ? 'border-[#FF6B00] bg-orange-50 text-neutral-950'
                        : 'border-neutral-300 text-neutral-600 hover:border-neutral-900'
                    }`}
                  >
                    UPI on Delivery
                  </button>
                </div>
              </div>

              {formError && (
                <p className="text-xs font-medium text-red-600">{formError}</p>
              )}
            </form>
          ) : (
            <ul className="divide-y divide-neutral-200">
              {cart.map((item) => (
                <li
                  key={`${item.productId}-${item.variantId || 'base'}`}
                  className="py-4 flex gap-3"
                >
                  <div className="w-16 h-16 bg-neutral-100 shrink-0 overflow-hidden border border-neutral-200">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-neutral-950 line-clamp-2 leading-snug">
                        {item.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId, item.variantId)}
                        className="text-neutral-400 hover:text-red-600 p-1 shrink-0 cursor-pointer"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-neutral-500 mt-0.5 truncate">
                      {item.variantLabel ? `${item.variantLabel} · ` : ''}
                      {item.sku} · GST {item.gstRate}%
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center border border-neutral-300">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(item.productId, item.variantId, item.quantity - 1)
                          }
                          className="w-7 h-7 flex items-center justify-center text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(item.productId, item.variantId, item.quantity + 1)
                          }
                          className="w-7 h-7 flex items-center justify-center text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="font-display text-sm font-bold text-neutral-950 tabular-nums">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer GST summary & CTA */}
        {!confirmedOrder && cart.length > 0 && (
          <div className="border-t border-neutral-200 px-5 py-4 bg-neutral-50 space-y-3">
            <div className="space-y-1.5 text-xs text-neutral-600">
              <div className="flex justify-between">
                <span>Taxable Value (excl. GST)</span>
                <span className="font-mono tabular-nums text-neutral-900">
                  {formatINR(totals.subtotalExGst)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>CGST (50%)</span>
                <span className="font-mono tabular-nums text-neutral-900">
                  {formatINR(totals.cgst)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>SGST (50%)</span>
                <span className="font-mono tabular-nums text-neutral-900">
                  {formatINR(totals.sgst)}
                </span>
              </div>
              {totals.totalSavings > 0 && (
                <div className="flex justify-between text-[#E55F00] font-medium">
                  <span>MRP Savings</span>
                  <span className="font-mono tabular-nums">-{formatINR(totals.totalSavings)}</span>
                </div>
              )}
              <div className="pt-2 border-t border-neutral-200 flex justify-between text-base font-bold text-neutral-950">
                <span>Grand Total</span>
                <span className="font-display tabular-nums">{formatINR(totals.grandTotal)}</span>
              </div>
            </div>

            {showCheckout ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowCheckout(false)}
                  className="px-4 py-3 border border-neutral-300 bg-white text-sm font-semibold text-neutral-800 hover:border-neutral-900 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="svi-checkout-form"
                  disabled={submitting}
                  className="flex-1 py-3 bg-[#FF6B00] text-white text-sm font-semibold hover:bg-[#E55F00] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Confirming...' : `Confirm Order · ${formatINR(totals.grandTotal)}`}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowCheckout(true)}
                className="w-full py-3 bg-[#FF6B00] text-white text-sm font-semibold hover:bg-[#E55F00] transition-colors cursor-pointer"
              >
                Proceed to Checkout
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};
