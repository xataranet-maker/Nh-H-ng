import { FnbStoreLocationConfig } from '../types';
import { resolveApiUrl } from './apiBase';

export const STORE_LOCATION_STORAGE_KEY = 'app_fnb_store_location';

export const DEFAULT_STORE_LOCATION: FnbStoreLocationConfig = {
  storeName: 'Lá & Cà Phê · Bistro, Tea & Cafe',
  address: '1 Tràng Tiền, Hoàn Kiếm, Hà Nội',
  phone: '0901 234 567',
  lat: 21.0245,
  lng: 105.8576,
};

export function normalizeStoreLocationConfig(
  raw?: Partial<FnbStoreLocationConfig> | null
): FnbStoreLocationConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_STORE_LOCATION;
  const storeName = String(raw.storeName || '').trim() || DEFAULT_STORE_LOCATION.storeName;
  const address = String(raw.address || '').trim() || DEFAULT_STORE_LOCATION.address;
  const phone = String(raw.phone || '').trim() || DEFAULT_STORE_LOCATION.phone;
  const lat =
    typeof raw.lat === 'number' && Number.isFinite(raw.lat) && raw.lat >= -90 && raw.lat <= 90
      ? raw.lat
      : DEFAULT_STORE_LOCATION.lat;
  const lng =
    typeof raw.lng === 'number' && Number.isFinite(raw.lng) && raw.lng >= -180 && raw.lng <= 180
      ? raw.lng
      : DEFAULT_STORE_LOCATION.lng;
  return { storeName, address, phone, lat, lng };
}

export function loadStoreLocationConfig(): FnbStoreLocationConfig {
  try {
    const raw = localStorage.getItem(STORE_LOCATION_STORAGE_KEY);
    if (!raw) return DEFAULT_STORE_LOCATION;
    return normalizeStoreLocationConfig(JSON.parse(raw) as Partial<FnbStoreLocationConfig>);
  } catch {
    return DEFAULT_STORE_LOCATION;
  }
}

export function saveStoreLocationConfig(cfg: FnbStoreLocationConfig): void {
  try {
    localStorage.setItem(
      STORE_LOCATION_STORAGE_KEY,
      JSON.stringify(normalizeStoreLocationConfig(cfg))
    );
  } catch {
    // ignore storage errors
  }
}

export function normalizePhoneUsername(rawPhone: string): string {
  const digits = String(rawPhone || '').replace(/[^\d+]/g, '').trim();
  if (digits.startsWith('+84')) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('84') && digits.length >= 10) {
    return `0${digits.slice(2)}`;
  }
  return digits.replace(/\D/g, '');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

async function hashPbkdf2Client(password: string, saltHex?: string): Promise<string> {
  const saltBytes = saltHex
    ? hexToBytes(saltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const usedSaltHex = bytesToHex(saltBytes);
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBuffer = new Uint8Array(saltBytes).buffer;
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return `pbkdf2:${usedSaltHex}:${bytesToHex(new Uint8Array(derivedBits))}`;
}

export async function hashCustomerPassword(password: string): Promise<string> {
  try {
    const res = await fetch(resolveApiUrl('/api/customer-auth'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'HASH', password }),
    });
    if (res.ok) {
      const data = (await res.json()) as { success?: boolean; passwordHash?: string };
      if (data.success && data.passwordHash) {
        return data.passwordHash;
      }
    }
  } catch {
    // Fallback to browser Web Crypto PBKDF2 when backend API is unavailable
  }
  return hashPbkdf2Client(password);
}

export async function verifyCustomerPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  if (!storedHash) return false;
  if (storedHash.startsWith('pbkdf2:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const candidate = await hashPbkdf2Client(password, parts[1]);
    return candidate === storedHash;
  }
  try {
    const res = await fetch(resolveApiUrl('/api/customer-auth'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'VERIFY', password, passwordHash: storedHash }),
    });
    if (res.ok) {
      const data = (await res.json()) as { success?: boolean; valid?: boolean };
      return Boolean(data.success && data.valid);
    }
  } catch {
    return false;
  }
  return false;
}
