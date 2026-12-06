import { StaffRecord, UserAccount, UserRole } from '../types';
import { QRCODE_STATION_ACCOUNT } from './qrLogin';
import { PAYMENT_STATION_ACCOUNT } from './paymentStation';
import { DEFAULT_STORE_DEPARTMENT } from './departments';
import { normalizePhoneUsername } from './storeLocation';

const ACTIVE_SESSION_STORAGE_KEY = 'quynhtea_active_session_v1';
const ACTIVE_ROUTE_STORAGE_KEY = 'quynhtea_active_route_v1';
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 ngày

interface StoredSessionPayload {
  version: 1;
  username: string;
  role: UserRole;
  fullName?: string;
  employeeId?: string;
  department?: string;
  phone?: string;
  address?: string;
  lat?: number;
  lng?: number;
  locationNote?: string;
  locationUpdatedAt?: string;
  createdAt?: string;
  savedAt: number;
}

export interface StoredRoutePayload {
  tabId: string;
  itemId: string;
  tableId?: string;
  updatedAt: number;
}

const VALID_ROLES: ReadonlySet<UserRole> = new Set([
  'admin',
  'store_manager',
  'hr',
  'report_viewer',
  'view_all',
  'user',
  'staff',
  'guest',
  'customer',
  'qrcode',
  'security',
  'delivery',
  'payment_kiosk',
]);

export function sanitizeSessionUser(user: UserAccount): UserAccount {
  // Never store plaintext password or passwordHash inside persisted session storage
  const { password: _pwd, passwordHash: _hash, ...safeFields } = user;
  return { ...safeFields };
}

export function saveActiveSession(user: UserAccount | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!user || !user.username || !VALID_ROLES.has(user.role)) {
      window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      return;
    }
    const safeUser = sanitizeSessionUser(user);
    const payload: StoredSessionPayload = {
      version: 1,
      username: safeUser.username,
      role: safeUser.role,
      fullName: safeUser.fullName,
      employeeId: safeUser.employeeId,
      department: safeUser.department,
      phone: safeUser.phone,
      address: safeUser.address,
      lat: safeUser.lat,
      lng: safeUser.lng,
      locationNote: safeUser.locationNote,
      locationUpdatedAt: safeUser.locationUpdatedAt,
      createdAt: safeUser.createdAt,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function clearActiveSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
    window.localStorage.removeItem(ACTIVE_ROUTE_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function saveActiveRouteState(
  tabId: string,
  itemId: string,
  tableId?: string
): void {
  if (typeof window === 'undefined') return;
  try {
    if (!tabId || !itemId) return;
    const payload: StoredRoutePayload = {
      tabId,
      itemId,
      tableId,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(ACTIVE_ROUTE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedRouteState(): StoredRoutePayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_ROUTE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredRoutePayload>;
    if (!parsed || typeof parsed.tabId !== 'string' || typeof parsed.itemId !== 'string') {
      return null;
    }
    if (
      typeof parsed.updatedAt === 'number' &&
      Date.now() - parsed.updatedAt > SESSION_MAX_AGE_MS
    ) {
      return null;
    }
    return {
      tabId: parsed.tabId,
      itemId: parsed.itemId,
      tableId: typeof parsed.tableId === 'string' ? parsed.tableId : undefined,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function resolveRestoredSessionUser(
  userAccounts: UserAccount[],
  allStaff: StaffRecord[]
): UserAccount | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSessionPayload>;
    if (
      !parsed ||
      parsed.version !== 1 ||
      typeof parsed.username !== 'string' ||
      !parsed.username.trim() ||
      !parsed.role ||
      !VALID_ROLES.has(parsed.role)
    ) {
      window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      return null;
    }

    if (
      typeof parsed.savedAt !== 'number' ||
      !Number.isFinite(parsed.savedAt) ||
      Date.now() - parsed.savedAt > SESSION_MAX_AGE_MS
    ) {
      window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      return null;
    }

    const unameLower = parsed.username.trim().toLowerCase();

    if (parsed.role === 'qrcode') {
      return sanitizeSessionUser(QRCODE_STATION_ACCOUNT);
    }

    if (parsed.role === 'payment_kiosk') {
      return sanitizeSessionUser(PAYMENT_STATION_ACCOUNT);
    }

    if (parsed.role === 'staff') {
      const empKey = (parsed.employeeId || parsed.username).trim().toLowerCase();
      const matchedStaff = allStaff.find(
        (s) => (s.employeeId || '').trim().toLowerCase() === empKey
      );
      if (matchedStaff) {
        return {
          username: matchedStaff.employeeId,
          fullName: matchedStaff.fullName,
          role: 'staff',
          employeeId: matchedStaff.employeeId,
          department: matchedStaff.department || DEFAULT_STORE_DEPARTMENT,
        };
      }
      const matchedStaffUser = userAccounts.find(
        (u) =>
          (u.username || '').trim().toLowerCase() === unameLower &&
          u.role === 'staff'
      );
      if (matchedStaffUser) return sanitizeSessionUser(matchedStaffUser);
    }

    if (parsed.role === 'customer') {
      const normPhone = normalizePhoneUsername(parsed.phone || parsed.username);
      const matchedCustomer = userAccounts.find(
        (u) =>
          u.role === 'customer' &&
          ((u.username || '').trim().toLowerCase() === unameLower ||
            (normPhone.length >= 9 &&
              normalizePhoneUsername(u.phone || u.username) === normPhone))
      );
      if (matchedCustomer) return sanitizeSessionUser(matchedCustomer);
    }

    const matchedAccount = userAccounts.find(
      (u) => (u.username || '').trim().toLowerCase() === unameLower
    );
    if (matchedAccount) {
      return sanitizeSessionUser(matchedAccount);
    }

    // Fallback for offline/pre-sync known session payload (stripped of secrets)
    return {
      username: parsed.username.trim(),
      role: parsed.role,
      fullName: parsed.fullName || parsed.username.trim(),
      employeeId: parsed.employeeId,
      department: parsed.department,
      phone: parsed.phone,
      address: parsed.address,
      lat: parsed.lat,
      lng: parsed.lng,
      locationNote: parsed.locationNote,
      locationUpdatedAt: parsed.locationUpdatedAt,
      createdAt: parsed.createdAt,
    };
  } catch {
    return null;
  }
}
