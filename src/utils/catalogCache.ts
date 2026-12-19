import type { CatalogSnapshot, IntroSplashSettings, Product } from '../types/store';

const SESSION_CACHE_KEY = 'svi_catalog_snapshot_v1';
const LOCAL_CACHE_KEY = 'svi_catalog_snapshot_v1';
const INTRO_SETTINGS_KEY = 'svi_intro_splash_settings_v1';
const SEED_FLAG_KEY = 'svi_catalog_seeded_v1';

const IDB_NAME = 'svi_hardware_store_db';
const IDB_VERSION = 1;
const IDB_CATALOG_STORE = 'catalog';
const IDB_VIDEO_STORE = 'videos';

function openStoreDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_CATALOG_STORE)) {
          db.createObjectStore(IDB_CATALOG_STORE);
        }
        if (!db.objectStoreNames.contains(IDB_VIDEO_STORE)) {
          db.createObjectStore(IDB_VIDEO_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function makeCompactSnapshot(snapshot: CatalogSnapshot): CatalogSnapshot {
  const compactProducts: Product[] = snapshot.products.map((product) => {
    const firstImg = product.imageUrl || product.images?.[0] || '';
    return {
      ...product,
      imageUrl: firstImg,
      images: firstImg ? [firstImg] : [],
    };
  });
  return {
    ...snapshot,
    products: compactProducts,
  };
}

/**
 * Synchronous instant read from sessionStorage -> localStorage for zero-waterfall initial render.
 */
export function readInstantCatalogCache(): CatalogSnapshot | null {
  try {
    const sessionRaw = sessionStorage.getItem(SESSION_CACHE_KEY);
    if (sessionRaw) {
      const parsed = JSON.parse(sessionRaw) as CatalogSnapshot;
      if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }

  try {
    const localRaw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (localRaw) {
      const parsed = JSON.parse(localRaw) as CatalogSnapshot;
      if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }

  return null;
}

/**
 * Saves catalog snapshot to sessionStorage, localStorage (with compact first-image quota fallback),
 * and background IndexedDB.
 */
export function writeCatalogCache(snapshot: CatalogSnapshot): void {
  const payload = JSON.stringify(snapshot);
  try {
    sessionStorage.setItem(SESSION_CACHE_KEY, payload);
  } catch {
    try {
      sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(makeCompactSnapshot(snapshot)));
    } catch {
      // sessionStorage quota full
    }
  }

  try {
    localStorage.setItem(LOCAL_CACHE_KEY, payload);
  } catch {
    // Compact first-image fallback when localStorage quota is tight
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(makeCompactSnapshot(snapshot)));
    } catch {
      // localStorage still tight; IndexedDB below handles full snapshot
    }
  }

  void writeCatalogToIndexedDb(snapshot);
}

export async function writeCatalogToIndexedDb(snapshot: CatalogSnapshot): Promise<void> {
  const db = await openStoreDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_CATALOG_STORE, 'readwrite');
      tx.objectStore(IDB_CATALOG_STORE).put(snapshot, 'latest');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readCatalogFromIndexedDb(): Promise<CatalogSnapshot | null> {
  const db = await openStoreDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_CATALOG_STORE, 'readonly');
      const req = tx.objectStore(IDB_CATALOG_STORE).get('latest');
      req.onsuccess = () => {
        const res = req.result as CatalogSnapshot | undefined;
        resolve(res && Array.isArray(res.products) ? res : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function readIntroSplashCache(): IntroSplashSettings | null {
  try {
    const raw = localStorage.getItem(INTRO_SETTINGS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as IntroSplashSettings;
  } catch {
    return null;
  }
}

export function writeIntroSplashCache(settings: IntroSplashSettings): void {
  try {
    localStorage.setItem(INTRO_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function hasSeededCatalogLocally(): boolean {
  try {
    return localStorage.getItem(SEED_FLAG_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markCatalogSeededLocally(): void {
  try {
    localStorage.setItem(SEED_FLAG_KEY, 'true');
  } catch {
    // ignore
  }
}

/**
 * Stores uploaded intro MP4/WebM video blob in IndexedDB so it never hits Firestore 1MB limit
 * or localStorage quota, and survives page refreshes.
 */
export async function saveLocalIntroVideoBlob(blob: Blob): Promise<void> {
  const db = await openStoreDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_VIDEO_STORE, 'readwrite');
      tx.objectStore(IDB_VIDEO_STORE).put(blob, 'introVideo');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readLocalIntroVideoBlob(): Promise<Blob | null> {
  const db = await openStoreDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_VIDEO_STORE, 'readonly');
      const req = tx.objectStore(IDB_VIDEO_STORE).get('introVideo');
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function clearLocalIntroVideoBlob(): Promise<void> {
  const db = await openStoreDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_VIDEO_STORE, 'readwrite');
      tx.objectStore(IDB_VIDEO_STORE).delete('introVideo');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
