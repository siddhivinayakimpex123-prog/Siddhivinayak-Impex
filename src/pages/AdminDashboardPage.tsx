import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Film,
  Layers,
  Lock,
  Package,
  Pencil,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { fetchOrdersForUser, updateOrderStatus } from '../services/storeService';
import type { AppRoute, OrderRecord, Product } from '../types/store';
import { isAdminUser } from '../utils/authGuard';
import { generateProductSku } from '../utils/code128Barcode';
import { formatBytes, formatINR } from '../utils/formatters';
import { compressImageFile } from '../utils/imageCompressor';
import { ThermalLabelModal } from '../components/ThermalLabelModal';

interface AdminDashboardPageProps {
  onNavigate: (route: AppRoute) => void;
}

type AdminTab = 'products' | 'catalog' | 'orders' | 'intro';

interface ProductFormState {
  id: string;
  sku: string;
  name: string;
  brandId: string;
  categoryId: string;
  description: string;
  mrp: string;
  price: string;
  wholesaleRate: string;
  gstRate: string;
  hsnCode: string;
  unit: string;
  stockQty: string;
  inStock: boolean;
  imageUrl: string;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({ onNavigate }) => {
  const {
    user,
    authReady,
    products,
    brands,
    categories,
    introSettings,
    localIntroVideoUrl,
    saveProduct,
    deleteProduct,
    saveBrand,
    saveCategory,
    syncSeedCatalog,
    updateIntroSettings,
    uploadLocalIntroVideo,
    resetIntroSettings,
    triggerIntroPreview,
    showToast,
    loginWithGoogle,
  } = useStore();

  const verifiedAdmin = isAdminUser(user);

  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [labelProduct, setLabelProduct] = useState<Product | null>(null);
  const [lastSavedProduct, setLastSavedProduct] = useState<Product | null>(null);

  // Product Form State
  const makeEmptyForm = (): ProductFormState => ({
    id: '',
    sku: '',
    name: '',
    brandId: brands[0]?.id || 'brand-svi',
    categoryId: categories[0]?.id || 'cat-doors',
    description: '',
    mrp: '',
    price: '',
    wholesaleRate: '',
    gstRate: '18',
    hsnCode: '',
    unit: 'Unit',
    stockQty: '50',
    inStock: true,
    imageUrl: '',
  });

  const [showProductForm, setShowProductForm] = useState(false);
  const [form, setForm] = useState<ProductFormState>(makeEmptyForm);
  const [imageStats, setImageStats] = useState<string>('');
  const [savingProduct, setSavingProduct] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Brand/Category Quick Add
  const [newBrandName, setNewBrandName] = useState('');
  const [newBrandCode, setNewBrandCode] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [syncingSeed, setSyncingSeed] = useState(false);

  // Orders State
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Intro Video Splash Tab State
  const [introUrlInput, setIntroUrlInput] = useState(introSettings.videoUrl);
  const [introEnabled, setIntroEnabled] = useState(introSettings.enabled);
  const [introMobileFit, setIntroMobileFit] = useState<'contain' | 'cover'>(introSettings.mobileFit);
  const [introUseDefaultLogo, setIntroUseDefaultLogo] = useState(introSettings.useDefaultLogo);
  const [savingIntro, setSavingIntro] = useState(false);

  useEffect(() => {
    setIntroUrlInput(introSettings.videoUrl);
    setIntroEnabled(introSettings.enabled);
    setIntroMobileFit(introSettings.mobileFit);
    setIntroUseDefaultLogo(introSettings.useDefaultLogo);
  }, [introSettings]);

  useEffect(() => {
    if (!verifiedAdmin || activeTab !== 'orders' || !user) return;
    setLoadingOrders(true);
    void fetchOrdersForUser(user)
      .then((res) => setOrders(res))
      .finally(() => setLoadingOrders(false));
  }, [verifiedAdmin, activeTab, user]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
    );
  }, [products, searchQuery]);

  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-neutral-500">
        Verifying session...
      </div>
    );
  }

  // Strict authorization gate
  if (!verifiedAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20">
        <div className="border border-neutral-200 bg-white p-8 text-center space-y-4">
          <Lock className="w-8 h-8 text-neutral-400 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-neutral-950">Restricted Access</h1>
          <p className="text-sm text-neutral-600">
            This management area is restricted to the verified store administrator account.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {!user && (
              <button
                type="button"
                onClick={() => void loginWithGoogle()}
                className="px-5 py-2.5 bg-[#FF6B00] text-white text-sm font-semibold hover:bg-[#E55F00] cursor-pointer"
              >
                Sign In
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-5 py-2.5 border border-neutral-300 text-neutral-900 text-sm font-semibold hover:border-neutral-950 cursor-pointer"
            >
              Return to Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleOpenNewProduct = () => {
    setForm(makeEmptyForm());
    setImageStats('');
    setShowProductForm(true);
    setLastSavedProduct(null);
  };

  const handleEditProduct = (product: Product) => {
    setForm({
      id: product.id,
      sku: product.sku,
      name: product.name,
      brandId: product.brandId,
      categoryId: product.categoryId,
      description: product.description || '',
      mrp: String(product.mrp),
      price: String(product.price),
      wholesaleRate: product.wholesaleRate !== undefined ? String(product.wholesaleRate) : '',
      gstRate: String(product.gstRate),
      hsnCode: product.hsnCode || '',
      unit: product.unit || 'Unit',
      stockQty: String(product.stockQty ?? 0),
      inStock: product.inStock,
      imageUrl: product.imageUrl || product.images?.[0] || '',
    });
    setImageStats('');
    setShowProductForm(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setForm((prev) => ({ ...prev, imageUrl: compressed.dataUrl }));
      setImageStats(
        `Compressed to ${formatBytes(compressed.bytes)} (${compressed.mimeType.replace('image/', '').toUpperCase()}, ${compressed.width}×${compressed.height})`
      );
      showToast(`Image optimized to ${formatBytes(compressed.bytes)}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image compression failed', 'error');
    }
  };

  const handleSaveProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    const brand = brands.find((b) => b.id === form.brandId);
    const category = categories.find((c) => c.id === form.categoryId);
    const finalSku =
      form.sku.trim().toUpperCase() ||
      generateProductSku(form.name, brand?.name, category?.name);

    const existingProduct = products.find((p) => p.id === form.id);

    setSavingProduct(true);
    try {
      const saved = await saveProduct({
        id: form.id || `prod-${Date.now()}`,
        sku: finalSku,
        name: form.name.trim(),
        brandId: form.brandId,
        brandName: brand?.name || 'SVI Pro',
        categoryId: form.categoryId,
        categoryName: category?.name || 'Hardware',
        description: form.description.trim(),
        mrp: Number(form.mrp) || 0,
        price: Number(form.price) || 0,
        wholesaleRate: form.wholesaleRate ? Number(form.wholesaleRate) : undefined,
        gstRate: Number(form.gstRate) || 18,
        hsnCode: form.hsnCode.trim(),
        unit: form.unit.trim() || 'Unit',
        stockQty: Number(form.stockQty) || 0,
        inStock: form.inStock,
        imageUrl: form.imageUrl,
        images: form.imageUrl ? [form.imageUrl] : [],
        variants: existingProduct?.variants || [],
        createdAt: existingProduct?.createdAt || Date.now(),
        updatedAt: Date.now(),
      });
      setLastSavedProduct(saved);
      setShowProductForm(false);
      showToast(`Saved ${saved.name} (${saved.sku})`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save product', 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteConfirm = async (productId: string) => {
    try {
      await deleteProduct(productId);
      setConfirmDeleteId(null);
      showToast('Product deleted & cache refreshed', 'neutral');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete product', 'error');
    }
  };

  const handleAddBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBrandName.trim()) return;
    try {
      await saveBrand({
        id: `brand-${Date.now()}`,
        name: newBrandName.trim(),
        code: (newBrandCode.trim() || newBrandName.trim().slice(0, 3)).toUpperCase(),
        createdAt: Date.now(),
      });
      setNewBrandName('');
      setNewBrandCode('');
      showToast('Brand added', 'success');
    } catch {
      showToast('Failed to add brand', 'error');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await saveCategory({
        id: `cat-${Date.now()}`,
        name: newCategoryName.trim(),
        slug: newCategoryName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        createdAt: Date.now(),
      });
      setNewCategoryName('');
      showToast('Category added', 'success');
    } catch {
      showToast('Failed to add category', 'error');
    }
  };

  const handleSyncSeed = async () => {
    setSyncingSeed(true);
    try {
      const count = await syncSeedCatalog();
      showToast(`Synced ${count} catalog items to Firestore & cache`, 'success');
    } catch {
      showToast('Failed to sync seed catalog', 'error');
    } finally {
      setSyncingSeed(false);
    }
  };

  const handleSaveIntroSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingIntro(true);
    try {
      await updateIntroSettings({
        ...introSettings,
        enabled: introEnabled,
        videoUrl: introUrlInput.trim() || 'YOUR_INTRO_VIDEO.mp4',
        mobileFit: introMobileFit,
        useDefaultLogo: introUseDefaultLogo,
        updatedAt: Date.now(),
      });
      showToast('Intro splash settings saved', 'success');
    } catch {
      showToast('Could not save intro settings', 'error');
    } finally {
      setSavingIntro(false);
    }
  };

  const handleIntroVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      showToast('Please select an MP4 or WebM video file.', 'error');
      return;
    }
    try {
      await uploadLocalIntroVideo(file);
      setIntroEnabled(true);
      setIntroUseDefaultLogo(false);
      showToast(`Loaded intro video "${file.name}"`, 'success');
    } catch {
      showToast('Failed to store video file', 'error');
    }
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderRecord['status']) => {
    try {
      await updateOrderStatus(orderId, nextStatus, user);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus, updatedAt: Date.now() } : o))
      );
      showToast(`Order ${orderId} updated to ${nextStatus}`, 'success');
    } catch {
      showToast('Failed to update order status', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 min-h-[75vh]">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <p className="text-xs font-mono text-[#FF6B00] uppercase">Verified Store Admin</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-neutral-950 mt-1">
            Store Management Console
          </h1>
          <p className="text-sm text-neutral-600 mt-1">{user?.email}</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="px-4 py-2 border border-neutral-300 text-sm font-semibold text-neutral-900 hover:border-neutral-950 self-start md:self-auto cursor-pointer"
        >
          View Storefront
        </button>
      </div>

      {/* 4 Admin Tabs */}
      <div className="flex items-center gap-1 border-b border-neutral-200 overflow-x-auto py-3">
        {[
          { id: 'products' as const, label: `Products (${products.length})`, icon: Package },
          { id: 'catalog' as const, label: 'Brands & Categories', icon: Layers },
          { id: 'orders' as const, label: 'Orders', icon: ShoppingBag },
          { id: 'intro' as const, label: 'Intro Video Splash', icon: Film },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-neutral-950 text-white'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: PRODUCTS + THERMAL LABEL PRINTER */}
      {activeTab === 'products' && (
        <div className="py-8 space-y-6">
          {/* Post-save confirmation banner with direct Print Label action */}
          {lastSavedProduct && (
            <div className="bg-orange-50 border border-[#FF6B00] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#FF6B00] shrink-0" />
                <div className="text-sm">
                  <p className="font-semibold text-neutral-950">
                    Saved: {lastSavedProduct.name}
                  </p>
                  <p className="text-xs font-mono text-neutral-700">
                    SKU: {lastSavedProduct.sku} · MRP {formatINR(lastSavedProduct.mrp)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLabelProduct(lastSavedProduct)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-950 text-white text-xs font-semibold hover:bg-[#FF6B00] transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Label</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLastSavedProduct(null)}
                  className="text-xs text-neutral-600 hover:text-neutral-950 px-2 py-2 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search SKU, product, or brand"
                className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleOpenNewProduct}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF6B00] text-white text-sm font-semibold hover:bg-[#E55F00] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </button>
          </div>

          {/* Add/Edit Form */}
          {showProductForm && (
            <form
              onSubmit={handleSaveProductSubmit}
              className="border border-neutral-300 bg-neutral-50 p-6 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-neutral-950">
                  {form.id ? 'Edit Product' : 'New Product'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowProductForm(false)}
                  className="text-xs font-semibold text-neutral-600 hover:text-neutral-950 cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    SKU (auto-generated if blank)
                  </label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value.toUpperCase() }))}
                    placeholder="SVI-DOR-GDJ-101"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-neutral-300 focus:border-[#FF6B00] focus:outline-none uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Brand</label>
                  <select
                    value={form.brandId}
                    onChange={(e) => setForm((f) => ({ ...f, brandId: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Department
                  </label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Unit</label>
                  <input
                    type="text"
                    value={form.unit}
                    onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                    placeholder="Set / Box / Sheet"
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">MRP (₹) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={form.mrp}
                    onChange={(e) => setForm((f) => ({ ...f, mrp: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Wholesale / Box Rate (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.wholesaleRate}
                    onChange={(e) => setForm((f) => ({ ...f, wholesaleRate: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    GST Rate (%)
                  </label>
                  <select
                    value={form.gstRate}
                    onChange={(e) => setForm((f) => ({ ...f, gstRate: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                  >
                    {[0, 5, 12, 18, 28].map((r) => (
                      <option key={r} value={String(r)}>
                        {r}%
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    HSN Code
                  </label>
                  <input
                    type="text"
                    value={form.hsnCode}
                    onChange={(e) => setForm((f) => ({ ...f, hsnCode: e.target.value }))}
                    placeholder="83014090"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Stock Qty
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.stockQty}
                    onChange={(e) => setForm((f) => ({ ...f, stockQty: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 focus:border-[#FF6B00] focus:outline-none resize-none"
                  />
                </div>

                <div className="md:col-span-3 flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-neutral-300 text-xs font-semibold hover:border-neutral-950 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Image (Auto WebP ~30–65KB)</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleImageUpload(e)}
                      className="sr-only"
                    />
                  </label>
                  {form.imageUrl && (
                    <img
                      src={form.imageUrl}
                      alt="Preview"
                      className="w-12 h-12 object-cover border border-neutral-300 bg-white"
                    />
                  )}
                  {imageStats && (
                    <span className="text-xs font-mono text-neutral-600">{imageStats}</span>
                  )}
                  <label className="ml-auto inline-flex items-center gap-2 text-xs font-semibold text-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.inStock}
                      onChange={(e) => setForm((f) => ({ ...f, inStock: e.target.checked }))}
                      className="w-4 h-4 accent-[#FF6B00]"
                    />
                    <span>In Stock</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProductForm(false)}
                  className="px-4 py-2 border border-neutral-300 bg-white text-sm font-semibold hover:border-neutral-950 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 bg-[#FF6B00] text-white text-sm font-semibold hover:bg-[#E55F00] disabled:opacity-60 cursor-pointer"
                >
                  {savingProduct ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          )}

          {/* Product Management Table */}
          <div className="overflow-x-auto border border-neutral-200">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-600">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">MRP</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">GST</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-neutral-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="w-10 h-10 bg-neutral-100 border border-neutral-200 shrink-0 overflow-hidden">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt=""
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-neutral-950 truncate max-w-[260px]">
                            {p.name}
                          </p>
                          <p className="text-xs text-neutral-500">
                            {p.brandName} · {p.categoryName}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-neutral-700 whitespace-nowrap">
                      {p.sku}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-neutral-500 tabular-nums whitespace-nowrap">
                      {formatINR(p.mrp)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-neutral-950 tabular-nums whitespace-nowrap">
                      {formatINR(p.price)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-neutral-600 tabular-nums whitespace-nowrap">
                      {p.gstRate}%
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLabelProduct(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-neutral-900 bg-white text-neutral-950 text-xs font-semibold hover:bg-neutral-950 hover:text-white transition-colors cursor-pointer"
                          title="Print Thermal Barcode / QR Label"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print Label</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditProduct(p)}
                          className="p-1.5 border border-neutral-300 text-neutral-700 hover:border-neutral-950 hover:text-neutral-950 cursor-pointer"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === p.id ? (
                          <button
                            type="button"
                            onClick={() => void handleDeleteConfirm(p.id)}
                            className="px-2.5 py-1.5 bg-red-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            className="p-1.5 border border-neutral-300 text-neutral-600 hover:border-red-600 hover:text-red-600 cursor-pointer"
                            aria-label={`Delete ${p.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: BRANDS & CATEGORIES */}
      {activeTab === 'catalog' && (
        <div className="py-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="border border-neutral-200 p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-neutral-950">Brands ({brands.length})</h2>
            <form onSubmit={handleAddBrand} className="flex gap-2">
              <input
                type="text"
                placeholder="Brand name"
                value={newBrandName}
                onChange={(e) => setNewBrandName(e.target.value)}
                className="flex-1 px-3 py-2 text-sm border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Code"
                maxLength={6}
                value={newBrandCode}
                onChange={(e) => setNewBrandCode(e.target.value.toUpperCase())}
                className="w-24 px-3 py-2 text-sm font-mono border border-neutral-300 focus:border-[#FF6B00] focus:outline-none uppercase"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-neutral-950 text-white text-xs font-semibold hover:bg-[#FF6B00] cursor-pointer"
              >
                Add
              </button>
            </form>
            <ul className="divide-y divide-neutral-100 text-sm">
              {brands.map((b) => (
                <li key={b.id} className="py-2.5 flex justify-between">
                  <span className="font-medium text-neutral-900">{b.name}</span>
                  <span className="font-mono text-xs text-neutral-500">{b.code}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-6">
            <div className="border border-neutral-200 p-6 space-y-5">
              <h2 className="font-display text-lg font-bold text-neutral-950">
                Categories ({categories.length})
              </h2>
              <form onSubmit={handleAddCategory} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Department name"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-neutral-950 text-white text-xs font-semibold hover:bg-[#FF6B00] cursor-pointer"
                >
                  Add
                </button>
              </form>
              <ul className="divide-y divide-neutral-100 text-sm">
                {categories.map((c) => (
                  <li key={c.id} className="py-2.5 flex justify-between">
                    <span className="font-medium text-neutral-900">{c.name}</span>
                    <span className="font-mono text-xs text-neutral-500">{c.slug}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-neutral-200 bg-neutral-50 p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-sm font-bold text-neutral-950">
                  Sync Starter Catalog to Firestore
                </h3>
                <p className="text-xs text-neutral-600 mt-0.5">
                  Push all 18 hardware products, brands, and banners to your live Firestore database.
                </p>
              </div>
              <button
                type="button"
                disabled={syncingSeed}
                onClick={() => void handleSyncSeed()}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-neutral-950 text-white text-xs font-semibold hover:bg-[#FF6B00] disabled:opacity-60 cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>{syncingSeed ? 'Syncing...' : 'Sync Seed Catalog'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ORDERS */}
      {activeTab === 'orders' && (
        <div className="py-8">
          {loadingOrders ? (
            <p className="text-sm text-neutral-500">Loading orders...</p>
          ) : orders.length === 0 ? (
            <div className="border border-neutral-200 p-10 text-center text-sm text-neutral-500">
              No customer orders have been placed yet.
            </div>
          ) : (
            <div className="overflow-x-auto border border-neutral-200">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-600">
                    <th className="py-3 px-4">Order ID</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Items</th>
                    <th className="py-3 px-4">GST</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td className="py-3 px-4 font-mono text-xs font-semibold">{order.id}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-neutral-950">{order.customerName}</div>
                        <div className="text-xs text-neutral-500 font-mono">{order.customerPhone}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">{order.itemCount}</td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">
                        {formatINR(order.gstTotal)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold tabular-nums">
                        {formatINR(order.grandTotal)}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            void handleOrderStatusChange(
                              order.id,
                              e.target.value as OrderRecord['status']
                            )
                          }
                          className="px-2.5 py-1.5 text-xs border border-neutral-300 bg-white focus:border-[#FF6B00] focus:outline-none"
                        >
                          {(['pending', 'confirmed', 'dispatched', 'delivered', 'cancelled'] as const).map(
                            (st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: INTRO VIDEO SPLASH MANAGER */}
      {activeTab === 'intro' && (
        <div className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSaveIntroSettings}
            className="lg:col-span-7 border border-neutral-200 p-6 space-y-5"
          >
            <div>
              <h2 className="font-display text-xl font-bold text-neutral-950">
                Intro Video Splash Manager
              </h2>
              <p className="text-xs text-neutral-600 mt-1">
                Synced via Firestore <span className="font-mono">storeSettings/introSplash</span> and cached locally. Plays once per browser session (auto-skipped on login and admin routes).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 py-2 border-y border-neutral-100">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-neutral-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={introEnabled}
                  onChange={(e) => setIntroEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#FF6B00]"
                />
                <span>Splash Active</span>
              </label>

              <label className="inline-flex items-center gap-2 text-sm font-medium text-neutral-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={introUseDefaultLogo}
                  onChange={(e) => setIntroUseDefaultLogo(e.target.checked)}
                  className="w-4 h-4 accent-[#FF6B00]"
                />
                <span>Use Branded Logo Splash</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Direct Video URL (MP4 / WebM)
              </label>
              <input
                type="text"
                value={introUrlInput}
                onChange={(e) => setIntroUrlInput(e.target.value)}
                placeholder="https://example.com/intro.mp4 or YOUR_INTRO_VIDEO.mp4"
                className="w-full px-3 py-2.5 text-sm font-mono border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 border border-neutral-300 text-xs font-semibold hover:border-neutral-950 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Upload MP4 / WebM File</span>
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={(e) => void handleIntroVideoFileUpload(e)}
                  className="sr-only"
                />
              </label>
              {introSettings.localVideoName && (
                <span className="text-xs font-mono text-neutral-600">
                  Loaded: {introSettings.localVideoName}
                </span>
              )}
            </div>

            <div>
              <span className="block text-xs font-semibold text-neutral-700 mb-2">
                Mobile Video Framing
              </span>
              <div className="grid grid-cols-2 gap-2 max-w-xs">
                <button
                  type="button"
                  onClick={() => setIntroMobileFit('contain')}
                  className={`py-2 px-3 text-xs font-semibold border cursor-pointer ${
                    introMobileFit === 'contain'
                      ? 'border-[#FF6B00] bg-orange-50 text-neutral-950'
                      : 'border-neutral-300 text-neutral-600'
                  }`}
                >
                  Contain
                </button>
                <button
                  type="button"
                  onClick={() => setIntroMobileFit('cover')}
                  className={`py-2 px-3 text-xs font-semibold border cursor-pointer ${
                    introMobileFit === 'cover'
                      ? 'border-[#FF6B00] bg-orange-50 text-neutral-950'
                      : 'border-neutral-300 text-neutral-600'
                  }`}
                >
                  Cover
                </button>
              </div>
            </div>

            <div className="pt-3 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={savingIntro}
                className="px-5 py-2.5 bg-[#FF6B00] text-white text-sm font-semibold hover:bg-[#E55F00] disabled:opacity-60 cursor-pointer"
              >
                {savingIntro ? 'Saving...' : 'Save Splash Settings'}
              </button>
              <button
                type="button"
                onClick={triggerIntroPreview}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-neutral-950 text-white text-sm font-semibold hover:bg-neutral-800 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Preview 3s Intro Now</span>
              </button>
              <button
                type="button"
                onClick={() => void resetIntroSettings()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-neutral-300 text-xs font-semibold text-neutral-700 hover:border-neutral-950 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Default Logo</span>
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 border border-neutral-200 bg-[#0A0A0A] text-white p-6 flex flex-col justify-between gap-4">
            <div>
              <h3 className="font-display text-sm font-bold text-white">Active Behavior</h3>
              <ul className="mt-3 space-y-2 text-xs text-neutral-300 leading-relaxed">
                <li>• Auto-closes on video end OR strict 3.2-second fallback timer.</li>
                <li>• Smooth 0.4s opacity fade-out above the pre-loaded product catalog.</li>
                <li>• Local uploaded MP4/WebM files stay persisted in IndexedDB to stay under Firestore&apos;s 1MB document limit.</li>
                <li>• Current framing: <span className="font-mono text-[#FF6B00]">{introMobileFit}</span></li>
              </ul>
            </div>

            {localIntroVideoUrl && !introUseDefaultLogo && (
              <div className="border border-neutral-800 bg-black aspect-video overflow-hidden">
                <video
                  src={localIntroVideoUrl}
                  muted
                  playsInline
                  controls
                  className={`w-full h-full ${introMobileFit === 'cover' ? 'object-cover' : 'object-contain'}`}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Strictly guarded Thermal Label Modal inside verified AdminDashboardPage */}
      {verifiedAdmin && labelProduct && (
        <ThermalLabelModal product={labelProduct} onClose={() => setLabelProduct(null)} />
      )}
    </div>
  );
};

export default AdminDashboardPage;
