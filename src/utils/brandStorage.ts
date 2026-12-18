import {
  DEFAULT_BRAND_SETTINGS,
  type BrandSettings,
  type ThemeMode,
} from '../types/studio';

const SETTINGS_KEY = 'steller_studio_brand_settings_v1';
const THEME_KEY = 'stellar_studio_theme_v1';
const DB_NAME = 'steller_studio_media_db';
const STORE_NAME = 'brand_assets';
const OUTRO_ASSET_KEY = 'brand_outro_video';
const LOGO_ASSET_KEY = 'brand_logo_image';
const BG_MUSIC_ASSET_KEY = 'brand_bg_music_audio';

export function loadThemeMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveThemeMode(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function loadBrandSettings(): BrandSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_BRAND_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<BrandSettings>;
    const merged: BrandSettings = { ...DEFAULT_BRAND_SETTINGS, ...parsed };
    // Auto-migrate legacy spelling to official Stellar Exam Prep brand name/tagline
    if (merged.brandName === 'Steller Exam Prep') {
      merged.brandName = DEFAULT_BRAND_SETTINGS.brandName;
    }
    if (merged.brandTagline === 'SSC · Banking · Railway · UP State') {
      merged.brandTagline = DEFAULT_BRAND_SETTINGS.brandTagline;
    }
    return merged;
  } catch {
    return { ...DEFAULT_BRAND_SETTINGS };
  }
}

export function saveBrandSettings(settings: BrandSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

function openMediaDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putBlobAsset(key: string, file: Blob): Promise<void> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(file, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function getBlobAsset(key: string): Promise<Blob | null> {
  try {
    const db = await openMediaDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as Blob) || null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return null;
  }
}

async function deleteBlobAsset(key: string): Promise<void> {
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // ignore
  }
}

export async function saveOutroVideoFile(file: File): Promise<void> {
  await putBlobAsset(OUTRO_ASSET_KEY, file);
}

export async function loadOutroVideoBlob(): Promise<Blob | null> {
  return getBlobAsset(OUTRO_ASSET_KEY);
}

export async function clearOutroVideoFile(): Promise<void> {
  await deleteBlobAsset(OUTRO_ASSET_KEY);
}

export async function saveLogoImageFile(file: File): Promise<void> {
  await putBlobAsset(LOGO_ASSET_KEY, file);
}

export async function loadLogoImageBlob(): Promise<Blob | null> {
  return getBlobAsset(LOGO_ASSET_KEY);
}

export async function clearLogoImageFile(): Promise<void> {
  await deleteBlobAsset(LOGO_ASSET_KEY);
}

export async function saveBgMusicFile(file: File): Promise<void> {
  await putBlobAsset(BG_MUSIC_ASSET_KEY, file);
}

export async function loadBgMusicBlob(): Promise<Blob | null> {
  return getBlobAsset(BG_MUSIC_ASSET_KEY);
}

export async function clearBgMusicFile(): Promise<void> {
  await deleteBlobAsset(BG_MUSIC_ASSET_KEY);
}
