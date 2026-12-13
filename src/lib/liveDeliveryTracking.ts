import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  FnbDeliveryStatus,
  FnbOrderRecord,
  FnbOrderStatus,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

export const LIVE_DELIVERY_STORAGE_KEY = 'quynhtea_fnb_live_delivery_v1';
export const DRIVER_PROFILE_STORAGE_KEY = 'quynhtea_delivery_driver_profile_v1';
export const LIVE_DELIVERY_CHANNEL = 'quynhtea_fnb_live_delivery_channel';
export const LIVE_DELIVERY_EVENT = 'quynhtea_fnb_live_delivery_updated';
const LIVE_DELIVERY_FIRESTORE_DOC = 'fnb_live_delivery';

export interface LiveDriverBeacon {
  driverName?: string;
  driverPhone?: string;
  lat: number;
  lng: number;
  accuracy?: number;
  updatedAt: string;
  updatedAtMs: number;
}

export interface LiveOrderTrackingPatch {
  id: string;
  status: FnbOrderStatus;
  deliveryStatus?: FnbDeliveryStatus;
  kitchenAcceptedAt?: string;
  customerPhone?: string;
  customerLat?: number;
  customerLng?: number;
  deliveryDriverName?: string;
  deliveryDriverPhone?: string;
  deliveryDriverLat?: number;
  deliveryDriverLng?: number;
  deliveryDriverAccuracy?: number;
  deliveryDriverUpdatedAt?: string;
  deliveryDriverUpdatedAtMs?: number;
  deliveryDistanceKm?: number;
  deliveryDurationMinutes?: number;
  deliveryRouteSummary?: string;
  paidAt?: string;
  updatedAtMs: number;
}

export interface LiveDeliverySnapshot {
  globalDriver?: LiveDriverBeacon;
  patches: Record<string, LiveOrderTrackingPatch>;
  recentOrders: FnbOrderRecord[];
  updatedAtMs: number;
}

export interface SavedDriverProfile {
  driverName: string;
  driverPhone: string;
}

const VALID_ORDER_STATUS: ReadonlySet<FnbOrderStatus> = new Set([
  'PENDING',
  'PREPARING',
  'READY',
  'SERVED',
  'PAID',
  'CANCELLED',
]);

const VALID_DELIVERY_STATUS: ReadonlySet<FnbDeliveryStatus> = new Set([
  'WAIT_CONFIRM',
  'PREPARING',
  'DELIVERING',
  'DELIVERED',
  'CANCELLED',
]);

export function sanitizeDialablePhone(raw?: string | null): string {
  const input = String(raw || '').trim();
  if (!input) return '';
  const hasLeadingPlus = input.startsWith('+');
  const digits = input.replace(/\D/g, '');
  if (digits.length < 6 || digits.length > 15) return '';
  return hasLeadingPlus ? `+${digits}` : digits;
}

export function buildTelHref(raw?: string | null): string | null {
  const clean = sanitizeDialablePhone(raw);
  if (!clean || !/^\+?\d{6,15}$/.test(clean)) return null;
  return `tel:${clean}`;
}

export function loadSavedDriverProfile(): SavedDriverProfile {
  if (typeof window === 'undefined') {
    return { driverName: '', driverPhone: '' };
  }
  try {
    const raw = window.localStorage.getItem(DRIVER_PROFILE_STORAGE_KEY);
    if (!raw) return { driverName: '', driverPhone: '' };
    const parsed = JSON.parse(raw) as Partial<SavedDriverProfile>;
    return {
      driverName: typeof parsed.driverName === 'string' ? parsed.driverName : '',
      driverPhone: typeof parsed.driverPhone === 'string' ? parsed.driverPhone : '',
    };
  } catch {
    return { driverName: '', driverPhone: '' };
  }
}

