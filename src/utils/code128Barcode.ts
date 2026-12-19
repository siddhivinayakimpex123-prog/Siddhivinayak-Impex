/**
 * Pure TypeScript ISO/IEC 15417 Code-128B Vector Barcode Encoder
 * Generates crisp black-and-white SVG path data ideal for 203/300 DPI TSC TE/TP thermal printers.
 */

// Standard ISO/IEC 15417 module width patterns (indices 0..106)
// Each entry encodes 6 alternating bar/space widths summing to 11 modules (STOP = 13 modules)
const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', // 0-9
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', // 10-19
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', // 20-29
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', // 30-39
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', // 40-49
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', // 50-59
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', // 60-69
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', // 70-79
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', // 80-89
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', // 90-99
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112', // 100-106 (104=Start B, 106=Stop)
];

const START_CODE_B = 104;
const STOP_CODE = 106;

export interface EncodedBarcode {
  value: string;
  totalModules: number;
  bars: Array<{ x: number; width: number }>;
  quietZone: number;
  viewBoxWidth: number;
}

/**
 * Strips non-Code128B printable ASCII characters (32..126) and caps length safely.
 */
export function sanitizeBarcodeText(input: string): string {
  const cleaned = input
    .toUpperCase()
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
  return cleaned.slice(0, 48) || 'SVI-0001';
}

/**
 * Encodes a string into Code-128B SVG bar rectangles with modulo-103 checksum.
 */
export function encodeCode128B(rawValue: string, quietZone = 8): EncodedBarcode {
  const value = sanitizeBarcodeText(rawValue);
  const symbols: number[] = [START_CODE_B];
  let checksum = START_CODE_B;

  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i) - 32;
    const symbol = code >= 0 && code <= 94 ? code : 0; // fallback to space
    symbols.push(symbol);
    checksum += symbol * (i + 1);
  }

  symbols.push(checksum % 103);
  symbols.push(STOP_CODE);

  const bars: Array<{ x: number; width: number }> = [];
  let cursor = quietZone;

  for (const sym of symbols) {
    const pattern = CODE128_PATTERNS[sym];
    for (let j = 0; j < pattern.length; j++) {
      const width = Number(pattern[j]);
      const isBar = j % 2 === 0;
      if (isBar) {
        bars.push({ x: cursor, width });
      }
      cursor += width;
    }
  }

  const totalModules = cursor - quietZone;
  return {
    value,
    totalModules,
    bars,
    quietZone,
    viewBoxWidth: totalModules + quietZone * 2,
  };
}

/**
 * Generates an uppercase alphanumeric SKU code automatically when a product lacks one.
 * Format: SVI-<CAT>-<BRAND>-<HASH4>
 */
export function generateProductSku(
  name: string,
  brandName?: string,
  categoryName?: string,
  suffixSeed?: string
): string {
  const cleanCode = (str: string | undefined, len: number, fallback: string) => {
    const stripped = (str ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return (stripped.slice(0, len) || fallback).padEnd(Math.min(len, 2), 'X');
  };

  const catPart = cleanCode(categoryName, 3, 'HRD');
  const brandPart = cleanCode(brandName, 3, 'SVI');
  const source = `${name}|${brandName ?? ''}|${suffixSeed ?? Date.now().toString(36)}`;

  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code4 = (Math.abs(hash) % 1679616).toString(36).toUpperCase().padStart(4, '0').slice(0, 4);
  return `SVI-${catPart}-${brandPart}-${code4}`;
}
