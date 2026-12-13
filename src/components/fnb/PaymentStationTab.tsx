import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  Banknote,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  LayoutDashboard,
  Link2,
  LogOut,
  Maximize2,
  Minimize2,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Stamp,
  UtensilsCrossed,
  Moon,
} from 'lucide-react';
import { FnbOrderItem, FnbOrderRecord, FnbTableRecord, StaffRecord, TableStaffAssignmentMap } from '../../types';
import { buildVietQrPayload, FnbBankConfig, loadFnbBankConfig } from '../../lib/vietQr';
import { playSuccessChime } from '../../lib/attendanceQr';
import {
  clearPaymentStationCheckout,
  getDedicatedPaymentStationUrl,
  markPaymentStationPaid,
  PaymentStationCheckoutDoc,
  publishPaymentStationCheckout,
  subscribePaymentStationCheckout,
  updatePaymentStationCheckoutDraft,
} from '../../lib/paymentStation';
import { FnbReceiptPaper, triggerFnbReceiptPrint } from './FnbReceiptPaper';
import { FnbReceiptModal } from './FnbReceiptModal';
import { PaymentStationScreensaver } from './PaymentStationScreensaver';

export interface PaymentStationOccupiedTableOption {
  tableId: string;
  tableName: string;
  zoneLabel?: string;
  staffName?: string;
  staffId?: string;
  customerName?: string;
  invoiceNumber?: string;
  items: FnbOrderItem[];
  subtotal: number;
}

interface PaymentStationTabProps {
  isStandaloneStation?: boolean;
  onExitToLogin?: () => void;
  onBackToDashboard?: () => void;
  bankConfig?: FnbBankConfig;
  fnbOrders?: FnbOrderRecord[];
  fnbTables?: FnbTableRecord[];
  tableStaffAssignments?: TableStaffAssignmentMap;
  allStaff?: StaffRecord[];
  cashierName?: string;
  onConfirmStationPayment?: (checkout: PaymentStationCheckoutDoc) => void;
}

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

