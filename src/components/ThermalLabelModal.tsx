import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Printer, RefreshCw, X } from 'lucide-react';
import type { Product } from '../types/store';
import { encodeCode128B, generateProductSku, sanitizeBarcodeText } from '../utils/code128Barcode';
import { formatINR } from '../utils/formatters';

interface ThermalLabelModalProps {
  product: Product;
  onClose: () => void;
}

type LabelPreset = '50x25_1up' | '38x25_2up';

interface QrMatrix {
  size: number;
  pathD: string;
}

function buildQrSvgPath(text: string): QrMatrix {
  try {
    const qr = QRCode.create(text || 'SVI-LABEL', { errorCorrectionLevel: 'M' });
    const { size, data } = qr.modules;
    let d = '';
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (data[y * size + x]) {
          d += `M${x},${y}h1v1h-1z`;
        }
      }
    }
    return { size, pathD: d };
  } catch {
    return { size: 1, pathD: '' };
  }
}

interface LabelStickerProps {
  preset: LabelPreset;
  brandName: string;
  productName: string;
  variantLabel: string;
  sku: string;
  mrp: number;
  wholesaleRate: number;
  showMrp: boolean;
  showWholesale: boolean;
  showBrand: boolean;
  showBarcode: boolean;
  showQr: boolean;
  barcode: ReturnType<typeof encodeCode128B>;
  qrMatrix: QrMatrix;
  forPrint?: boolean;
}

/**
 * Pure #000000 ink on #FFFFFF background thermal sticker layout.
 * Zero grays, gradients, or orange colors for sharp TSC TE/TP thermal printheads.
 */
const ThermalSticker: React.FC<LabelStickerProps> = ({
  preset,
  brandName,
  productName,
  variantLabel,
  sku,
  mrp,
  wholesaleRate,
  showMrp,
  showWholesale,
  showBrand,
  showBarcode,
  showQr,
  barcode,
  qrMatrix,
  forPrint = false,
}) => {
  const isCompact = preset === '38x25_2up';

  const dimensions: React.CSSProperties = forPrint
    ? isCompact
      ? { width: '38mm', height: '25mm', padding: '1.2mm 1.4mm' }
      : { width: '50mm', height: '25mm', padding: '1.4mm 1.8mm' }
    : isCompact
      ? { width: '228px', height: '150px', padding: '8px 9px' }
      : { width: '300px', height: '150px', padding: '9px 11px' };

  const titleText = variantLabel ? `${productName} (${variantLabel})` : productName;

  return (
    <div
      style={{
        ...dimensions,
        backgroundColor: '#FFFFFF',
        color: '#000000',
        border: forPrint ? 'none' : '1px solid #000000',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        fontFamily: '"Plus Jakarta Sans", Arial, sans-serif',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      {/* Store header + optional brand tag */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #000000',
          paddingBottom: forPrint ? '0.5mm' : '2px',
          gap: '4px',
        }}
      >
        <span
          style={{
            fontSize: forPrint ? (isCompact ? '4.8pt' : '5.5pt') : isCompact ? '7.5px' : '9px',
            fontWeight: 800,
            letterSpacing: '0.02em',
            lineHeight: 1.05,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            color: '#000000',
          }}
        >
          SRI SIDDHI VINAYAK IMPEX
        </span>
        {showBrand && brandName && (
          <span
            style={{
              fontSize: forPrint ? (isCompact ? '4.4pt' : '5pt') : isCompact ? '7px' : '8px',
              fontWeight: 700,
              border: '0.7px solid #000000',
              padding: forPrint ? '0.15mm 0.8mm' : '0 3px',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              color: '#000000',
            }}
          >
            {brandName.toUpperCase().slice(0, 12)}
          </span>
        )}
      </div>

      {/* Product title + size/finish + price row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: forPrint ? '1mm' : '6px',
          marginTop: forPrint ? '0.5mm' : '3px',
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: forPrint ? (isCompact ? '5.4pt' : '6.4pt') : isCompact ? '8.5px' : '10.5px',
              fontWeight: 700,
              lineHeight: 1.15,
              maxHeight: forPrint ? '5.2mm' : '26px',
              overflow: 'hidden',
              color: '#000000',
            }}
          >
            {titleText}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              flexWrap: 'wrap',
              gap: forPrint ? '1.6mm' : '8px',
              marginTop: forPrint ? '0.4mm' : '2px',
            }}
          >
            {showMrp && (
              <span
                style={{
                  fontSize: forPrint ? (isCompact ? '6pt' : '7pt') : isCompact ? '9.5px' : '11.5px',
                  fontWeight: 800,
                  fontFamily: '"IBM Plex Mono", monospace',
                  color: '#000000',
                }}
              >
                MRP {formatINR(mrp)}
              </span>
            )}
            {showWholesale && wholesaleRate > 0 && (
              <span
                style={{
                  fontSize: forPrint ? (isCompact ? '5pt' : '5.8pt') : isCompact ? '8px' : '9.5px',
                  fontWeight: 700,
                  fontFamily: '"IBM Plex Mono", monospace',
                  color: '#000000',
                }}
              >
                W/S {formatINR(wholesaleRate)}
              </span>
            )}
          </div>
        </div>

        {/* Optional scannable QR code SVG */}
        {showQr && qrMatrix.pathD && (
          <svg
            width={forPrint ? (isCompact ? '9.5mm' : '11mm') : isCompact ? 42 : 48}
            height={forPrint ? (isCompact ? '9.5mm' : '11mm') : isCompact ? 42 : 48}
            viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
            shapeRendering="crispEdges"
            style={{ flexShrink: 0, display: 'block', backgroundColor: '#FFFFFF' }}
          >
            <rect width={qrMatrix.size} height={qrMatrix.size} fill="#FFFFFF" />
            <path d={qrMatrix.pathD} fill="#000000" />
          </svg>
        )}
      </div>

      {/* Code-128B vector barcode + human-readable SKU */}
      {showBarcode ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            marginTop: 'auto',
            paddingTop: forPrint ? '0.4mm' : '2px',
          }}
        >
          <svg
            width="100%"
            height={forPrint ? (isCompact ? '6.6mm' : '7.4mm') : isCompact ? 34 : 38}
            viewBox={`0 0 ${barcode.viewBoxWidth} 32`}
            preserveAspectRatio="none"
            shapeRendering="crispEdges"
            style={{ display: 'block', backgroundColor: '#FFFFFF' }}
          >
            <rect width={barcode.viewBoxWidth} height={32} fill="#FFFFFF" />
            {barcode.bars.map((bar, idx) => (
              <rect key={idx} x={bar.x} y={0} width={bar.width} height={32} fill="#000000" />
            ))}
          </svg>
          <span
            style={{
              fontSize: forPrint ? (isCompact ? '5pt' : '5.8pt') : isCompact ? '8px' : '9.5px',
              fontFamily: '"IBM Plex Mono", monospace',
              fontWeight: 700,
              letterSpacing: '0.06em',
              lineHeight: 1,
              marginTop: forPrint ? '0.35mm' : '2px',
              color: '#000000',
            }}
          >
            {sku}
          </span>
        </div>
      ) : (
        <div
          style={{
            marginTop: 'auto',
            textAlign: 'center',
            fontSize: forPrint ? '5.8pt' : '9.5px',
            fontFamily: '"IBM Plex Mono", monospace',
            fontWeight: 700,
            color: '#000000',
          }}
        >
          SKU: {sku}
        </div>
      )}
    </div>
  );
};

