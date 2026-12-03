import { doc, getDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { FnbOrderItem, UserAccount } from '../types';
import { FnbBankConfig, loadFnbBankConfig } from './vietQr';

export const PAYMENT_STATION_COLLECTION = 'payment_sessions';
export const PAYMENT_STATION_DOC_ID = 'active_checkout';
export const PAYMENT_STATION_STORAGE_KEY = 'app_payment_station_active_checkout';
export const PAYMENT_STATION_CHANNEL = 'np_payment_station_sync';
export const PAYMENT_STATION_EVENT = 'payment-station-updated';

export const PAYMENT_STATION_ACCOUNT: UserAccount = {
  username: 'THANHTOAN',
  fullName: 'Trạm Thanh Toán & Hóa Đơn QR',
  role: 'payment_kiosk',
  employeeId: 'THANHTOAN',
  department: 'ALL',
};

export interface PaymentStationItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  size?: string;
  toppings?: Array<{ name: string; price: number }>;
  toppingsText?: string;
  note?: string;
}

export type PaymentStationStatus = 'PENDING_PAYMENT' | 'PAID' | 'CANCELLED';

export interface PaymentStationCheckoutDoc {
  sessionId: string;
  checkoutId: string;
  invoiceNumber: string;
  tableId: string;
  tableName: string;
  zoneLabel: string;
  staffName: string;
  staffId: string;
  customerName: string;
  items: PaymentStationItem[];
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: 'CASH' | 'VIETQR';
  transferMemo: string;
  bankConfig: {
    bankBin: string;
    bankShortName: string;
    accountNumber: string;
    accountName: string;
  };
  status: PaymentStationStatus;
  initiatedBy: string;
  transferRef: string;
  createdAt: string;
  paidAt: string;
  updatedAt: number;
  cashTendered?: number;
  changeAmount?: number;
  cashierName?: string;
}

export function checkIsPaymentStationUrl(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const payParam = (params.get('payment') || '').toLowerCase();
    const modeParam = (params.get('mode') || '').toLowerCase();
    const hash = (window.location.hash || '').toLowerCase();
    return (
      payParam === '1' ||
      payParam === 'true' ||
      modeParam === 'payment' ||
      hash === '#payment'
    );
  } catch {
    return false;
  }
}

export function updatePaymentStationUrl(open: boolean) {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (open) {
      url.searchParams.set('payment', '1');
      url.searchParams.delete('catalog');
      url.searchParams.delete('qrcode');
      url.searchParams.delete('menu');
      url.searchParams.delete('invoice');
    } else {
      url.searchParams.delete('payment');
      if ((url.searchParams.get('mode') || '').toLowerCase() === 'payment') {
        url.searchParams.delete('mode');
      }
      if (url.hash.toLowerCase() === '#payment') {
        url.hash = '';
      }
    }
    window.history.replaceState({}, '', url.toString());
  } catch {
    // ignore URL errors
  }
}

export function getDedicatedPaymentStationUrl(): string {
  if (typeof window === 'undefined') return '?payment=1';
  try {
    const url = new URL(window.location.origin + window.location.pathname);
    url.searchParams.set('payment', '1');
    return url.toString();
  } catch {
    return '?payment=1';
  }
}

function logPaymentFirestoreWarning(error: unknown, op: OperationType, path: string) {
  try {
    handleFirestoreError(error, op, path);
  } catch (structuredErr) {
    console.warn('[Payment Station Firestore channel]', structuredErr);
  }
}

function broadcastLocalPaymentUpdate(payload: PaymentStationCheckoutDoc | null) {
  if (typeof window === 'undefined') return;
  try {
    if (payload) {
      localStorage.setItem(PAYMENT_STATION_STORAGE_KEY, JSON.stringify(payload));
    } else {
      localStorage.removeItem(PAYMENT_STATION_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }

  try {
    window.dispatchEvent(new CustomEvent(PAYMENT_STATION_EVENT, { detail: payload }));
  } catch {
    // ignore event errors
  }

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(PAYMENT_STATION_CHANNEL);
      bc.postMessage({ type: 'SYNC_PAYMENT_CHECKOUT', payload });
      bc.close();
    } catch {
      // ignore broadcast errors
    }
  }
}