export function saveDriverProfile(profile: Partial<SavedDriverProfile>): SavedDriverProfile {
  const current = loadSavedDriverProfile();
  const next: SavedDriverProfile = {
    driverName:
      profile.driverName !== undefined ? String(profile.driverName).trim() : current.driverName,
    driverPhone:
      profile.driverPhone !== undefined ? String(profile.driverPhone).trim() : current.driverPhone,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DRIVER_PROFILE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const sLat = Math.sin(dLat / 2);
  const sLng = Math.sin(dLng / 2);
  const h =
    sLat * sLat + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * sLng * sLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function resolveEffectiveDeliveryStatus(order: FnbOrderRecord): FnbDeliveryStatus {
  if (order.deliveryStatus && VALID_DELIVERY_STATUS.has(order.deliveryStatus)) {
    return order.deliveryStatus;
  }
  if (order.status === 'CANCELLED') return 'CANCELLED';
  if (order.status === 'SERVED') return 'DELIVERED';
  if (order.status === 'READY') return 'DELIVERING';
  if (order.status === 'PREPARING') return 'PREPARING';
  return 'WAIT_CONFIRM';
}

export function getKitchenAcceptanceMeta(order: FnbOrderRecord): {
  accepted: boolean;
  label: string;
  shortLabel: string;
  detail: string;
  badgeClass: string;
} {
  if (order.status === 'CANCELLED' || order.deliveryStatus === 'CANCELLED') {
    return {
      accepted: false,
      label: 'Đơn đã hủy',
      shortLabel: 'Đã hủy',
      detail: 'Đơn hàng này đã được hủy.',
      badgeClass: 'bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-500/40',
    };
  }
  if (
    order.status === 'PAID' ||
    order.status === 'SERVED' ||
    order.deliveryStatus === 'DELIVERED'
  ) {
    return {
      accepted: true,
      label: 'Bếp đã hoàn tất món',
      shortLabel: 'Đã hoàn tất',
      detail: 'Bếp & Quầy Bar đã hoàn tất đơn hàng.',
      badgeClass: 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40',
    };
  }
  if (order.deliveryStatus === 'DELIVERING') {
    return {
      accepted: true,
      label: 'Bếp đã làm xong · Shipper đang giao',
      shortLabel: 'Đang giao hàng',
      detail: 'Bếp đã bàn giao món cho nhân viên giao hàng.',
      badgeClass: 'bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-500/40',
    };
  }
  if (order.status === 'READY') {
    return {
      accepted: true,
      label: 'Bếp đã làm xong · Sẵn sàng giao',
      shortLabel: 'Bếp làm xong',
      detail: 'Món đã pha chế xong, chờ tài xế xuất phát hoặc lên bàn.',
      badgeClass: 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40',
    };
  }
  if (order.status === 'PREPARING' || order.deliveryStatus === 'PREPARING') {
    return {
      accepted: true,
      label: 'Bếp đã tiếp nhận · Đang pha chế/nấu',
      shortLabel: 'Bếp đã nhận',
      detail: order.kitchenAcceptedAt
        ? `Bếp đã tiếp nhận lúc ${order.kitchenAcceptedAt} và đang chế biến.`
        : 'Bếp & Barista đã tiếp nhận đơn và đang chế biến.',
      badgeClass: 'bg-sky-50 dark:bg-cyan-500/20 text-sky-700 dark:text-cyan-300 border-sky-300 dark:border-cyan-500/40',
    };
  }
  return {
    accepted: false,
    label: 'Chưa tiếp nhận · Đang chờ Bếp/Bar',
    shortLabel: 'Chờ bếp nhận',
    detail: 'Đơn đã gửi lên hệ thống, đang chờ nhân viên Bếp bấm tiếp nhận.',
    badgeClass: 'bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-500/40',
  };
}

function isValidCoord(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    typeof lng === 'number' &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

function sanitizeOrderForRealtime(order: FnbOrderRecord): FnbOrderRecord {
  const safeItems = (Array.isArray(order.items) ? order.items : []).slice(0, 60).map((it) => ({
    id: String(it.id || ''),
    menuItemId: String(it.menuItemId || ''),
    name: String(it.name || '').slice(0, 120),
    category: it.category,
    quantity: Math.max(1, Number(it.quantity) || 1),
    unitPrice: Math.max(0, Number(it.unitPrice) || 0),
    ...(it.size ? { size: it.size } : {}),
    ...(it.sugar ? { sugar: String(it.sugar).slice(0, 32) } : {}),
    ...(it.ice ? { ice: String(it.ice).slice(0, 32) } : {}),
    ...(it.note ? { note: String(it.note).slice(0, 160) } : {}),
  }));

  return stripUndefined({
    id: String(order.id),
    orderNumber: String(order.orderNumber || ''),
    tableId: String(order.tableId || ''),
    tableName: String(order.tableName || ''),
    assignedStaffId: order.assignedStaffId,
    assignedStaffName: order.assignedStaffName,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerUsername: order.customerUsername,
    customerAddress: order.customerAddress,
    customerLat: isValidCoord(order.customerLat, order.customerLng) ? order.customerLat : undefined,
    customerLng: isValidCoord(order.customerLat, order.customerLng) ? order.customerLng : undefined,
    orderType: order.orderType,
    items: safeItems,
    subtotal: Number(order.subtotal) || 0,
    discount: Number(order.discount) || 0,
    shareCount: order.shareCount,
    shareDiscountAmount: order.shareDiscountAmount,
    total: Number(order.total) || 0,
    status: VALID_ORDER_STATUS.has(order.status) ? order.status : 'PENDING',
    deliveryStatus: order.deliveryStatus,
    deliveryDistanceKm: order.deliveryDistanceKm,
    deliveryDurationMinutes: order.deliveryDurationMinutes,
    deliveryRouteSummary: order.deliveryRouteSummary,
    deliveryDriverName: order.deliveryDriverName,
    deliveryDriverPhone: order.deliveryDriverPhone,
    deliveryDriverLat: isValidCoord(order.deliveryDriverLat, order.deliveryDriverLng)
      ? order.deliveryDriverLat
      : undefined,
    deliveryDriverLng: isValidCoord(order.deliveryDriverLat, order.deliveryDriverLng)
      ? order.deliveryDriverLng
      : undefined,
    deliveryDriverAccuracy: order.deliveryDriverAccuracy,
    deliveryDriverUpdatedAt: order.deliveryDriverUpdatedAt,
    deliveryDriverUpdatedAtMs: order.deliveryDriverUpdatedAtMs,
    kitchenAcceptedAt: order.kitchenAcceptedAt,
    paymentMethod: order.paymentMethod,
    createdAt: String(order.createdAt || ''),
    paidAt: order.paidAt,
    note: order.note ? String(order.note).slice(0, 240) : undefined,
  }) as unknown as FnbOrderRecord;
}

export function loadLocalLiveDeliverySnapshot(): LiveDeliverySnapshot {
  if (typeof window === 'undefined') {
    return { patches: {}, recentOrders: [], updatedAtMs: 0 };
  }
  try {
    const raw = window.localStorage.getItem(LIVE_DELIVERY_STORAGE_KEY);
    if (!raw) return { patches: {}, recentOrders: [], updatedAtMs: 0 };
    const parsed = JSON.parse(raw) as Partial<LiveDeliverySnapshot>;
    return {
      globalDriver:
        parsed.globalDriver && isValidCoord(parsed.globalDriver.lat, parsed.globalDriver.lng)
          ? parsed.globalDriver
          : undefined,
      patches:
        parsed.patches && typeof parsed.patches === 'object'
          ? (parsed.patches as Record<string, LiveOrderTrackingPatch>)
          : {},
      recentOrders: Array.isArray(parsed.recentOrders)
        ? (parsed.recentOrders as FnbOrderRecord[])
        : [],
      updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : 0,
    };
  } catch {
    return { patches: {}, recentOrders: [], updatedAtMs: 0 };
  }
}

function broadcastLocalLiveDelivery(
  snapshot: LiveDeliverySnapshot,
  emitEvent = true
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LIVE_DELIVERY_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }

  if (emitEvent) {
    try {
      window.dispatchEvent(new CustomEvent(LIVE_DELIVERY_EVENT, { detail: snapshot }));
    } catch {
      // ignore event errors
    }
  }

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(LIVE_DELIVERY_CHANNEL);
      bc.postMessage({ type: 'SYNC_LIVE_DELIVERY', snapshot });
      bc.close();
    } catch {
      // ignore broadcast errors
    }
  }
}