export const PaymentStationTab: React.FC<PaymentStationTabProps> = ({
  isStandaloneStation = false,
  onExitToLogin,
  onBackToDashboard,
  bankConfig: externalBankConfig,
  fnbOrders = [],
  fnbTables = [],
  tableStaffAssignments = {},
  allStaff = [],
  cashierName,
  onConfirmStationPayment,
}) => {
  const bankConfig = externalBankConfig || loadFnbBankConfig();
  const [now, setNow] = useState<Date>(() => new Date());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(isStandaloneStation);
  const [activeCheckout, setActiveCheckout] = useState<PaymentStationCheckoutDoc | null>(null);
  const [viewingSavedOrder, setViewingSavedOrder] = useState<FnbOrderRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [stationLinkQrUrl, setStationLinkQrUrl] = useState<string>('');
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedStationLink, setCopiedStationLink] = useState(false);
  const [discountInput, setDiscountInput] = useState<number>(0);
  const [cashInputStr, setCashInputStr] = useState<string>('0');
  const [hasEditedCash, setHasEditedCash] = useState<boolean>(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isIdleScreensaver, setIsIdleScreensaver] = useState(false);
  const [idleSecondsLeft, setIdleSecondsLeft] = useState<number>(60);

  const wasNativeFsRef = useRef(false);
  const prevStatusByCheckoutRef = useRef<{ id: string; status: string } | null>(null);
  const autoPrintedIdsRef = useRef<Set<string>>(new Set());
  const lastActivityAtRef = useRef<number>(Date.now());

  const dedicatedStationUrl = useMemo(() => getDedicatedPaymentStationUrl(), []);

  const markStationActivity = useCallback((wakeUp = false) => {
    lastActivityAtRef.current = Date.now();
    setIdleSecondsLeft(60);
    if (wakeUp) {
      setIsIdleScreensaver(false);
    }
  }, []);

  // 1-second interval clock and idle timer (auto screensaver after 60s of inactivity)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
      if (!isIdleScreensaver) {
        const elapsed = Date.now() - lastActivityAtRef.current;
        const remaining = Math.max(0, Math.ceil((60_000 - elapsed) / 1000));
        setIdleSecondsLeft(remaining);
        if (elapsed >= 60_000) {
          setIsIdleScreensaver(true);
        }
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isIdleScreensaver]);

  // Wake up & reset idle timer on user interaction
  useEffect(() => {
    if (isIdleScreensaver) return;
    const onUserInteract = () => markStationActivity(false);
    window.addEventListener('keydown', onUserInteract);
    window.addEventListener('touchstart', onUserInteract, { passive: true });
    window.addEventListener('mousedown', onUserInteract);
    return () => {
      window.removeEventListener('keydown', onUserInteract);
      window.removeEventListener('touchstart', onUserInteract);
      window.removeEventListener('mousedown', onUserInteract);
    };
  }, [isIdleScreensaver, markStationActivity]);

  useEffect(() => {
    const unsubscribe = subscribePaymentStationCheckout((next) => {
      setActiveCheckout(next);
      markStationActivity(true);
    });
    return unsubscribe;
  }, [markStationActivity]);

  useEffect(() => {
    if (!activeCheckout) {
      setDiscountInput(0);
      setHasEditedCash(false);
      setCashInputStr('0');
      return;
    }
    const itemsSum =
      activeCheckout.items.length > 0
        ? activeCheckout.items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0)
        : activeCheckout.subtotal;
    const net = Math.max(0, itemsSum - Math.max(0, activeCheckout.discount || 0));
    setDiscountInput(activeCheckout.discount || 0);
    setHasEditedCash(false);
    setCashInputStr(String(net));
  }, [activeCheckout?.checkoutId]);

  // Auto-trigger receipt print when a pending checkout transitions to PAID
  useEffect(() => {
    if (!activeCheckout) return;
    const prev = prevStatusByCheckoutRef.current;
    const transitionedToPaid =
      activeCheckout.status === 'PAID' &&
      prev &&
      prev.id === activeCheckout.checkoutId &&
      prev.status === 'PENDING_PAYMENT';

    prevStatusByCheckoutRef.current = {
      id: activeCheckout.checkoutId,
      status: activeCheckout.status,
    };

    if (transitionedToPaid && !autoPrintedIdsRef.current.has(activeCheckout.checkoutId)) {
      autoPrintedIdsRef.current.add(activeCheckout.checkoutId);
      playSuccessChime();
      window.setTimeout(() => {
        triggerFnbReceiptPrint();
      }, 280);
      // Auto enter screensaver after payment is settled
      window.setTimeout(() => {
        setIsIdleScreensaver(true);
      }, 15000);
    }
  }, [activeCheckout]);

  const effectiveBankConfig = activeCheckout?.bankConfig || bankConfig;
  const itemsSubtotal = useMemo(() => {
    if (!activeCheckout) return 0;
    const sum = activeCheckout.items.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);
    return activeCheckout.items.length > 0 ? sum : Math.max(0, activeCheckout.subtotal);
  }, [activeCheckout]);

  const effectiveNetTotal = activeCheckout
    ? Math.max(0, itemsSubtotal - Math.max(0, discountInput))
    : 0;

  useEffect(() => {
    if (!activeCheckout || hasEditedCash) return;
    setCashInputStr(String(effectiveNetTotal));
  }, [activeCheckout, effectiveNetTotal, hasEditedCash]);

  const cashTendered = Math.max(0, Number(cashInputStr.replace(/\D/g, '')) || 0);

  const vietQrPayload = useMemo(() => {
    if (!activeCheckout || activeCheckout.status === 'CANCELLED') return '';
    return buildVietQrPayload({
      bankBin: effectiveBankConfig.bankBin,
      accountNumber: effectiveBankConfig.accountNumber,
      amount: activeCheckout.status === 'PAID' ? activeCheckout.total : effectiveNetTotal,
      memo: activeCheckout.transferMemo || `TT ${activeCheckout.tableName}`,
    });
  }, [activeCheckout, effectiveBankConfig, effectiveNetTotal]);

  useEffect(() => {
    if (!vietQrPayload) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(vietQrPayload, {
      width: 340,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [vietQrPayload]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(dedicatedStationUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setStationLinkQrUrl(url);
      })
      .catch(() => {
        if (active) setStationLinkQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [dedicatedStationUrl]);

  useEffect(() => {
    const onFsChange = () => {
      if (document.fullscreenElement) {
        wasNativeFsRef.current = true;
        setIsFullscreen(true);
      } else if (wasNativeFsRef.current) {
        wasNativeFsRef.current = false;
        setIsFullscreen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement && !isStandaloneStation) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen, isStandaloneStation]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        setIsFullscreen(true);
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } else {
        setIsFullscreen(false);
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  // Build occupied table quick-select list from live orders when available
  const occupiedTableOptions = useMemo<PaymentStationOccupiedTableOption[]>(() => {
    const activeByTable = new Map<string, FnbOrderRecord[]>();
    for (const o of fnbOrders) {
      if (o.status === 'PAID' || o.status === 'CANCELLED') continue;
      const key = o.tableId;
      const arr = activeByTable.get(key) || [];
      arr.push(o);
      activeByTable.set(key, arr);
    }

    const list: PaymentStationOccupiedTableOption[] = [];
    activeByTable.forEach((orders, tableId) => {
      const items = orders.flatMap((o) => o.items);
      if (items.length === 0) return;
      const subtotal = items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
      const primaryOrder = orders[0];
      const matchedTable = fnbTables.find((t) => t.id === tableId);
      const hasOverride = Object.prototype.hasOwnProperty.call(tableStaffAssignments, tableId);
      const override = hasOverride ? tableStaffAssignments[tableId] : undefined;
      const resolvedStaffId =
        matchedTable?.assignedStaffId ||
        (hasOverride ? override?.staffId : undefined) ||
        (tableId.startsWith('EMP-') ? tableId.slice(4) : undefined);
      const matchedEmp = resolvedStaffId
        ? allStaff.find((s) => s.employeeId === resolvedStaffId)
        : undefined;
      const resolvedStaffName =
        matchedEmp?.fullName ||
        matchedTable?.assignedStaffName ||
        (hasOverride ? override?.staffName : undefined) ||
        primaryOrder.assignedStaffName;
      list.push({
        tableId,
        tableName: matchedTable?.name || primaryOrder.tableName || tableId,
        zoneLabel: matchedTable?.zone || (matchedEmp ? 'Bàn nhân viên' : 'Tại bàn'),
        staffName: resolvedStaffName,
        staffId: matchedEmp?.employeeId || resolvedStaffId,
        customerName: primaryOrder.customerName || resolvedStaffName || 'Khách Tại Bàn',
        invoiceNumber: primaryOrder.orderNumber,
        items,
        subtotal,
      });
    });
    return list;
  }, [fnbOrders, fnbTables, tableStaffAssignments, allStaff]);

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(effectiveBankConfig.accountNumber);
      setCopiedAccount(true);
      window.setTimeout(() => setCopiedAccount(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyStationUrl = async () => {
    try {
      await navigator.clipboard.writeText(dedicatedStationUrl);
      setCopiedStationLink(true);
      window.setTimeout(() => setCopiedStationLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSwitchMethod = async (method: 'CASH' | 'VIETQR') => {
    if (!activeCheckout || activeCheckout.status !== 'PENDING_PAYMENT') return;
    await updatePaymentStationCheckoutDraft(activeCheckout, {
      paymentMethod: method,
      discount: discountInput,
    });
  };

  const handleDiscountChange = async (val: number) => {
    if (!activeCheckout || activeCheckout.status !== 'PENDING_PAYMENT') return;
    const clamped = Math.min(activeCheckout.subtotal, Math.max(0, val));
    setDiscountInput(clamped);
    await updatePaymentStationCheckoutDraft(activeCheckout, {
      paymentMethod: activeCheckout.paymentMethod,
      discount: clamped,
    });
  };

  const handleConfirmAndPrint = async () => {
    if (!activeCheckout || activeCheckout.status !== 'PENDING_PAYMENT' || isConfirming) return;
    if (activeCheckout.paymentMethod === 'CASH' && cashTendered < effectiveNetTotal) return;
    setIsConfirming(true);
    try {
      const resolvedCash =
        cashTendered >= effectiveNetTotal ? cashTendered : effectiveNetTotal;
      const resolvedChange = Math.max(0, resolvedCash - effectiveNetTotal);
      const resolvedCashier =
        cashierName || activeCheckout.staffName || activeCheckout.initiatedBy || 'Trạm Thanh Toán';
      const paidDoc = await markPaymentStationPaid(activeCheckout, {
        paymentMethod: activeCheckout.paymentMethod,
        discount: discountInput,
        cashTendered: resolvedCash,
        changeAmount: resolvedChange,
        cashierName: resolvedCashier,
      });
      setActiveCheckout(paidDoc);
      autoPrintedIdsRef.current.add(paidDoc.checkoutId);
      onConfirmStationPayment?.(paidDoc);
      playSuccessChime();
      window.setTimeout(() => {
        triggerFnbReceiptPrint();
      }, 280);
    } finally {
      setIsConfirming(false);
    }
  };

  const handleReturnToStandby = async () => {
    await clearPaymentStationCheckout(activeCheckout);
    setActiveCheckout(null);
  };

  const handleSelectOccupiedTable = async (opt: PaymentStationOccupiedTableOption) => {
    await publishPaymentStationCheckout({
      tableId: opt.tableId,
      tableName: opt.tableName,
      zoneLabel: opt.zoneLabel,
      staffName: opt.staffName,
      staffId: opt.staffId,
      customerName: opt.customerName,
      invoiceNumber: opt.invoiceNumber,
      items: opt.items,
      subtotal: opt.subtotal,
      paymentMethod: 'VIETQR',
      bankConfig,
      initiatedBy: 'Trạm Thanh Toán',
    });
  };

  const timeString = now.toLocaleTimeString('vi-VN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const dateString = now.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const isActiveVisible = Boolean(activeCheckout && activeCheckout.status !== 'CANCELLED');
  const isPaid = activeCheckout?.status === 'PAID';
  const savedPaidOrders = useMemo(
    () => fnbOrders.filter((o) => o.status === 'PAID').slice(0, 6),
    [fnbOrders]
  );
  const displayCashTendered =
    isPaid && typeof activeCheckout?.cashTendered === 'number'
      ? activeCheckout.cashTendered
      : cashTendered;
  const displayCashChange =
    isPaid && typeof activeCheckout?.changeAmount === 'number'
      ? activeCheckout.changeAmount
      : Math.max(0, displayCashTendered - effectiveNetTotal);
  const cashShort = Math.max(0, effectiveNetTotal - cashTendered);
  const cashChange = Math.max(0, cashTendered - effectiveNetTotal);

  const quickCashOptions = Array.from(
    new Set([
      effectiveNetTotal,
      Math.ceil(effectiveNetTotal / 50000) * 50000,
      Math.ceil(effectiveNetTotal / 100000) * 100000,
      200000,
      500000,
    ])
  )
    .filter((v) => v >= effectiveNetTotal && v > 0)
    .sort((a, b) => a - b)
    .slice(0, 5);

  return (
    <div
      className={
        isFullscreen || isStandaloneStation
          ? 'fixed inset-0 z-[95] bg-slate-100 dark:bg-[#090f1a] text-slate-900 dark:text-slate-100 safe-area-page overflow-y-auto flex flex-col items-center justify-start sm:justify-center'
          : 'min-h-full bg-transparent text-slate-900 dark:text-slate-100 p-4 sm:p-6 flex flex-col items-center justify-center relative overflow-hidden'
      }
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(245,158,11,0.12),transparent_55%)]" />

      <div
        className={`relative z-10 w-full max-w-6xl space-y-4 ${
          isFullscreen || isStandaloneStation ? 'my-auto' : ''
        }`}
      >
        {/* Top Station Header Bar (Mirrors AttendanceQRKiosk) */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl px-4 py-3 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                isPaid
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-400'
              }`}
            >
              <CreditCard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white tracking-wider uppercase truncate">
                QUỲNH TEA · TRẠM THANH TOÁN QR
              </div>
              <div className="text-[11px] font-mono flex items-center gap-1.5 truncate">
                <span
                  className={`w-2 h-2 rounded-full animate-pulse shrink-0 ${
                    isPaid
                      ? 'bg-emerald-400'
                      : isActiveVisible
                      ? 'bg-cyan-400'
                      : 'bg-amber-400'
                  }`}
                />
                <span
                  className={
                    isPaid
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : isActiveVisible
                      ? 'text-sky-700 dark:text-cyan-300'
                      : 'text-amber-700 dark:text-amber-300'
                  }
                >
                  {isPaid
                    ? `Đã thanh toán ${activeCheckout?.tableName} · Sẵn sàng in hóa đơn đóng dấu`
                    : isActiveVisible
                    ? `Đang thanh toán: ${activeCheckout?.tableName} (${formatVnd(effectiveNetTotal)})`
                    : 'Đang chờ Admin kích chọn bàn thanh toán từ Trang chủ'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopyStationUrl}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-cyan-500/40 text-sky-800 dark:text-cyan-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Sao chép link mở màn hình Trạm Thanh Toán trên iPad / Màn hình phụ (?payment=1)"
            >
              {copiedStationLink ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Link2 className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
              )}
              <span className="hidden sm:inline">
                {copiedStationLink ? 'Đã chép link trạm!' : 'Link Màn Hình Phụ'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsIdleScreensaver(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-cyan-500/40 text-sky-800 dark:text-cyan-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Chuyển sang chế độ màn hình nghỉ trà tự nhiên QUỲNH TEA (Tự động bật sau 1 phút không có biến động)"
            >
              <Moon className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
              <span className="hidden sm:inline">Màn hình nghỉ</span>
              <span className="text-[10px] font-mono text-cyan-300/90 tabular-nums">
                ({idleSecondsLeft}s)
              </span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                isFullscreen
                  ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/50 text-amber-800 dark:text-amber-200'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}
              title={isFullscreen ? 'Thu nhỏ màn hình' : 'Phóng to toàn màn hình'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span className="hidden sm:inline">
                {isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
              </span>
            </button>

            {isActiveVisible && (
              <button
                type="button"
                onClick={handleReturnToStandby}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Đưa màn hình thanh toán về trạng thái chờ bàn tiếp theo"
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                <span>Chờ Bàn Mới</span>
              </button>
            )}

            {!isStandaloneStation && onBackToDashboard && (
              <button
                type="button"
                onClick={onBackToDashboard}
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-800 dark:text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
                <span>Trang Chủ</span>
              </button>
            )}

            {isStandaloneStation && onExitToLogin && (
              <button
                type="button"
                onClick={onExitToLogin}
                className="px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-500/50 text-sky-800 dark:text-cyan-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                <span>Thoát Trạm</span>
              </button>
            )}
          </div>
        </div>

        {/* BODY: ACTIVE CHECKOUT OR STANDBY SCREEN */}
        {!isActiveVisible || !activeCheckout ? (
          /* STANDBY WAITING SCREEN (Mirrors AttendanceQRKiosk layout) */
          <div className="bg-white dark:bg-slate-900/90 border border-amber-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5 flex flex-col items-center space-y-4">
              <div className="p-4 sm:p-5 rounded-3xl bg-white shadow-[0_0_40px_rgba(245,158,11,0.18)] border-4 border-amber-400/50">
                {stationLinkQrUrl ? (
                  <img
                    src={stationLinkQrUrl}
                    alt="Mã QR mở Trạm Thanh Toán trên màn hình phụ"
                    className="w-52 h-52 sm:w-64 sm:h-64 object-contain select-none"
                  />
                ) : (
                  <div className="w-52 h-52 sm:w-64 sm:h-64 flex items-center justify-center text-slate-500 text-xs">
                    Đang tạo mã QR trạm...
                  </div>
                )}
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/80 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-[11px] font-bold uppercase tracking-wider text-center">
                <ScanLine className="w-3.5 h-3.5 shrink-0" />
                <span>Quét Để Mở Trạm Thanh Toán Trên Máy Phụ</span>
              </div>
            </div>

            <div className="md:col-span-7 space-y-5 min-w-0">
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-2 text-center md:text-left">
                <div className="flex flex-wrap items-center justify-center md:justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span className="flex items-center gap-1.5 uppercase font-bold tracking-wider text-sky-700 dark:text-cyan-300">
                    <Clock className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0" />
                    <span>Trạm Hiển Thị Hóa Đơn &amp; QR</span>
                  </span>
                  <span className="px-3 py-0.5 rounded-full text-[10px] font-bold border bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    <span>Sẵn Sàng Đồng Bộ</span>
                  </span>
                </div>

                <div className="text-4xl sm:text-5xl font-black font-mono tracking-wider text-slate-900 dark:text-white tabular-nums pt-1">
                  {timeString}
                </div>

                <div className="flex items-center justify-center md:justify-start gap-1.5 text-xs text-slate-700 dark:text-slate-300 font-medium capitalize">
                  <CalendarDays className="w-3.5 h-3.5 text-amber-400" />
                  <span>{dateString}</span>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px]">
                  Quy Trình Thanh Toán Tự Động
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
                  <span className="w-5 h-5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-700 dark:text-amber-300 font-bold text-[11px] flex items-center justify-center shrink-0">
                    1
                  </span>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    Tại màn hình <strong className="text-slate-900 dark:text-white">Trang chủ</strong>, Admin kích vào nút <strong className="text-emerald-700 dark:text-emerald-300">Tiền Mặt</strong> hoặc <strong className="text-sky-700 dark:text-cyan-300">Chuyển Khoản QR</strong> của bàn khách cần thanh toán.
                  </p>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
                  <span className="w-5 h-5 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-sky-700 dark:text-cyan-300 font-bold text-[11px] flex items-center justify-center shrink-0">
                    2
                  </span>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    Tab <strong className="text-slate-900 dark:text-white">Thanh Toán</strong> tự động hiển thị chi tiết món khách đặt, tổng tiền &amp; <strong className="text-sky-700 dark:text-cyan-300">mã QR VietQR</strong> theo đúng số tiền của bàn đó.
                  </p>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold text-[11px] flex items-center justify-center shrink-0">
                    3
                  </span>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    Bấm <strong className="text-emerald-700 dark:text-emerald-300">Xác Nhận Thanh Toán &amp; In Hóa Đơn</strong> để đóng dấu <strong className="text-rose-600 dark:text-rose-400">“ĐÃ THANH TOÁN”</strong>, in phiếu và đưa bàn về trạng thái trống.
                  </p>
                </div>
              </div>

              {/* Optional quick-select list of currently occupied tables when inside logged-in app */}
              {occupiedTableOptions.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                    <UtensilsCrossed className="w-3.5 h-3.5" />
                    <span>Hoặc Chọn Nhanh Bàn Đang Phục Vụ ({occupiedTableOptions.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto custom-scrollbar">
                    {occupiedTableOptions.map((opt) => (
                      <button
                        key={opt.tableId}
                        type="button"
                        onClick={() => handleSelectOccupiedTable(opt)}
                        className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 hover:bg-amber-500/15 border border-slate-200 dark:border-slate-800 hover:border-amber-400/60 text-left transition-all cursor-pointer"
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{opt.tableName}</div>
                        <div className="text-[10px] font-mono text-amber-700 dark:text-amber-300">
                          {opt.items.length} món · {formatVnd(opt.subtotal)}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {savedPaidOrders.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Hóa Đơn Đã Nhận Đủ &amp; Lưu Gần Đây ({savedPaidOrders.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto custom-scrollbar">
                    {savedPaidOrders.map((ord) => (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => setViewingSavedOrder(ord)}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 hover:bg-emerald-500/10 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/45 text-left transition-all cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {ord.orderNumber} · {ord.tableName}
                          </div>
                          <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                            {ord.customerName || 'Khách tại bàn'} · {ord.paidAt || ord.createdAt}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
                            {formatVnd(ord.total)}
                          </div>
                          <div className="text-[10px] text-sky-700 dark:text-cyan-300">Xem / In</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ACTIVE INVOICE & QR PAYMENT DISPLAY */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT COLUMN: Printable Stamped Receipt Preview */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 min-w-0">
                  <Receipt className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider truncate">
                    Hóa Đơn · {activeCheckout.tableName}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                    isPaid
                      ? 'bg-rose-500/15 border-rose-400/50 text-rose-700 dark:text-rose-300'
                      : 'bg-amber-500/15 border-amber-400/50 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {isPaid ? 'Đã đóng dấu: ĐÃ THANH TOÁN' : 'Chờ xác nhận thanh toán'}
                </span>
              </div>

              <div className="flex justify-center bg-slate-50 dark:bg-slate-950/90 rounded-2xl p-3 sm:p-4 max-h-[70vh] overflow-y-auto custom-scrollbar">
                <FnbReceiptPaper
                  invoiceNumber={activeCheckout.invoiceNumber}
                  tableName={activeCheckout.tableName}
                  customerName={activeCheckout.customerName}
                  staffName={
                    activeCheckout.cashierName ||
                    cashierName ||
                    activeCheckout.staffName ||
                    activeCheckout.initiatedBy
                  }
                  items={activeCheckout.items}
                  subtotal={itemsSubtotal}
                  discount={isPaid ? activeCheckout.discount : discountInput}
                  cashTendered={displayCashTendered}
                  changeAmount={displayCashChange}
                  isPaid={isPaid}
                  paidAt={activeCheckout.paidAt}
                  paidMethod={activeCheckout.paymentMethod}
                  transferRef={activeCheckout.transferRef}
                  qrDataUrl={qrDataUrl}
                  bankShortName={effectiveBankConfig.bankShortName}
                  accountNumber={effectiveBankConfig.accountNumber}
                  hideShareSection={true}
                />
              </div>
            </div>

            {/* RIGHT COLUMN: Dynamic Payment QR / Cash & Stamp-Print Action */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-900/90 border border-cyan-500/30 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
              {isPaid ? (
                /* PAID + STAMPED + AUTO-PRINT VIEW */
                <div className="space-y-5 text-center py-2">
                  <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shadow-[0_0_32px_rgba(16,185,129,0.28)]">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-400/50 text-rose-700 dark:text-rose-300 text-[11px] font-extrabold uppercase tracking-widest">
                        <Stamp className="w-3.5 h-3.5" />
                        <span>Đã Đóng Dấu: ĐÃ THANH TOÁN</span>
                      </div>
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Đã nhận đủ · Tự động lưu hóa đơn đầy đủ</span>
                      </div>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                      Đã Thu {formatVnd(activeCheckout.total)}
                    </h3>
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      Bàn <strong className="text-amber-700 dark:text-amber-300">{activeCheckout.tableName}</strong> đã xác nhận nhận đủ tiền, tự động lưu hóa đơn đầy đủ thông tin và chuyển bàn về trạng thái <strong className="text-emerald-700 dark:text-emerald-300">Bàn trống · Chờ khách</strong>.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs text-left">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Số hóa đơn</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {activeCheckout.invoiceNumber}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Khách hàng</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {activeCheckout.customerName || 'Khách tại bàn'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Thu ngân xác nhận</span>
                      <span className="font-semibold text-sky-800 dark:text-cyan-200">
                        {activeCheckout.cashierName ||
                          cashierName ||
                          activeCheckout.staffName ||
                          activeCheckout.initiatedBy}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Số tiền cần thanh toán</span>
                      <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                        {formatVnd(effectiveNetTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Số tiền khách đưa</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {formatVnd(displayCashTendered)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Số tiền thừa trả khách</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                        {formatVnd(displayCashChange)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Hình thức thanh toán</span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        {activeCheckout.paymentMethod === 'VIETQR'
                          ? `Chuyển khoản QR (${effectiveBankConfig.bankShortName})`
                          : 'Tiền mặt tại quầy'}
                      </span>
                    </div>
                    {activeCheckout.transferRef && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-600 dark:text-slate-400">Mã giao dịch</span>
                        <span className="font-mono font-bold text-sky-700 dark:text-cyan-300">
                          {activeCheckout.transferRef}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Thời gian lưu &amp; đóng dấu</span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">{activeCheckout.paidAt}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => triggerFnbReceiptPrint()}
                      className="py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                    >
                      <Printer className="w-4 h-4" />
                      <span>In Hóa Đơn (Có Dấu)</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleReturnToStandby}
                      className="py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4 text-amber-400" />
                      <span>Hoàn Tất · Chờ Bàn Tiếp</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* PENDING PAYMENT: VIETQR OR CASH + CONFIRM & AUTO PRINT */
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider font-bold text-sky-700 dark:text-cyan-300">
                        Thanh Toán Cho {activeCheckout.tableName}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Khách: <strong className="text-slate-800 dark:text-slate-200">{activeCheckout.customerName}</strong>
                        {activeCheckout.staffName ? ` · NV: ${activeCheckout.staffName}` : ''}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-amber-700 dark:text-amber-300 font-bold">
                      {activeCheckout.invoiceNumber}
                    </span>
                  </div>

                  {/* Method Switch */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleSwitchMethod('VIETQR')}
                      className={`p-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                        activeCheckout.paymentMethod === 'VIETQR'
                          ? 'bg-cyan-500/20 border-cyan-400 text-sky-800 dark:text-cyan-200 shadow-lg shadow-cyan-950/40'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <QrCode className="w-4 h-4" />
                      <span>Chuyển Khoản QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchMethod('CASH')}
                      className={`p-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                        activeCheckout.paymentMethod === 'CASH'
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-800 dark:text-emerald-200 shadow-lg shadow-emerald-950/40'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Banknote className="w-4 h-4" />
                      <span>Tiền Mặt</span>
                    </button>
                  </div>

                  {/* Discount Input */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
                    <label className="text-slate-700 dark:text-slate-300 font-semibold">
                      Giảm giá / Voucher (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={itemsSubtotal}
                      step={1000}
                      value={discountInput}
                      onChange={(e) => handleDiscountChange(Number(e.target.value) || 0)}
                      className="w-32 text-right rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  {/* Unified 3-Box Invoice Amount Calculator */}
                  <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/90 border border-amber-500/35 p-3.5 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
                        <div className="text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400 font-bold">
                          Số tiền cần thanh toán
                        </div>
                        <div className="text-lg font-black font-mono text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
                          {formatVnd(effectiveNetTotal)}
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-cyan-500/45">
                        <label className="block text-[10px] uppercase tracking-wider text-sky-700 dark:text-cyan-300 font-bold">
                          Số tiền khách đưa (VNĐ)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={cashInputStr}
                          onChange={(e) => {
                            setHasEditedCash(true);
                            setCashInputStr(e.target.value.replace(/\D/g, ''));
                          }}
                          placeholder="0"
                          className="w-full mt-0.5 bg-transparent border-b border-slate-300 dark:border-slate-700 focus:border-cyan-400 text-lg font-black font-mono text-slate-900 dark:text-white tabular-nums focus:outline-none"
                        />
                      </div>

                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-emerald-500/40">
                        <div className="text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400 font-bold">
                          {cashShort > 0 ? 'Còn thiếu' : 'Số tiền thừa trả khách'}
                        </div>
                        <div
                          className={`text-lg font-black font-mono tabular-nums mt-0.5 ${
                            cashShort > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {cashShort > 0 ? formatVnd(cashShort) : formatVnd(cashChange)}
                        </div>
                      </div>
                    </div>

                    {quickCashOptions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] text-slate-600 dark:text-slate-400 mr-1">Gợi ý khách đưa:</span>
                        {quickCashOptions.map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => {
                              setHasEditedCash(true);
                              setCashInputStr(String(amt));
                            }}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold cursor-pointer ${
                              cashTendered === amt
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-800 dark:text-emerald-200'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            {amt === effectiveNetTotal
                              ? `Đủ (${formatVnd(amt)})`
                              : formatVnd(amt)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {activeCheckout.paymentMethod === 'VIETQR' ? (
                    <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/90 border border-cyan-500/35 p-4 sm:p-5 space-y-4">
                      <div className="flex flex-col items-center">
                        <div className="p-3.5 rounded-3xl bg-white border-4 border-cyan-400/60 shadow-[0_0_36px_rgba(34,211,238,0.2)]">
                          {qrDataUrl ? (
                            <img
                              src={qrDataUrl}
                              alt={`Mã QR thanh toán ${formatVnd(effectiveNetTotal)}`}
                              className="w-52 h-52 sm:w-60 sm:h-60 object-contain select-none"
                            />
                          ) : (
                            <div className="w-52 h-52 sm:w-60 sm:h-60 flex items-center justify-center text-slate-500 text-xs">
                              Đang tạo mã VietQR...
                            </div>
                          )}
                        </div>
                        <div className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-700 dark:text-cyan-300">
                          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                          <span>Khách quét mã VietQR để chuyển đúng số tiền</span>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-600 dark:text-slate-400">Ngân hàng:</span>
                          <span className="font-bold text-slate-900 dark:text-white">
                            {effectiveBankConfig.bankShortName}
                          </span>
                        </div>
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-slate-600 dark:text-slate-400">Số tài khoản:</span>
                          <button
                            type="button"
                            onClick={handleCopyAccount}
                            className="inline-flex items-center gap-1.5 font-mono font-bold text-sky-700 dark:text-cyan-300 hover:text-cyan-200 cursor-pointer"
                          >
                            <span>{effectiveBankConfig.accountNumber}</span>
                            {copiedAccount ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-600 dark:text-slate-400">Chủ tài khoản:</span>
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {effectiveBankConfig.accountName}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                          <span className="text-slate-600 dark:text-slate-400">Nội dung CK:</span>
                          <span className="font-mono font-semibold text-amber-800 dark:text-amber-200">
                            {activeCheckout.transferMemo}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/90 border border-emerald-500/35 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        Thanh Toán Tiền Mặt Tại Quầy
                      </span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">
                        Khách đưa <strong className="text-slate-900 dark:text-white">{formatVnd(cashTendered)}</strong> ·{' '}
                        {cashShort > 0 ? (
                          <strong className="text-rose-600 dark:text-rose-400">Thiếu {formatVnd(cashShort)}</strong>
                        ) : (
                          <strong className="text-emerald-600 dark:text-emerald-400">Trả khách {formatVnd(cashChange)}</strong>
                        )}
                      </span>
                    </div>
                  )}

                  {/* Confirm Payment & Print Stamped Invoice Button */}
                  <button
                    type="button"
                    disabled={
                      isConfirming ||
                      (activeCheckout.paymentMethod === 'CASH' && cashShort > 0)
                    }
                    onClick={handleConfirmAndPrint}
                    className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:via-teal-400 hover:to-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer shadow-[0_8px_28px_rgba(16,185,129,0.3)] transition-all active:scale-[0.99]"
                  >
                    <ShieldCheck className="w-5 h-5" />
                    <span>
                      {isConfirming
                        ? 'Đang xác nhận & đóng dấu...'
                        : 'Xác Nhận Thanh Toán & In Hóa Đơn (Đóng Dấu)'}
                    </span>
                    <Printer className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      Khi bấm xác nhận, hóa đơn sẽ được đóng dấu <strong className="text-rose-600 dark:text-rose-400">“ĐÃ THANH TOÁN”</strong>, tự động mở hộp thoại in và trả bàn về trạng thái trống.
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Dedicated White Printable Portal Root */}
      {isActiveVisible &&
        activeCheckout &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="fnb-receipt-print-root">
              <FnbReceiptPaper
              invoiceNumber={activeCheckout.invoiceNumber}
              tableName={activeCheckout.tableName}
              customerName={activeCheckout.customerName}
              staffName={
                activeCheckout.cashierName ||
                cashierName ||
                activeCheckout.staffName ||
                activeCheckout.initiatedBy
              }
              items={activeCheckout.items}
              subtotal={itemsSubtotal}
              discount={isPaid ? activeCheckout.discount : discountInput}
              cashTendered={displayCashTendered}
              changeAmount={displayCashChange}
              isPaid={isPaid}
              paidAt={activeCheckout.paidAt}
              paidMethod={activeCheckout.paymentMethod}
              transferRef={activeCheckout.transferRef}
              qrDataUrl={qrDataUrl}
              bankShortName={effectiveBankConfig.bankShortName}
              accountNumber={effectiveBankConfig.accountNumber}
              hideShareSection={true}
            />
          </div>,
          document.body
        )}

      {viewingSavedOrder && (
        <FnbReceiptModal
          isOpen={Boolean(viewingSavedOrder)}
          invoiceNumber={viewingSavedOrder.orderNumber}
          tableName={viewingSavedOrder.tableName}
          customerName={viewingSavedOrder.customerName}
          customerPhone={viewingSavedOrder.customerPhone}
          cashierName={viewingSavedOrder.cashierName || cashierName}
          items={viewingSavedOrder.items}
          subtotal={viewingSavedOrder.subtotal}
          discount={viewingSavedOrder.discount}
          initialCashTendered={viewingSavedOrder.cashTendered}
          isPaid={true}
          paidAt={viewingSavedOrder.paidAt || viewingSavedOrder.createdAt}
          paidMethod={viewingSavedOrder.paymentMethod}
          transferRef={viewingSavedOrder.transferRef}
          bankConfig={{
            ...effectiveBankConfig,
            bankShortName: viewingSavedOrder.bankShortName || effectiveBankConfig.bankShortName,
            accountNumber: viewingSavedOrder.accountNumber || effectiveBankConfig.accountNumber,
          }}
          onClose={() => setViewingSavedOrder(null)}
        />
      )}

      {isIdleScreensaver && (
        <PaymentStationScreensaver
          now={now}
          onDismiss={() => {
            setIsIdleScreensaver(false);
            markStationActivity(true);
          }}
          lastPaidSummary={
            activeCheckout?.status === 'PAID'
              ? {
                  tableName: activeCheckout.tableName,
                  total: activeCheckout.total,
                  paymentMethod: activeCheckout.paymentMethod,
                }
              : null
          }
          idleCountdownSeconds={idleSecondsLeft}
        />
      )}
    </div>
  );
};
