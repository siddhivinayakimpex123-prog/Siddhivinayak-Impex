/**
 * Compresses uploaded product/banner images into lightweight WebP (with JPEG fallback)
 * targeting ~30KB–65KB for fast mobile rendering and compact Firestore documents.
 */

export interface CompressedImageResult {
  dataUrl: string;
  mimeType: string;
  bytes: number;
  width: number;
  height: number;
}

const TARGET_MAX_BYTES = 65 * 1024;
const HARD_MAX_BYTES = 110 * 1024; // stays below Firestore 120000-char rule limit

function estimateDataUrlBytes(dataUrl: string): number {
  const base64Index = dataUrl.indexOf(',');
  const base64 = base64Index >= 0 ? dataUrl.slice(base64Index + 1) : dataUrl;
  return Math.ceil((base64.length * 3) / 4);
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

function supportsWebP(): boolean {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 4;
    return canvas.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    return false;
  }
}

export async function compressImageFile(
  file: File,
  maxWidth = 800,
  maxHeight = 600
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPEG, PNG, or WebP).');
  }

  const img = await loadImageElement(file);
  const ratio = Math.min(maxWidth / img.naturalWidth, maxHeight / img.naturalHeight, 1);
  let targetW = Math.max(120, Math.round(img.naturalWidth * ratio));
  let targetH = Math.max(90, Math.round(img.naturalHeight * ratio));

  const mimeType = supportsWebP() ? 'image/webp' : 'image/jpeg';
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas compression is unavailable in this browser.');
  }

  let bestUrl = '';
  let bestBytes = Infinity;

  for (let step = 0; step < 4; step++) {
    canvas.width = targetW;
    canvas.height = targetH;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const quality of [0.8, 0.68, 0.56, 0.44, 0.34]) {
      const candidate = canvas.toDataURL(mimeType, quality);
      const bytes = estimateDataUrlBytes(candidate);
      if (bytes < bestBytes) {
        bestUrl = candidate;
        bestBytes = bytes;
      }
      if (bytes <= TARGET_MAX_BYTES) {
        return { dataUrl: candidate, mimeType, bytes, width: targetW, height: targetH };
      }
    }

    targetW = Math.max(320, Math.round(targetW * 0.78));
    targetH = Math.max(240, Math.round(targetH * 0.78));
  }

  if (bestBytes > HARD_MAX_BYTES) {
    // One last compact pass using JPEG
    canvas.width = 480;
    canvas.height = 360;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 480, 360);
    ctx.drawImage(img, 0, 0, 480, 360);
    const compact = canvas.toDataURL('image/jpeg', 0.42);
    return {
      dataUrl: compact,
      mimeType: 'image/jpeg',
      bytes: estimateDataUrlBytes(compact),
      width: 480,
      height: 360,
    };
  }

  return { dataUrl: bestUrl, mimeType, bytes: bestBytes, width: targetW, height: targetH };
}