function logLiveDeliveryWarning(error: unknown, op: OperationType, path: string) {
  try {
    handleFirestoreError(error, op, path);
  } catch (structuredErr) {
    console.warn('[Live Delivery Firestore sync]', structuredErr);
  }
}

function buildPatchFromOrder(order: FnbOrderRecord, updatedAtMs: number): LiveOrderTrackingPatch {
  return stripUndefined({
    id: order.id,
    status: order.status,
    deliveryStatus: order.deliveryStatus,
    kitchenAcceptedAt: order.kitchenAcceptedAt,
    customerPhone: order.customerPhone,
    customerLat: isValidCoord(order.customerLat, order.customerLng) ? order.customerLat : undefined,
    customerLng: isValidCoord(order.customerLat, order.customerLng) ? order.customerLng : undefined,
    deliveryDriverName: order.deliveryDriverName,
    deliveryDriverPhone: order.deliveryDriverPhone,
    deliveryDriverLat: isValidCoord(order.deliveryDriverLat, order.deliveryDriverLng)
      ? order.deliveryDriverLat
      : undefined,
    deliveryDriverLng: isValidCoord(order.deliveryDriverLat, order.deliveryDriverLng)
      ? order.deliveryDriverLng
      : undefined,
    deliveryDriverAccuracy: order.deliveryDriverAccuracy,
    deliveryDriverUpdatedAt: order.deliveryDriverUpdatedAt,
    deliveryDriverUpdatedAtMs: order.deliveryDriverUpdatedAtMs,
    deliveryDistanceKm: order.deliveryDistanceKm,
    deliveryDurationMinutes: order.deliveryDurationMinutes,
    deliveryRouteSummary: order.deliveryRouteSummary,
    paidAt: order.paidAt,
    updatedAtMs,
  }) as unknown as LiveOrderTrackingPatch;
}