export function loadLocalPaymentStationCheckout(): PaymentStationCheckoutDoc | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PAYMENT_STATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PaymentStationCheckoutDoc;
    if (!parsed || typeof parsed !== 'object' || !parsed.checkoutId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function toPaymentStationItems(items: FnbOrderItem[]): PaymentStationItem[] {
  return items.slice(0, 100).map((item, idx) => ({
    id: String(item.id || `item_${idx}`).slice(0, 64),
    name: String(item.name || 'Món đặt').slice(0, 180),
    quantity: Math.max(1, Number(item.quantity) || 1),
    unitPrice: Math.max(0, Number(item.unitPrice) || 0),
    ...(item.size ? { size: String(item.size).slice(0, 32) } : {}),
    ...(item.toppings && item.toppings.length > 0
      ? {
          toppings: item.toppings.map((t) => ({
            name: String(t.name || '').slice(0, 80),
            price: Math.max(0, Number(t.price) || 0),
          })),
          toppingsText: item.toppings
            .map((t) =>
              t.price > 0
                ? `${t.name} (+${Number(t.price).toLocaleString('vi-VN')}đ)`
                : t.name
            )
            .join(', ')
            .slice(0, 180),
        }
      : {}),
    ...(item.note ? { note: String(item.note).slice(0, 180) } : {}),
  }));
}

export async function publishPaymentStationCheckout(input: {
  tableId: string;
  tableName: string;
  zoneLabel?: string;
  staffName?: string;
  staffId?: string;
  customerName?: string;
  invoiceNumber?: string;
  items: FnbOrderItem[];
  subtotal: number;
  discount?: number;
  paymentMethod: 'CASH' | 'VIETQR';
  bankConfig?: FnbBankConfig;
  initiatedBy?: string;
}): Promise<PaymentStationCheckoutDoc> {
  const bankCfg = input.bankConfig || loadFnbBankConfig();
  const subtotal = Math.max(0, Number(input.subtotal) || 0);
  const discount = Math.min(subtotal, Math.max(0, Number(input.discount) || 0));
  const total = Math.max(0, subtotal - discount);
  const now = Date.now();
  const invoiceNumber =
    (input.invoiceNumber || `HD-${String(now).slice(-5)}`).trim().slice(0, 64);
  const transferMemo = `TT ${input.tableName} ${input.staffId || input.tableId}`
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);

  const payload: PaymentStationCheckoutDoc = {
    sessionId: PAYMENT_STATION_DOC_ID,
    checkoutId: `pay_${now}`,
    invoiceNumber,
    tableId: String(input.tableId).slice(0, 64),
    tableName: String(input.tableName).slice(0, 128),
    zoneLabel: String(input.zoneLabel || 'Tại bàn').slice(0, 64),
    staffName: String(input.staffName || '').slice(0, 128),
    staffId: String(input.staffId || '').slice(0, 64),
    customerName: String(input.customerName || input.staffName || 'Khách Tại Bàn').slice(0, 128),
    items: toPaymentStationItems(input.items),
    subtotal,
    discount,
    total,
    paymentMethod: input.paymentMethod,
    transferMemo,
    bankConfig: {
      bankBin: String(bankCfg.bankBin || '970422').slice(0, 16),
      bankShortName: String(bankCfg.bankShortName || 'MB Bank').slice(0, 64),
      accountNumber: String(bankCfg.accountNumber || '').slice(0, 64),
      accountName: String(bankCfg.accountName || '').slice(0, 128),
    },
    status: 'PENDING_PAYMENT',
    initiatedBy: String(input.initiatedBy || 'Admin').slice(0, 128),
    transferRef: '',
    createdAt: new Date(now).toLocaleString('vi-VN'),
    paidAt: '',
    updatedAt: now,
  };

  broadcastLocalPaymentUpdate(payload);

  const firestorePath = `${PAYMENT_STATION_COLLECTION}/${PAYMENT_STATION_DOC_ID}`;
  await setDoc(doc(db, PAYMENT_STATION_COLLECTION, PAYMENT_STATION_DOC_ID), payload).catch(
    (err) => {
      logPaymentFirestoreWarning(err, OperationType.WRITE, firestorePath);
    }
  );

  return payload;
}

