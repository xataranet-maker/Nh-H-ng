import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { ShareDiscountConfig } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getPublicShareOrigin } from './staffQr';

export const SHARE_DISCOUNT_STORAGE_KEY = 'app_fnb_share_discount_config';
export const SHARE_DISCOUNT_CHANNEL = 'np_fnb_share_discount_sync';
export const SHARE_DISCOUNT_EVENT = 'fnb_share_discount_updated';
const SHARE_DISCOUNT_FIRESTORE_DOC = 'share_discount_config';

export const DEFAULT_SHARE_DISCOUNT_CONFIG: ShareDiscountConfig = {
  enabled: true,
  discountPerShare: 10000,
  maxSharesPerOrder: 3,
  promoTitle: 'Chia sẻ trang QUỲNH TEA lên Mạng Xã Hội',
  shareMessage:
    'Đồ uống ngon & không gian cực chill tại QUỲNH TEA! Đặt món ngay để nhận ưu đãi giảm giá trực tiếp vào hóa đơn.',
};

export function normalizeShareDiscountConfig(
  raw?: Partial<ShareDiscountConfig> | null
): ShareDiscountConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_SHARE_DISCOUNT_CONFIG;
  const enabled = typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_SHARE_DISCOUNT_CONFIG.enabled;
  const discountPerShare =
    typeof raw.discountPerShare === 'number' && Number.isFinite(raw.discountPerShare)
      ? Math.max(0, Math.min(10_000_000, Math.round(raw.discountPerShare)))
      : DEFAULT_SHARE_DISCOUNT_CONFIG.discountPerShare;
  const maxSharesPerOrder =
    typeof raw.maxSharesPerOrder === 'number' && Number.isFinite(raw.maxSharesPerOrder)
      ? Math.max(0, Math.min(20, Math.floor(raw.maxSharesPerOrder)))
      : DEFAULT_SHARE_DISCOUNT_CONFIG.maxSharesPerOrder;
  const promoTitle =
    String(raw.promoTitle || '').trim().slice(0, 120) ||
    DEFAULT_SHARE_DISCOUNT_CONFIG.promoTitle;
  const shareMessage =
    String(raw.shareMessage || '').trim().slice(0, 260) ||
    DEFAULT_SHARE_DISCOUNT_CONFIG.shareMessage;
  return {
    enabled,
    discountPerShare,
    maxSharesPerOrder,
    promoTitle,
    shareMessage,
  };
}

export function loadShareDiscountConfig(): ShareDiscountConfig {
  if (typeof window === 'undefined') return DEFAULT_SHARE_DISCOUNT_CONFIG;
  try {
    const raw = localStorage.getItem(SHARE_DISCOUNT_STORAGE_KEY);
    if (!raw) return DEFAULT_SHARE_DISCOUNT_CONFIG;
    return normalizeShareDiscountConfig(JSON.parse(raw) as Partial<ShareDiscountConfig>);
  } catch {
    return DEFAULT_SHARE_DISCOUNT_CONFIG;
  }
}

export function areShareDiscountConfigsEqual(
  a?: Partial<ShareDiscountConfig> | null,
  b?: Partial<ShareDiscountConfig> | null
): boolean {
  if (!a || !b) return a === b;
  return (
    Boolean(a.enabled) === Boolean(b.enabled) &&
    Number(a.discountPerShare || 0) === Number(b.discountPerShare || 0) &&
    Number(a.maxSharesPerOrder || 0) === Number(b.maxSharesPerOrder || 0) &&
    (a.promoTitle || '') === (b.promoTitle || '') &&
    (a.shareMessage || '') === (b.shareMessage || '')
  );
}

function persistLocalShareDiscountConfig(cfg: ShareDiscountConfig) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SHARE_DISCOUNT_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

function broadcastLocalShareDiscountConfig(cfg: ShareDiscountConfig) {
  persistLocalShareDiscountConfig(cfg);
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(SHARE_DISCOUNT_EVENT, { detail: cfg }));
  } catch {
    // ignore event errors
  }
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(SHARE_DISCOUNT_CHANNEL);
      bc.postMessage({ type: 'SYNC_SHARE_DISCOUNT', config: cfg });
      bc.close();
    } catch {
      // ignore broadcast errors
    }
  }
}

export function saveShareDiscountConfig(
  cfg: ShareDiscountConfig,
  options?: { syncFirestore?: boolean; broadcast?: boolean }
): ShareDiscountConfig {
  const normalized = normalizeShareDiscountConfig(cfg);
  if (options?.broadcast === false) {
    persistLocalShareDiscountConfig(normalized);
  } else {
    broadcastLocalShareDiscountConfig(normalized);
  }

  if (options?.syncFirestore) {
    const path = `app_state/${SHARE_DISCOUNT_FIRESTORE_DOC}`;
    void setDoc(doc(db, 'app_state', SHARE_DISCOUNT_FIRESTORE_DOC), {
      config: normalized,
      updatedAt: new Date().toISOString(),
    }).catch((err) => {
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch (structuredErr) {
        console.warn('[Share Discount Firestore sync]', structuredErr);
      }
    });
  }

  return normalized;
}