let lastFirestoreWriteAtMs = 0;
let lastFirestoreBeaconCoords: { lat: number; lng: number } | null = null;

export async function publishLiveDeliverySnapshot(params: {
  orders?: FnbOrderRecord[];
  globalDriver?: LiveDriverBeacon;
  immediate?: boolean;
}): Promise<void> {
  const prev = loadLocalLiveDeliverySnapshot();
  const nowMs = Date.now();
  const nextPatches: Record<string, LiveOrderTrackingPatch> = { ...prev.patches };
  let nextRecentOrders = [...prev.recentOrders];

  if (Array.isArray(params.orders)) {
    const activeAndRecent = params.orders.slice(0, 24).map(sanitizeOrderForRealtime);
    nextRecentOrders = activeAndRecent;
    activeAndRecent.forEach((ord) => {
      nextPatches[ord.id] = buildPatchFromOrder(ord, nowMs);
    });
    // Trim patch map to keep Firestore document compact
    const keys = Object.keys(nextPatches);
    if (keys.length > 40) {
      keys
        .sort((a, b) => (nextPatches[a]?.updatedAtMs || 0) - (nextPatches[b]?.updatedAtMs || 0))
        .slice(0, keys.length - 40)
        .forEach((k) => delete nextPatches[k]);
    }
  }

  const nextGlobalDriver =
    params.globalDriver && isValidCoord(params.globalDriver.lat, params.globalDriver.lng)
      ? (stripUndefined(params.globalDriver as unknown as Record<string, unknown>) as unknown as LiveDriverBeacon)
      : prev.globalDriver;

  const snapshot: LiveDeliverySnapshot = stripUndefined({
    globalDriver: nextGlobalDriver,
    patches: nextPatches,
    recentOrders: nextRecentOrders,
    updatedAtMs: nowMs,
  }) as unknown as LiveDeliverySnapshot;

  broadcastLocalLiveDelivery(snapshot);

  // Throttle high-frequency GPS writes to Firestore (>= 3s & >= 8m unless immediate status/phone update)
  if (!params.immediate && params.globalDriver) {
    const elapsed = nowMs - lastFirestoreWriteAtMs;
    const movedKm = lastFirestoreBeaconCoords
      ? haversineKm(
          lastFirestoreBeaconCoords.lat,
          lastFirestoreBeaconCoords.lng,
          params.globalDriver.lat,
          params.globalDriver.lng
        )
      : 999;
    if (elapsed < 3000 || (elapsed < 12000 && movedKm < 0.008)) {
      return;
    }
  }

  lastFirestoreWriteAtMs = nowMs;
  if (nextGlobalDriver) {
    lastFirestoreBeaconCoords = { lat: nextGlobalDriver.lat, lng: nextGlobalDriver.lng };
  }

  const path = `app_state/${LIVE_DELIVERY_FIRESTORE_DOC}`;
  try {
    await setDoc(doc(db, 'app_state', LIVE_DELIVERY_FIRESTORE_DOC), {
      ...snapshot,
      updatedAt: new Date(nowMs).toISOString(),
    });
  } catch (err) {
    logLiveDeliveryWarning(err, OperationType.WRITE, path);
  }
}