export async function markPaymentStationPaid(
  current: PaymentStationCheckoutDoc,
  details: {
    paymentMethod: 'CASH' | 'VIETQR';
    discount?: number;
    transferRef?: string;
    cashTendered?: number;
    changeAmount?: number;
    cashierName?: string;
  }
): Promise<PaymentStationCheckoutDoc> {
  const itemsSubtotal =
    current.items.length > 0
      ? current.items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0)
      : current.subtotal;
  const discount = Math.min(
    itemsSubtotal,
    Math.max(0, details.discount ?? current.discount ?? 0)
  );
  const total = Math.max(0, itemsSubtotal - discount);
  const resolvedCashTendered =
    typeof details.cashTendered === 'number'
      ? Math.max(total, details.cashTendered)
      : total;
  const resolvedChangeAmount =
    typeof details.changeAmount === 'number'
      ? Math.max(0, details.changeAmount)
      : Math.max(0, resolvedCashTendered - total);
  const now = Date.now();
  const paidAt = new Date(now).toLocaleString('vi-VN');
  const transferRef =
    details.transferRef ||
    (details.paymentMethod === 'VIETQR'
      ? `FT${String(now).slice(-8)}`
      : `TM${String(now).slice(-6)}`);

  const updated: PaymentStationCheckoutDoc = {
    ...current,
    subtotal: itemsSubtotal,
    paymentMethod: details.paymentMethod,
    discount,
    total,
    status: 'PAID',
    transferRef: transferRef.slice(0, 64),
    paidAt,
    updatedAt: now,
    cashTendered: resolvedCashTendered,
    changeAmount: resolvedChangeAmount,
    cashierName: details.cashierName || current.cashierName || current.initiatedBy || 'Thu ngân',
  };

  broadcastLocalPaymentUpdate(updated);

  // Sync extra cashTendered/changeAmount/cashierName/transferRef metadata via app_state/payment_station_meta
  await setDoc(doc(db, 'app_state', 'payment_station_meta'), {
    checkoutId: updated.checkoutId,
    cashTendered: resolvedCashTendered,
    changeAmount: resolvedChangeAmount,
    cashierName: updated.cashierName,
    transferRef: updated.transferRef,
    updatedAt: now,
  }).catch(() => {});

  const firestorePath = `${PAYMENT_STATION_COLLECTION}/${PAYMENT_STATION_DOC_ID}`;
  const cleanSessionForFirestore: PaymentStationCheckoutDoc = {
    sessionId: updated.sessionId,
    checkoutId: updated.checkoutId,
    invoiceNumber: updated.invoiceNumber,
    tableId: updated.tableId,
    tableName: updated.tableName,
    zoneLabel: updated.zoneLabel,
    staffName: updated.staffName,
    staffId: updated.staffId,
    customerName: updated.customerName,
    items: updated.items,
    subtotal: updated.subtotal,
    discount: updated.discount,
    total: updated.total,
    paymentMethod: updated.paymentMethod,
    transferMemo: updated.transferMemo,
    bankConfig: updated.bankConfig,
    status: updated.status,
    initiatedBy: updated.initiatedBy,
    transferRef: updated.transferRef,
    createdAt: updated.createdAt,
    paidAt: updated.paidAt,
    updatedAt: updated.updatedAt,
  };

  await updateDoc(doc(db, PAYMENT_STATION_COLLECTION, PAYMENT_STATION_DOC_ID), {
    paymentMethod: updated.paymentMethod,
    discount: updated.discount,
    total: updated.total,
    status: 'PAID',
    transferRef: updated.transferRef,
    paidAt: updated.paidAt,
    updatedAt: updated.updatedAt,
  }).catch(async (err) => {
    logPaymentFirestoreWarning(err, OperationType.UPDATE, firestorePath);
    await setDoc(
      doc(db, PAYMENT_STATION_COLLECTION, PAYMENT_STATION_DOC_ID),
      cleanSessionForFirestore
    ).catch(() => {});
  });

  return updated;
}

export async function fetchPaymentStationMeta(
  checkoutId: string
): Promise<{
  cashTendered?: number;
  changeAmount?: number;
  cashierName?: string;
  transferRef?: string;
} | null> {
  try {
    const snap = await getDoc(doc(db, 'app_state', 'payment_station_meta'));
    if (snap.exists()) {
      const data = snap.data() as {
        checkoutId?: string;
        cashTendered?: number;
        changeAmount?: number;
        cashierName?: string;
        transferRef?: string;
      };
      if (data?.checkoutId === checkoutId) {
        return {
          cashTendered: typeof data.cashTendered === 'number' ? data.cashTendered : undefined,
          changeAmount: typeof data.changeAmount === 'number' ? data.changeAmount : undefined,
          cashierName: typeof data.cashierName === 'string' ? data.cashierName : undefined,
          transferRef: typeof data.transferRef === 'string' ? data.transferRef : undefined,
        };
      }
    }
  } catch {
    // ignore metadata read errors
  }
  return null;
}

export async function updatePaymentStationCheckoutDraft(
  current: PaymentStationCheckoutDoc,
  patch: {
    paymentMethod?: 'CASH' | 'VIETQR';
    discount?: number;
  }
): Promise<PaymentStationCheckoutDoc> {
  const paymentMethod = patch.paymentMethod || current.paymentMethod;
  const discount = Math.min(
    current.subtotal,
    Math.max(0, patch.discount ?? current.discount ?? 0)
  );
  const total = Math.max(0, current.subtotal - discount);
  const updatedAt = Date.now();

  const updated: PaymentStationCheckoutDoc = {
    ...current,
    paymentMethod,
    discount,
    total,
    updatedAt,
  };

  broadcastLocalPaymentUpdate(updated);

  const firestorePath = `${PAYMENT_STATION_COLLECTION}/${PAYMENT_STATION_DOC_ID}`;
  await updateDoc(doc(db, PAYMENT_STATION_COLLECTION, PAYMENT_STATION_DOC_ID), {
    paymentMethod,
    discount,
    total,
    updatedAt,
  }).catch((err) => {
    logPaymentFirestoreWarning(err, OperationType.UPDATE, firestorePath);
  });

  return updated;
}