export function subscribeShareDiscountConfig(
  onUpdate: (cfg: ShareDiscountConfig) => void
): () => void {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === SHARE_DISCOUNT_STORAGE_KEY && e.newValue) {
      try {
        onUpdate(normalizeShareDiscountConfig(JSON.parse(e.newValue) as Partial<ShareDiscountConfig>));
      } catch {
        // ignore
      }
    }
  };

  const handleCustom = (e: Event) => {
    const detail = (e as CustomEvent<ShareDiscountConfig | undefined>).detail;
    if (detail && typeof detail === 'object') {
      onUpdate(normalizeShareDiscountConfig(detail));
    }
  };

  let bc: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel(SHARE_DISCOUNT_CHANNEL);
      bc.onmessage = (ev) => {
        if (ev.data?.type === 'SYNC_SHARE_DISCOUNT' && ev.data.config) {
          onUpdate(normalizeShareDiscountConfig(ev.data.config as Partial<ShareDiscountConfig>));
        }
      };
    } catch {
      bc = null;
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
    window.addEventListener(SHARE_DISCOUNT_EVENT, handleCustom);
  }

  const path = `app_state/${SHARE_DISCOUNT_FIRESTORE_DOC}`;
  const unsubFirestore = onSnapshot(
    doc(db, 'app_state', SHARE_DISCOUNT_FIRESTORE_DOC),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (data?.config && typeof data.config === 'object') {
        const remoteCfg = normalizeShareDiscountConfig(
          data.config as Partial<ShareDiscountConfig>
        );
        persistLocalShareDiscountConfig(remoteCfg);
        onUpdate(remoteCfg);
      }
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (structuredErr) {
        console.warn('[Share Discount Firestore listener]', structuredErr);
      }
    }
  );

  return () => {
    unsubFirestore();
    if (bc) {
      try {
        bc.close();
      } catch {
        // ignore
      }
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(SHARE_DISCOUNT_EVENT, handleCustom);
    }
  };
}

export function useSyncedShareDiscountConfig(
  externalConfig?: ShareDiscountConfig
): ShareDiscountConfig {
  const extNorm = externalConfig ? normalizeShareDiscountConfig(externalConfig) : null;
  const hasExternal = Boolean(extNorm);
  const extEnabled = extNorm?.enabled ?? false;
  const extDiscount = extNorm?.discountPerShare ?? 0;
  const extMaxShares = extNorm?.maxSharesPerOrder ?? 0;
  const extTitle = extNorm?.promoTitle ?? '';
  const extMessage = extNorm?.shareMessage ?? '';

  const stableExternalConfig = useMemo<ShareDiscountConfig | null>(() => {
    if (!hasExternal) return null;
    return {
      enabled: extEnabled,
      discountPerShare: extDiscount,
      maxSharesPerOrder: extMaxShares,
      promoTitle: extTitle,
      shareMessage: extMessage,
    };
  }, [hasExternal, extEnabled, extDiscount, extMaxShares, extTitle, extMessage]);

  const [localConfig, setLocalConfig] = useState<ShareDiscountConfig>(
    () => stableExternalConfig || loadShareDiscountConfig()
  );

  useEffect(() => {
    if (!stableExternalConfig) return;
    setLocalConfig((prev) =>
      areShareDiscountConfigsEqual(prev, stableExternalConfig) ? prev : stableExternalConfig
    );
  }, [stableExternalConfig]);

  useEffect(() => {
    return subscribeShareDiscountConfig((cfg) => {
      setLocalConfig((prev) => (areShareDiscountConfigsEqual(prev, cfg) ? prev : cfg));
    });
  }, []);

  return stableExternalConfig || localConfig;
}

export function getShareableMenuUrl(tableId?: string): string {
  const origin = getPublicShareOrigin();
  const cleanTable = tableId && tableId !== 'TAKEAWAY' && tableId !== 'DELIVERY' ? tableId : '';
  return cleanTable ? `${origin}?menu=1&table=${encodeURIComponent(cleanTable)}` : `${origin}?menu=1`;
}

export function buildSocialShareUrl(
  platform: 'facebook' | 'zalo' | 'telegram' | 'threads',
  targetUrl: string,
  shareText: string
): string {
  const encodedUrl = encodeURIComponent(targetUrl);
  const encodedText = encodeURIComponent(shareText);
  switch (platform) {
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`;
    case 'zalo':
      return `https://zalo.me/share?url=${encodedUrl}`;
    case 'telegram':
      return `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`;
    case 'threads':
      return `https://www.threads.net/intent/post?text=${encodeURIComponent(
        `${shareText} ${targetUrl}`
      )}`;
  }
}