export function subscribeLiveDeliverySnapshot(
  onUpdate: (snapshot: LiveDeliverySnapshot) => void
): () => void {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === LIVE_DELIVERY_STORAGE_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue) as LiveDeliverySnapshot;
        if (parsed && typeof parsed === 'object') {
          onUpdate({
            globalDriver: parsed.globalDriver,
            patches: parsed.patches || {},
            recentOrders: Array.isArray(parsed.recentOrders) ? parsed.recentOrders : [],
            updatedAtMs: parsed.updatedAtMs || 0,
          });
        }
      } catch {
        // ignore parse error
      }
    }
  };

  const handleCustomEvent = (e: Event) => {
    const detail = (e as CustomEvent<LiveDeliverySnapshot | undefined>).detail;
    if (detail && typeof detail === 'object') {
      onUpdate(detail);
    }
  };

  let bc: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel(LIVE_DELIVERY_CHANNEL);
      bc.onmessage = (ev) => {
        if (ev.data?.type === 'SYNC_LIVE_DELIVERY' && ev.data.snapshot) {
          onUpdate(ev.data.snapshot as LiveDeliverySnapshot);
        }
      };
    } catch {
      bc = null;
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
    window.addEventListener(LIVE_DELIVERY_EVENT, handleCustomEvent);
  }

  const path = `app_state/${LIVE_DELIVERY_FIRESTORE_DOC}`;
  const unsubFirestore = onSnapshot(
    doc(db, 'app_state', LIVE_DELIVERY_FIRESTORE_DOC),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Partial<LiveDeliverySnapshot> | undefined;
      if (!data) return;
      const normalized: LiveDeliverySnapshot = {
        globalDriver:
          data.globalDriver && isValidCoord(data.globalDriver.lat, data.globalDriver.lng)
            ? data.globalDriver
            : undefined,
        patches:
          data.patches && typeof data.patches === 'object'
            ? (data.patches as Record<string, LiveOrderTrackingPatch>)
            : {},
        recentOrders: Array.isArray(data.recentOrders)
          ? (data.recentOrders as FnbOrderRecord[])
          : [],
        updatedAtMs: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : Date.now(),
      };
      broadcastLocalLiveDelivery(normalized, false);
      onUpdate(normalized);
    },
    (err) => {
      logLiveDeliveryWarning(err, OperationType.GET, path);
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
      window.removeEventListener(LIVE_DELIVERY_EVENT, handleCustomEvent);
    }
  };
}