export async function clearPaymentStationCheckout(
  current?: PaymentStationCheckoutDoc | null
): Promise<void> {
  if (!current) {
    broadcastLocalPaymentUpdate(null);
    return;
  }

  const cancelled: PaymentStationCheckoutDoc = {
    ...current,
    status: 'CANCELLED',
    updatedAt: Date.now(),
  };

  broadcastLocalPaymentUpdate(cancelled);

  const firestorePath = `${PAYMENT_STATION_COLLECTION}/${PAYMENT_STATION_DOC_ID}`;
  await updateDoc(doc(db, PAYMENT_STATION_COLLECTION, PAYMENT_STATION_DOC_ID), {
    status: 'CANCELLED',
    updatedAt: cancelled.updatedAt,
  }).catch((err) => {
    logPaymentFirestoreWarning(err, OperationType.UPDATE, firestorePath);
  });
}

export async function fetchActivePaymentStationCheckout(): Promise<PaymentStationCheckoutDoc | null> {
  const firestorePath = `${PAYMENT_STATION_COLLECTION}/${PAYMENT_STATION_DOC_ID}`;
  try {
    const snap = await getDoc(doc(db, PAYMENT_STATION_COLLECTION, PAYMENT_STATION_DOC_ID));
    if (snap.exists()) {
      const data = snap.data() as PaymentStationCheckoutDoc;
      if (data && data.checkoutId) {
        return data;
      }
    }
  } catch (err) {
    logPaymentFirestoreWarning(err, OperationType.GET, firestorePath);
  }
  return loadLocalPaymentStationCheckout();
}

export function subscribePaymentStationCheckout(
  onUpdate: (checkout: PaymentStationCheckoutDoc | null) => void
): () => void {
  let stopped = false;
  let lastUpdatedAt = 0;

  const emit = (next: PaymentStationCheckoutDoc | null) => {
    if (stopped) return;
    if (!next) {
      onUpdate(null);
      return;
    }
    const ts = Number(next.updatedAt) || 0;
    if (ts >= lastUpdatedAt) {
      lastUpdatedAt = ts;
      try {
        localStorage.setItem(PAYMENT_STATION_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      onUpdate(next);
    }
  };

  const initialLocal = loadLocalPaymentStationCheckout();
  if (initialLocal) {
    emit(initialLocal);
  }

  const firestorePath = `${PAYMENT_STATION_COLLECTION}/${PAYMENT_STATION_DOC_ID}`;
  const unsubFirestore = onSnapshot(
    doc(db, PAYMENT_STATION_COLLECTION, PAYMENT_STATION_DOC_ID),
    (snap) => {
      if (snap.exists()) {
        emit(snap.data() as PaymentStationCheckoutDoc);
      }
    },
    (error) => {
      logPaymentFirestoreWarning(error, OperationType.GET, firestorePath);
    }
  );

  let bc: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel(PAYMENT_STATION_CHANNEL);
      bc.onmessage = (ev) => {
        const msg = ev.data as {
          type?: string;
          payload?: PaymentStationCheckoutDoc | null;
        };
        if (msg?.type === 'SYNC_PAYMENT_CHECKOUT') {
          emit(msg.payload ?? null);
        }
      };
    } catch {
      bc = null;
    }
  }

  const onStorage = (ev: StorageEvent) => {
    if (ev.key === PAYMENT_STATION_STORAGE_KEY) {
      if (!ev.newValue) {
        emit(null);
        return;
      }
      try {
        emit(JSON.parse(ev.newValue) as PaymentStationCheckoutDoc);
      } catch {
        // ignore
      }
    }
  };

  const onCustom = (ev: Event) => {
    const customEv = ev as CustomEvent<PaymentStationCheckoutDoc | null>;
    emit(customEv.detail ?? null);
  };

  window.addEventListener('storage', onStorage);
  window.addEventListener(PAYMENT_STATION_EVENT, onCustom);

  return () => {
    stopped = true;
    unsubFirestore();
    if (bc) {
      try {
        bc.close();
      } catch {
        // ignore
      }
    }
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(PAYMENT_STATION_EVENT, onCustom);
  };
}