export const ThermalLabelModal: React.FC<ThermalLabelModalProps> = ({ product, onClose }) => {
  const variants = product.variants ?? [];
  const [preset, setPreset] = useState<LabelPreset>('50x25_1up');
  const [selectedVariantIdx, setSelectedVariantIdx] = useState<number>(0);

  const activeVariant = variants[selectedVariantIdx];
  const initialSku = useMemo(() => {
    if (product.sku && product.sku.trim().length >= 2) {
      return activeVariant
        ? sanitizeBarcodeText(`${product.sku}-${activeVariant.skuSuffix}`)
        : sanitizeBarcodeText(product.sku);
    }
    return generateProductSku(product.name, product.brandName, product.categoryName, product.id);
  }, [product, activeVariant]);

  const [skuOverride, setSkuOverride] = useState(initialSku);
  const [wholesaleInput, setWholesaleInput] = useState<string>(
    String(activeVariant?.wholesaleRate ?? product.wholesaleRate ?? Math.round((activeVariant?.price ?? product.price) * 0.85))
  );
  const [copies, setCopies] = useState<number>(1);

  const [showMrp, setShowMrp] = useState(true);
  const [showWholesale, setShowWholesale] = useState(false);
  const [showBrand, setShowBrand] = useState(true);
  const [showBarcode, setShowBarcode] = useState(true);
  const [showQr, setShowQr] = useState(true);

  useEffect(() => {
    setSkuOverride(initialSku);
    setWholesaleInput(
      String(
        activeVariant?.wholesaleRate ??
          product.wholesaleRate ??
          Math.round((activeVariant?.price ?? product.price) * 0.85)
      )
    );
  }, [initialSku, activeVariant, product.wholesaleRate, product.price]);

  const safeCopies = Math.max(1, Math.min(500, Math.round(Number(copies) || 1)));
  const cleanSku = sanitizeBarcodeText(skuOverride);
  const activeMrp = activeVariant?.mrp ?? product.mrp;
  const activeWholesale = Math.max(0, Number(wholesaleInput) || 0);

  const barcode = useMemo(() => encodeCode128B(cleanSku), [cleanSku]);
  const qrPayload = useMemo(
    () =>
      `SVI|SKU:${cleanSku}|${product.name.slice(0, 32)}|MRP:${activeMrp}${
        showWholesale && activeWholesale > 0 ? `|WS:${activeWholesale}` : ''
      }`,
    [cleanSku, product.name, activeMrp, showWholesale, activeWholesale]
  );
  const qrMatrix = useMemo(() => buildQrSvgPath(qrPayload), [qrPayload]);

  // Ensure #svi-thermal-print-root exists on document.body & inject exact dynamic @page size
  const [printRoot, setPrintRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let el = document.getElementById('svi-thermal-print-root');
    if (!el) {
      el = document.createElement('div');
      el.id = 'svi-thermal-print-root';
      document.body.appendChild(el);
    }
    setPrintRoot(el);

    const styleId = 'svi-dynamic-page-size';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent =
      preset === '38x25_2up'
        ? '@media print { @page { size: 78mm 25mm; margin: 0; } }'
        : '@media print { @page { size: 50mm 25mm; margin: 0; } }';

    return () => {
      if (styleEl) styleEl.textContent = '';
    };
  }, [preset]);

  const handlePrintNow = () => {
    window.print();
  };

  // Build print pages (1-up: 1 sticker per page; 2-up: 2 stickers per 78mm x 25mm row)
  const stickerProps: Omit<LabelStickerProps, 'forPrint'> = {
    preset,
    brandName: product.brandName,
    productName: product.name,
    variantLabel: activeVariant?.label || '',
    sku: cleanSku,
    mrp: activeMrp,
    wholesaleRate: activeWholesale,
    showMrp,
    showWholesale,
    showBrand,
    showBarcode,
    showQr,
    barcode,
    qrMatrix,
  };

  const printPages = useMemo(() => {
    if (preset === '50x25_1up') {
      return Array.from({ length: safeCopies }).map((_, i) => (
        <div
          key={i}
          className="svi-print-page"
          style={{ width: '50mm', height: '25mm', backgroundColor: '#FFFFFF' }}
        >
          <ThermalSticker {...stickerProps} forPrint />
        </div>
      ));
    }

    const rowCount = Math.ceil(safeCopies / 2);
    return Array.from({ length: rowCount }).map((_, rowIdx) => {
      const hasSecond = rowIdx * 2 + 1 < safeCopies;
      return (
        <div
          key={rowIdx}
          className="svi-print-page"
          style={{
            width: '78mm',
            height: '25mm',
            gap: '2mm',
            backgroundColor: '#FFFFFF',
          }}
        >
          <ThermalSticker {...stickerProps} forPrint />
          {hasSecond ? (
            <ThermalSticker {...stickerProps} forPrint />
          ) : (
            <div style={{ width: '38mm', height: '25mm', backgroundColor: '#FFFFFF' }} />
          )}
        </div>
      );
    });
  }, [preset, safeCopies, stickerProps]);

  return (
    <>
      <div className="fixed inset-0 z-[100] bg-black/65 flex items-center justify-center p-4">
        <div
          role="dialog"
          aria-label="Thermal barcode and QR label printer"
          className="bg-white w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col border border-neutral-900 shadow-2xl"
        >
          {/* Header */}
          <div className="px-6 py-4 bg-[#0A0A0A] text-white flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight">
                Thermal Barcode / QR Label Printer
              </h2>
              <p className="text-xs text-neutral-400">
                TSC TE / TP Series · Pure #000000 vector output on #FFFFFF thermal stock
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
              aria-label="Close label printer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
            {/* Controls Column */}
            <div className="lg:col-span-6 p-6 border-b lg:border-b-0 lg:border-r border-neutral-200 space-y-5">
              {/* Preset Selector */}
              <div>
                <span className="block text-xs font-semibold text-neutral-800 mb-2">
                  Label Roll Preset
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPreset('50x25_1up')}
                    className={`p-3 text-left border transition-colors cursor-pointer ${
                      preset === '50x25_1up'
                        ? 'border-[#FF6B00] bg-orange-50'
                        : 'border-neutral-300 hover:border-neutral-900'
                    }`}
                  >
                    <div className="text-xs font-bold text-neutral-950 font-mono">50mm × 25mm</div>
                    <div className="text-[11px] text-neutral-600 mt-0.5">1-up standard box sticker</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreset('38x25_2up')}
                    className={`p-3 text-left border transition-colors cursor-pointer ${
                      preset === '38x25_2up'
                        ? 'border-[#FF6B00] bg-orange-50'
                        : 'border-neutral-300 hover:border-neutral-900'
                    }`}
                  >
                    <div className="text-xs font-bold text-neutral-950 font-mono">38mm × 25mm</div>
                    <div className="text-[11px] text-neutral-600 mt-0.5">2-up roll (78mm × 25mm row)</div>
                  </button>
                </div>
              </div>

              {/* Variant Selector */}
              {variants.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
                    Variant (Size / Finish)
                  </label>
                  <select
                    value={selectedVariantIdx}
                    onChange={(e) => setSelectedVariantIdx(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 bg-white focus:border-[#FF6B00] focus:outline-none"
                  >
                    {variants.map((v, idx) => (
                      <option key={v.id} value={idx}>
                        {v.label} — MRP {formatINR(v.mrp)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* SKU Override + Auto-Generate */}
              <div>
                <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
                  SKU / Code-128 Barcode Value
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={skuOverride}
                    onChange={(e) => setSkuOverride(e.target.value.toUpperCase())}
                    maxLength={48}
                    className="flex-1 px-3 py-2 text-sm font-mono border border-neutral-300 focus:border-[#FF6B00] focus:outline-none uppercase"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSkuOverride(
                        generateProductSku(product.name, product.brandName, product.categoryName)
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 border border-neutral-300 text-xs font-semibold hover:border-neutral-950 whitespace-nowrap cursor-pointer"
                    title="Auto-generate alphanumeric SKU"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Auto SKU</span>
                  </button>
                </div>
              </div>

              {/* Wholesale Rate & Copies */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
                    Wholesale / Box Rate (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={wholesaleInput}
                    onChange={(e) => setWholesaleInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-800 mb-1.5">
                    Copies (1–500)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={copies}
                    onChange={(e) => setCopies(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-neutral-300 focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-neutral-500">Quick copies:</span>
                {[1, 10, 20, 50].map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => setCopies(qty)}
                    className={`px-3 py-1 text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                      safeCopies === qty
                        ? 'border-neutral-950 bg-neutral-950 text-white'
                        : 'border-neutral-300 text-neutral-700 hover:border-neutral-950'
                    }`}
                  >
                    {qty}
                  </button>
                ))}
              </div>

              {/* Visibility Toggles */}
              <div className="pt-2 border-t border-neutral-200">
                <span className="block text-xs font-semibold text-neutral-800 mb-2.5">
                  Label Fields
                </span>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {[
                    { label: 'Show MRP', checked: showMrp, set: setShowMrp },
                    { label: 'Show Wholesale Rate', checked: showWholesale, set: setShowWholesale },
                    { label: 'Show Brand Name', checked: showBrand, set: setShowBrand },
                    { label: 'Code-128 Barcode', checked: showBarcode, set: setShowBarcode },
                    { label: 'Scannable QR Code', checked: showQr, set: setShowQr },
                  ].map((toggle) => (
                    <label
                      key={toggle.label}
                      className="flex items-center gap-2 cursor-pointer select-none text-neutral-800"
                    >
                      <input
                        type="checkbox"
                        checked={toggle.checked}
                        onChange={(e) => toggle.set(e.target.checked)}
                        className="w-4 h-4 accent-[#FF6B00]"
                      />
                      <span>{toggle.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Pure Black-and-White Preview Column */}
            <div className="lg:col-span-6 p-6 bg-neutral-100 flex flex-col items-center justify-center gap-5">
              <div className="text-center">
                <p className="text-xs font-mono font-semibold text-neutral-700 uppercase">
                  {preset === '38x25_2up'
                    ? '2-Up Row Preview (78mm × 25mm)'
                    : 'Single Sticker Preview (50mm × 25mm)'}
                </p>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  Scaled up for inspection · Prints at 1:1 physical mm size
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 overflow-x-auto max-w-full py-2">
                {preset === '38x25_2up' ? (
                  <>
                    <ThermalSticker {...stickerProps} />
                    <ThermalSticker {...stickerProps} />
                  </>
                ) : (
                  <ThermalSticker {...stickerProps} />
                )}
              </div>

              <p className="text-xs text-neutral-600 font-mono tabular-nums">
                Print queue: {safeCopies} {safeCopies === 1 ? 'label' : 'labels'}
                {preset === '38x25_2up' ? ` (${Math.ceil(safeCopies / 2)} dual rows)` : ''}
              </p>
            </div>
          </div>

          {/* Footer Action Bar */}
          <div className="px-6 py-4 border-t border-neutral-200 bg-white flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-neutral-500">
              In the browser print dialog, set Margins to <strong>None</strong> and Scale to{' '}
              <strong>100%</strong>.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 border border-neutral-300 text-sm font-semibold text-neutral-800 hover:border-neutral-950 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePrintNow}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF6B00] text-white text-sm font-semibold hover:bg-[#E55F00] transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Now</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated print portal appended directly to document.body */}
      {printRoot ? createPortal(printPages, printRoot) : null}
    </>
  );
};