export function mergeLiveSnapshotIntoOrders(
  localOrders: FnbOrderRecord[],
  snapshot: LiveDeliverySnapshot
): FnbOrderRecord[] {
  const localIds = new Set(localOrders.map((o) => o.id));
  const mergedExisting = localOrders.map((ord) => {
    const patch = snapshot.patches?.[ord.id];
    const remoteFull = snapshot.recentOrders?.find((r) => r.id === ord.id);
    if (!patch && !remoteFull) return ord;

    const remoteUpdatedMs = patch?.deliveryDriverUpdatedAtMs ?? remoteFull?.deliveryDriverUpdatedAtMs ?? 0;
    const localUpdatedMs = ord.deliveryDriverUpdatedAtMs ?? 0;
    const useRemoteDriverGps =
      remoteUpdatedMs >= localUpdatedMs &&
      isValidCoord(
        patch?.deliveryDriverLat ?? remoteFull?.deliveryDriverLat,
        patch?.deliveryDriverLng ?? remoteFull?.deliveryDriverLng
      );

    return {
      ...ord,
      status: patch?.status || remoteFull?.status || ord.status,
      deliveryStatus: patch?.deliveryStatus || remoteFull?.deliveryStatus || ord.deliveryStatus,
      kitchenAcceptedAt:
        patch?.kitchenAcceptedAt || remoteFull?.kitchenAcceptedAt || ord.kitchenAcceptedAt,
      customerPhone: patch?.customerPhone ?? remoteFull?.customerPhone ?? ord.customerPhone,
      customerLat: patch?.customerLat ?? remoteFull?.customerLat ?? ord.customerLat,
      customerLng: patch?.customerLng ?? remoteFull?.customerLng ?? ord.customerLng,
      deliveryDriverName:
        patch?.deliveryDriverName ?? remoteFull?.deliveryDriverName ?? ord.deliveryDriverName,
      deliveryDriverPhone:
        patch?.deliveryDriverPhone ?? remoteFull?.deliveryDriverPhone ?? ord.deliveryDriverPhone,
      deliveryDistanceKm:
        patch?.deliveryDistanceKm ?? remoteFull?.deliveryDistanceKm ?? ord.deliveryDistanceKm,
      deliveryDurationMinutes:
        patch?.deliveryDurationMinutes ??
        remoteFull?.deliveryDurationMinutes ??
        ord.deliveryDurationMinutes,
      deliveryRouteSummary:
        patch?.deliveryRouteSummary ?? remoteFull?.deliveryRouteSummary ?? ord.deliveryRouteSummary,
      paidAt: patch?.paidAt ?? remoteFull?.paidAt ?? ord.paidAt,
      ...(useRemoteDriverGps
        ? {
            deliveryDriverLat: patch?.deliveryDriverLat ?? remoteFull?.deliveryDriverLat,
            deliveryDriverLng: patch?.deliveryDriverLng ?? remoteFull?.deliveryDriverLng,
            deliveryDriverAccuracy:
              patch?.deliveryDriverAccuracy ?? remoteFull?.deliveryDriverAccuracy,
            deliveryDriverUpdatedAt:
              patch?.deliveryDriverUpdatedAt ?? remoteFull?.deliveryDriverUpdatedAt,
            deliveryDriverUpdatedAtMs: remoteUpdatedMs,
          }
        : {}),
    };
  });

  // Also prepend any brand-new orders created on another device
  const brandNewRemote = (snapshot.recentOrders || []).filter((r) => r.id && !localIds.has(r.id));
  if (brandNewRemote.length === 0) return mergedExisting;
  return [...brandNewRemote, ...mergedExisting];
}
