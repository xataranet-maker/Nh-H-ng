import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Banknote,
  QrCode,
  CheckCircle2,
  X,
  Settings2,
  ScanLine,
  ShieldCheck,
  Receipt,
  Sparkles,
  Copy,
  Check,
  PackageCheck,
  Printer,
  Share2,
  Gift,
} from 'lucide-react';
import { FnbOrderItem, ShareDiscountConfig } from '../../types';
import {
  BANK_DIRECTORY,
  buildVietQrPayload,
  FnbBankConfig,
  loadFnbBankConfig,
  saveFnbBankConfig,
} from '../../lib/vietQr';
import {
  buildSocialShareUrl,
  getShareableMenuUrl,
  useSyncedShareDiscountConfig,
} from '../../lib/shareDiscount';
import { FnbReceiptModal } from './FnbReceiptModal';

interface FnbPaymentModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  invoiceNumber?: string;
  tableName?: string;
  customerName?: string;
  customerPhone?: string;
  cashierName?: string;
  items: FnbOrderItem[];
  subtotal: number;
  transferMemo: string;
  initialMethod?: 'CASH' | 'VIETQR';
  initialDiscount?: number;
  bankConfig?: FnbBankConfig;
  onUpdateBankConfig?: (cfg: FnbBankConfig) => void;
  shareDiscountConfig?: ShareDiscountConfig;
  onShareDiscountApplied?: (addedDiscount: number, newTotalDiscount: number, platform: string) => void;
  canEditBank?: boolean;
  deliveryMode?: boolean;
  alreadyPaid?: boolean;
  paidMethod?: 'CASH' | 'VIETQR' | 'CARD';
  paidAt?: string;
  initialCashTendered?: number;
  isDelivered?: boolean;
  onConfirmDeliverySuccess?: () => void;
  onClose: () => void;
  onConfirmPayment: (
    paymentMethod: 'CASH' | 'VIETQR',
    discount: number,
    meta?: {
      bankShortName?: string;
      accountNumber?: string;
      transferRef?: string;
      cashTendered?: number;
      changeAmount?: number;
      cashierName?: string;
    }
  ) => void;
}

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

export const FnbPaymentModal: React.FC<FnbPaymentModalProps> = ({
  isOpen,
  title,
  subtitle,
  invoiceNumber,
  tableName,
  customerName,
  customerPhone,
  cashierName,
  items,
  subtotal,
  transferMemo,
  initialMethod = 'VIETQR',
  initialDiscount = 0,
  bankConfig: externalBankConfig,
  onUpdateBankConfig,
  shareDiscountConfig: externalShareDiscountConfig,
  onShareDiscountApplied,
  canEditBank = false,
  deliveryMode = false,
  alreadyPaid = false,
  paidMethod,
  paidAt,
  initialCashTendered,
  isDelivered = false,
  onConfirmDeliverySuccess,
  onClose,
  onConfirmPayment,
}) => {
  const shareConfig = useSyncedShareDiscountConfig(externalShareDiscountConfig);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'VIETQR'>(initialMethod);
  const [discountAmount, setDiscountAmount] = useState<number>(() => Math.max(0, initialDiscount));
  const [modalShareCount, setModalShareCount] = useState<number>(0);
  const [shareToastMsg, setShareToastMsg] = useState<string | null>(null);

  const itemsSubtotal = useMemo(() => {
    const sum = items.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
    return items.length > 0 ? sum : Math.max(0, subtotal);
  }, [items, subtotal]);

  const toppingsSubtotal = useMemo(() => {
    return items.reduce((acc, item) => {
      const perUnit = (item.toppings || []).reduce(
        (s, t) => s + Math.max(0, Number(t.price) || 0),
        0
      );
      return acc + Math.min(item.unitPrice, perUnit) * item.quantity;
    }, 0);
  }, [items]);

  const baseItemsSubtotal = Math.max(0, itemsSubtotal - toppingsSubtotal);
  const netTotal = Math.max(0, itemsSubtotal - Math.max(0, discountAmount));

  const [cashInputStr, setCashInputStr] = useState<string>(() =>
    String(initialCashTendered ?? itemsSubtotal)
  );
  const [hasEditedCash, setHasEditedCash] = useState<boolean>(false);

  const [localBankConfig, setLocalBankConfig] = useState<FnbBankConfig>(
    () => externalBankConfig || loadFnbBankConfig()
  );
  const bankConfig = externalBankConfig || localBankConfig;
  const [showBankEditor, setShowBankEditor] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [showSavedReceiptModal, setShowSavedReceiptModal] = useState(false);

  useEffect(() => {
    if (!externalBankConfig) return;
    setLocalBankConfig((prev) => {
      if (
        prev.bankBin === externalBankConfig.bankBin &&
        prev.bankShortName === externalBankConfig.bankShortName &&
        prev.accountNumber === externalBankConfig.accountNumber &&
        prev.accountName === externalBankConfig.accountName
      ) {
        return prev;
      }
      return externalBankConfig;
    });
  }, [externalBankConfig]);

  // VietQR / Cash Scan Success State
  const [qrScanSuccess, setQrScanSuccess] = useState<{
    transferRef: string;
    paidAt: string;
    amount: number;
    cashTendered: number;
    changeAmount: number;
  } | null>(null);
  const [cashPaidSuccess, setCashPaidSuccess] = useState<{
    transferRef: string;
    paidAt: string;
    amount: number;
    cashTendered: number;
    changeAmount: number;
  } | null>(null);

  const wasOpenRef = React.useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    const initDisc = Math.min(itemsSubtotal, Math.max(0, initialDiscount || 0));
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setPaymentMethod(initialMethod);
      setDiscountAmount(initDisc);
      setModalShareCount(0);
      setShareToastMsg(null);
      setHasEditedCash(false);
      setCashInputStr(
        String(
          initialCashTendered !== undefined
            ? initialCashTendered
            : Math.max(0, itemsSubtotal - initDisc)
        )
      );
      setQrScanSuccess(null);
      setCashPaidSuccess(null);
      setShowBankEditor(false);
      setShowSavedReceiptModal(false);
    } else {
      setDiscountAmount((prev) => Math.max(prev, initDisc));
    }
  }, [isOpen, initialMethod, initialDiscount, itemsSubtotal, initialCashTendered]);

  useEffect(() => {
    if (!isOpen) return;
    if (!hasEditedCash && initialCashTendered === undefined) {
      const nextStr = String(netTotal);
      setCashInputStr((prev) => (prev === nextStr ? prev : nextStr));
    }
  }, [isOpen, netTotal, hasEditedCash, initialCashTendered]);

  const cashTendered = Math.max(0, Number(cashInputStr.replace(/\D/g, '')) || 0);

  const vietQrPayload = useMemo(
    () =>
      buildVietQrPayload({
        bankBin: bankConfig.bankBin,
        accountNumber: bankConfig.accountNumber,
        amount: netTotal,
        memo: transferMemo,
      }),
    [bankConfig.bankBin, bankConfig.accountNumber, netTotal, transferMemo]
  );

  useEffect(() => {
    if (!isOpen || paymentMethod !== 'VIETQR') return;
    let active = true;
    QRCode.toDataURL(vietQrPayload, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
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
  }, [isOpen, paymentMethod, vietQrPayload]);

  const shareTargetUrl = useMemo(() => getShareableMenuUrl(), []);

  if (!isOpen) return null;

  const cashChange = Math.max(0, cashTendered - netTotal);
  const cashShort = Math.max(0, netTotal - cashTendered);

  const shareTextPayload =
    shareConfig.shareMessage ||
    'Đồ uống ngon & không gian cực chill tại QUỲNH TEA! Đặt món ngay để nhận ưu đãi.';

  const handleSocialShareClick = (platformLabel: string) => {
    if (alreadyPaid || !shareConfig.enabled || shareConfig.discountPerShare <= 0) return;
    const maxAllowed = shareConfig.maxSharesPerOrder;
    if (maxAllowed > 0 && modalShareCount >= maxAllowed) {
      setShareToastMsg(
        `Đã đạt giới hạn tối đa ${maxAllowed} lượt chia sẻ giảm giá cho hóa đơn này.`
      );
      window.setTimeout(() => setShareToastMsg(null), 2600);
      return;
    }
    const nextTotalDiscount = Math.min(
      itemsSubtotal,
      discountAmount + shareConfig.discountPerShare
    );
    const added = Math.max(0, nextTotalDiscount - discountAmount);
    setDiscountAmount(nextTotalDiscount);
    setModalShareCount((c) => c + 1);
    onShareDiscountApplied?.(added, nextTotalDiscount, platformLabel);
    setShareToastMsg(
      added > 0
        ? `Đã chia sẻ lên ${platformLabel}! Giảm thêm -${formatVnd(added)} vào hóa đơn.`
        : `Đã ghi nhận chia sẻ lên ${platformLabel}!`
    );
    window.setTimeout(() => setShareToastMsg(null), 3000);
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(bankConfig.accountNumber);
      setCopiedAccount(true);
      window.setTimeout(() => setCopiedAccount(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const commitBankUpdate = (updated: FnbBankConfig) => {
    setLocalBankConfig(updated);
    saveFnbBankConfig(updated);
    onUpdateBankConfig?.(updated);
  };

  const handleBankChange = (bin: string) => {
    if (bin === 'CUSTOM') {
      commitBankUpdate({
        ...bankConfig,
        bankBin: bankConfig.bankBin || '970422',
      });
      return;
    }
    const found = BANK_DIRECTORY.find((b) => b.bin === bin);
    commitBankUpdate({
      ...bankConfig,
      bankBin: bin,
      bankShortName: found?.shortName || bankConfig.bankShortName,
    });
  };

  const handleConfirmCash = () => {
    if (cashTendered < netTotal) return;
    const ref = `TM${Date.now().toString().slice(-6)}`;
    const nowStr = new Date().toLocaleString('vi-VN');
    onConfirmPayment('CASH', Math.max(0, discountAmount), {
      transferRef: ref,
      cashTendered,
      changeAmount: cashChange,
      cashierName,
    });
    setCashPaidSuccess({
      transferRef: ref,
      paidAt: nowStr,
      amount: netTotal,
      cashTendered,
      changeAmount: cashChange,
    });
  };

  const handleSimulateOrConfirmQrSuccess = () => {
    const ref = `FT${Date.now().toString().slice(-8)}`;
    const nowStr = new Date().toLocaleString('vi-VN');
    const resolvedCash = cashTendered >= netTotal ? cashTendered : netTotal;
    const resolvedChange = Math.max(0, resolvedCash - netTotal);
    setQrScanSuccess({
      transferRef: ref,
      paidAt: nowStr,
      amount: netTotal,
      cashTendered: resolvedCash,
      changeAmount: resolvedChange,
    });
    onConfirmPayment('VIETQR', Math.max(0, discountAmount), {
      bankShortName: bankConfig.bankShortName,
      accountNumber: bankConfig.accountNumber,
      transferRef: ref,
      cashTendered: resolvedCash,
      changeAmount: resolvedChange,
      cashierName,
    });
  };

  const quickCashOptions = Array.from(
    new Set([
      netTotal,
      Math.ceil(netTotal / 50000) * 50000,
      Math.ceil(netTotal / 100000) * 100000,
      200000,
      500000,
    ])
  )
    .filter((v) => v >= netTotal && v > 0)
    .sort((a, b) => a - b)
    .slice(0, 5);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#0b1324] border border-amber-500/40 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/90 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-amber-400 shrink-0" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">{title}</h3>
            </div>
            {subtitle && (
              <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-4">
          {/* If VietQR or Cash payment succeeded inside modal, show verified receipt state */}
          {qrScanSuccess || cashPaidSuccess ? (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-500/45 p-6 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shadow-[0_0_30px_rgba(16,185,129,0.25)]">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-300 font-extrabold">
                  {qrScanSuccess
                    ? 'ĐÃ NHẬN ĐỦ · TỰ ĐỘNG LƯU HÓA ĐƠN (VIETQR)'
                    : 'ĐÃ NHẬN ĐỦ · TỰ ĐỘNG LƯU HÓA ĐƠN (TIỀN MẶT)'}
                </div>
                <h4 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Đã Nhận Đủ {formatVnd((qrScanSuccess || cashPaidSuccess)!.amount)}
                </h4>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  Hóa đơn đã được tự động lưu đầy đủ thông tin khách hàng, chi tiết {items.length} món, thanh toán &amp; tiền thừa vào hệ thống.
                </p>
              </div>

              <div className="max-w-md mx-auto rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2 text-left text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-400">Mã hóa đơn / Bàn</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {invoiceNumber || 'HD-MOI'} · {tableName || title}
                  </span>
                </div>
                {customerName && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">Khách hàng</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {customerName}
                      {customerPhone ? ` · ${customerPhone}` : ''}
                    </span>
                  </div>
                )}
                {cashierName && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">Thu ngân xác nhận</span>
                    <span className="font-semibold text-sky-800 dark:text-cyan-200">{cashierName}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-400">Mã giao dịch</span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                    {(qrScanSuccess || cashPaidSuccess)!.transferRef}
                  </span>
                </div>
                {qrScanSuccess ? (
                  <>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Ngân hàng nhận</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {bankConfig.bankShortName} · {bankConfig.accountNumber}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Nội dung</span>
                      <span className="font-mono text-sky-700 dark:text-cyan-300">{transferMemo}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">Hình thức</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                      {deliveryMode ? 'Tiền mặt (COD)' : 'Tiền mặt tại quầy'}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Số tiền cần thanh toán</span>
                  <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                    {formatVnd((qrScanSuccess || cashPaidSuccess)!.amount)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-400">Số tiền khách đưa</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {formatVnd((qrScanSuccess || cashPaidSuccess)!.cashTendered)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-400">Số tiền thừa trả khách</span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                    {formatVnd((qrScanSuccess || cashPaidSuccess)!.changeAmount)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-400">Thời gian lưu</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">
                    {(qrScanSuccess || cashPaidSuccess)!.paidAt}
                  </span>
                </div>
              </div>

              {deliveryMode && onConfirmDeliverySuccess ? (
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  {!isDelivered ? (
                    <button
                      type="button"
                      onClick={() => {
                        onConfirmDeliverySuccess();
                        onClose();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer shadow-lg"
                    >
                      <PackageCheck className="w-4 h-4" />
                      <span>Xác Nhận Giao Thành Công</span>
                    </button>
                  ) : (
                    <span className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-800 dark:text-emerald-200 font-bold text-xs inline-flex items-center gap-1.5">
                      <PackageCheck className="w-4 h-4" />
                      <span>Đơn đã xác nhận giao thành công</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowSavedReceiptModal(true)}
                    className="px-4 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-sky-800 dark:text-cyan-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Xem &amp; In Hóa Đơn</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowSavedReceiptModal(true)}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer shadow-lg"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Xem &amp; In Hóa Đơn Đã Lưu</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-6 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-bold text-xs cursor-pointer"
                  >
                    Hoàn Tất &amp; Đóng
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Itemized Bill Summary */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-3.5 py-2 bg-white dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  <span>Chi Tiết Món Đã Đặt ({items.length})</span>
                  <span>Thành Tiền</span>
                </div>
                <div className="max-h-40 overflow-y-auto custom-scrollbar divide-y divide-slate-200 dark:divide-slate-800/70">
                  {items.map((item) => {
                    const toppingPerUnit = (item.toppings || []).reduce(
                      (s, t) => s + Math.max(0, Number(t.price) || 0),
                      0
                    );
                    const hasToppingPrices =
                      item.toppings &&
                      item.toppings.length > 0 &&
                      toppingPerUnit > 0 &&
                      item.unitPrice >= toppingPerUnit;
                    const baseUnitPrice = hasToppingPrices
                      ? item.unitPrice - toppingPerUnit
                      : item.unitPrice;
                    return (
                      <div
                        key={item.id}
                        className="px-3.5 py-2 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            <span className="font-mono text-amber-700 dark:text-amber-300 mr-1.5">
                              {item.quantity}x
                            </span>
                            {item.name}
                          </div>
                          <div className="text-[10px] text-slate-600 dark:text-slate-400 font-mono">
                            {hasToppingPrices ? 'Giá món:' : 'Đơn giá:'} {formatVnd(baseUnitPrice)}
                            {item.size ? ` · Size ${item.size}` : ''}
                          </div>
                          {item.toppings && item.toppings.length > 0 && (
                            <div className="text-[10px] text-amber-300/95 font-mono mt-0.5">
                              + Topping:{' '}
                              {item.toppings
                                .map((t) =>
                                  t.price > 0 ? `${t.name} (+${formatVnd(t.price)})` : t.name
                                )
                                .join(', ')}
                              {toppingPerUnit > 0 && (
                                <span className="text-amber-800 dark:text-amber-200 font-bold">
                                  {' '}
                                  = +{formatVnd(toppingPerUnit * item.quantity)}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums block">
                            {formatVnd(item.unitPrice * item.quantity)}
                          </span>
                          {hasToppingPrices && (
                            <span className="text-[10px] font-mono text-amber-300/90 tabular-nums">
                              (Món {formatVnd(baseUnitPrice * item.quantity)} + TP{' '}
                              {formatVnd(toppingPerUnit * item.quantity)})
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="px-3.5 py-2.5 bg-white dark:bg-slate-900/70 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                  {toppingsSubtotal > 0 ? (
                    <>
                      <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                        <span>Tiền món chính</span>
                        <span className="font-mono tabular-nums">{formatVnd(baseItemsSubtotal)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-amber-700 dark:text-amber-300">
                        <span>Tiền topping thêm</span>
                        <span className="font-mono font-bold tabular-nums">
                          +{formatVnd(toppingsSubtotal)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-slate-800 dark:text-slate-200 font-semibold pt-1 border-t border-slate-200 dark:border-slate-800/80">
                        <span>Tổng tiền (Món + Topping)</span>
                        <span className="font-mono tabular-nums">{formatVnd(itemsSubtotal)}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                      <span>Tổng tiền các món</span>
                      <span className="font-mono tabular-nums">{formatVnd(itemsSubtotal)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-slate-600 dark:text-slate-400">Giảm giá / Chia sẻ MXH (VNĐ)</label>
                    <input
                      type="number"
                      min={0}
                      max={itemsSubtotal}
                      step={1000}
                      value={discountAmount}
                      onChange={(e) =>
                        setDiscountAmount(
                          Math.min(itemsSubtotal, Math.max(0, Number(e.target.value) || 0))
                        )
                      }
                      className="w-28 text-right rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2 py-1 font-mono text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  {!alreadyPaid && shareConfig.enabled && shareConfig.discountPerShare > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                        <span className="inline-flex items-center gap-1 text-pink-700 dark:text-pink-300 font-bold">
                          <Gift className="w-3 h-3 shrink-0" />
                          <span>
                            Chia sẻ trang lên MXH giảm ngay -{formatVnd(shareConfig.discountPerShare)}/lần
                          </span>
                        </span>
                        <span className="text-slate-600 dark:text-slate-400 font-mono">
                          Đã chia sẻ: {modalShareCount}
                          {shareConfig.maxSharesPerOrder > 0
                            ? `/${shareConfig.maxSharesPerOrder}`
                            : ''}{' '}
                          lần
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href={buildSocialShareUrl('facebook', shareTargetUrl, shareTextPayload)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleSocialShareClick('Facebook')}
                          className="px-2.5 py-1 rounded-lg bg-blue-500/20 hover:bg-blue-500/35 border border-blue-400/45 text-blue-800 dark:text-blue-200 font-bold text-[10px] inline-flex items-center gap-1 transition-colors"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>Facebook (-{formatVnd(shareConfig.discountPerShare)})</span>
                        </a>
                        <a
                          href={buildSocialShareUrl('zalo', shareTargetUrl, shareTextPayload)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleSocialShareClick('Zalo')}
                          className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/45 text-sky-800 dark:text-sky-200 font-bold text-[10px] inline-flex items-center gap-1 transition-colors"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>Zalo (-{formatVnd(shareConfig.discountPerShare)})</span>
                        </a>
                        <a
                          href={buildSocialShareUrl('threads', shareTargetUrl, shareTextPayload)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleSocialShareClick('Threads')}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-600 text-slate-800 dark:text-slate-200 font-bold text-[10px] inline-flex items-center gap-1 transition-colors"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>Threads</span>
                        </a>
                        <a
                          href={buildSocialShareUrl('telegram', shareTargetUrl, shareTextPayload)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleSocialShareClick('Telegram')}
                          className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/45 text-sky-800 dark:text-cyan-200 font-bold text-[10px] inline-flex items-center gap-1 transition-colors"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>Telegram</span>
                        </a>
                      </div>
                      {shareToastMsg && (
                        <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold">
                          {shareToastMsg}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 3-Box Payment Amount Calculator (Always visible for every invoice) */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-amber-500/35 p-3.5 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400 font-semibold">
                      Số tiền cần thanh toán
                    </div>
                    <div className="text-lg font-extrabold font-mono text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
                      {formatVnd(netTotal)}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-cyan-500/45">
                    <label className="block text-[10px] uppercase tracking-wider text-sky-700 dark:text-cyan-300 font-semibold">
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
                      className="w-full mt-0.5 bg-transparent border-b border-slate-300 dark:border-slate-700 focus:border-cyan-400 text-lg font-extrabold font-mono text-slate-900 dark:text-white tabular-nums focus:outline-none"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-emerald-500/40">
                    <div className="text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400 font-semibold">
                      {cashShort > 0 ? 'Còn thiếu' : 'Số tiền thừa trả khách'}
                    </div>
                    <div
                      className={`text-lg font-extrabold font-mono tabular-nums mt-0.5 ${
                        cashShort > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {cashShort > 0 ? formatVnd(cashShort) : formatVnd(cashChange)}
                    </div>
                  </div>
                </div>

                {quickCashOptions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-slate-600 dark:text-slate-400 mr-1">Khách đưa nhanh:</span>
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
                        {amt === netTotal ? `Đủ (${formatVnd(amt)})` : formatVnd(amt)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {alreadyPaid ? (
                <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-500/45 p-5 text-center space-y-3">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Hóa đơn đã thanh toán (
                      {paidMethod === 'VIETQR'
                        ? 'Chuyển khoản QR'
                        : paidMethod === 'CASH'
                        ? 'Tiền mặt'
                        : 'Đã thu'}
                      ){paidAt ? ` · ${paidAt}` : ''}
                    </span>
                  </div>

                  {deliveryMode && onConfirmDeliverySuccess ? (
                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                      {!isDelivered ? (
                        <button
                          type="button"
                          onClick={() => {
                            onConfirmDeliverySuccess();
                            onClose();
                          }}
                          className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer shadow-lg"
                        >
                          <PackageCheck className="w-4 h-4" />
                          <span>Xác Nhận Giao Thành Công</span>
                        </button>
                      ) : (
                        <span className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-800 dark:text-emerald-200 font-bold text-xs inline-flex items-center gap-1.5">
                          <PackageCheck className="w-4 h-4" />
                          <span>Đơn hàng đã giao thành công</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer"
                      >
                        Đóng
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-6 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      Đóng
                    </button>
                  )}
                </div>
              ) : (
                <>

              {/* Payment Method Selector */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('CASH')}
                  className={`p-3 rounded-xl border flex items-center justify-center gap-2 font-bold transition-all cursor-pointer ${
                    paymentMethod === 'CASH'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-800 dark:text-emerald-200 shadow-lg shadow-emerald-950/40'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Banknote className="w-4 h-4" />
                  <span>Trả Tiền Mặt</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('VIETQR')}
                  className={`p-3 rounded-xl border flex items-center justify-center gap-2 font-bold transition-all cursor-pointer ${
                    paymentMethod === 'VIETQR'
                      ? 'bg-cyan-500/20 border-cyan-400 text-sky-800 dark:text-cyan-200 shadow-lg shadow-cyan-950/40'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>Chuyển Khoản QR Ngân Hàng</span>
                </button>
              </div>

              {/* Method 1: Cash */}
              {paymentMethod === 'CASH' ? (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/85 border border-emerald-500/30 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-emerald-700 dark:text-emerald-300">
                      Thanh Toán Bằng Tiền Mặt
                    </span>
                    <span className="text-slate-700 dark:text-slate-300 font-mono">
                      Khách đưa: <strong className="text-slate-900 dark:text-white">{formatVnd(cashTendered)}</strong> ·{' '}
                      {cashShort > 0 ? (
                        <strong className="text-rose-600 dark:text-rose-400">Thiếu {formatVnd(cashShort)}</strong>
                      ) : (
                        <strong className="text-emerald-600 dark:text-emerald-400">Trả lại {formatVnd(cashChange)}</strong>
                      )}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={cashShort > 0}
                    onClick={handleConfirmCash}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Xác Nhận Đã Thu Tiền Mặt ({formatVnd(netTotal)})</span>
                  </button>
                </div>
              ) : (
                /* Method 2: Bank Transfer VietQR */
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-cyan-500/35 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-sky-700 dark:text-cyan-300 font-bold">
                      <ScanLine className="w-4 h-4" />
                      <span>Mã QR Chuyển Khoản Ngân Hàng (VietQR)</span>
                    </div>
                    {canEditBank ? (
                      <button
                        type="button"
                        onClick={() => setShowBankEditor((prev) => !prev)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold cursor-pointer"
                      >
                        <Settings2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span>{showBankEditor ? 'Ẩn cấu hình TK' : 'Sửa Ngân hàng & STK'}</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        TK do Admin cấu hình
                      </span>
                    )}
                  </div>

                  {canEditBank && showBankEditor && (
                    <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-500/30 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[10px] text-slate-600 dark:text-slate-400 mb-1">Ngân hàng</label>
                          <select
                            value={
                              BANK_DIRECTORY.some((b) => b.bin === bankConfig.bankBin)
                                ? bankConfig.bankBin
                                : 'CUSTOM'
                            }
                            onChange={(e) => handleBankChange(e.target.value)}
                            className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-xs text-slate-900 dark:text-white"
                          >
                            {BANK_DIRECTORY.map((bank) => (
                              <option key={bank.bin} value={bank.bin}>
                                {bank.shortName}
                              </option>
                            ))}
                            <option value="CUSTOM">Ngân hàng khác...</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-600 dark:text-slate-400 mb-1">
                            Số tài khoản
                          </label>
                          <input
                            type="text"
                            value={bankConfig.accountNumber}
                            onChange={(e) =>
                              commitBankUpdate({
                                ...bankConfig,
                                accountNumber: e.target.value.replace(/\s+/g, ''),
                              })
                            }
                            className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-600 dark:text-slate-400 mb-1">
                            Chủ tài khoản
                          </label>
                          <input
                            type="text"
                            value={bankConfig.accountName}
                            onChange={(e) =>
                              commitBankUpdate({
                                ...bankConfig,
                                accountName: e.target.value.toUpperCase(),
                              })
                            }
                            className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] text-slate-600 dark:text-slate-400 mb-1">
                            Tên ngân hàng hiển thị
                          </label>
                          <input
                            type="text"
                            value={bankConfig.bankShortName}
                            onChange={(e) =>
                              commitBankUpdate({
                                ...bankConfig,
                                bankShortName: e.target.value,
                              })
                            }
                            className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-600 dark:text-slate-400 mb-1">
                            Mã BIN NAPAS (6 số)
                          </label>
                          <input
                            type="text"
                            value={bankConfig.bankBin}
                            onChange={(e) =>
                              commitBankUpdate({
                                ...bankConfig,
                                bankBin: e.target.value.replace(/\D/g, '').slice(0, 8),
                              })
                            }
                            className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    {/* QR Image Card */}
                    <div className="sm:col-span-5 flex flex-col items-center">
                      <div className="p-3 rounded-2xl bg-white border-4 border-cyan-400/50 shadow-[0_0_30px_rgba(34,211,238,0.18)]">
                        {qrDataUrl ? (
                          <img
                            src={qrDataUrl}
                            alt={`Mã QR chuyển khoản ${formatVnd(netTotal)}`}
                            className="w-44 h-44 object-contain select-none"
                          />
                        ) : (
                          <div className="w-44 h-44 flex items-center justify-center text-slate-500 text-xs">
                            Đang tạo mã QR...
                          </div>
                        )}
                      </div>
                      <div className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-semibold text-sky-700 dark:text-cyan-300">
                        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                        <span>Đang chờ khách quét QR ngân hàng...</span>
                      </div>
                    </div>

                    {/* Bank Details & Amount */}
                    <div className="sm:col-span-7 space-y-2.5">
                      <div className="p-3 rounded-xl bg-gradient-to-br from-sky-50 to-white dark:from-cyan-950/50 dark:to-slate-900 border border-sky-200 dark:border-cyan-500/35">
                        <div className="text-[10px] uppercase tracking-wider text-sky-700 dark:text-cyan-300 font-semibold">
                          Số tiền cần thanh toán
                        </div>
                        <div className="text-2xl font-extrabold font-mono text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
                          {formatVnd(netTotal)}
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-1.5 text-[11px]">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-600 dark:text-slate-400">Ngân hàng:</span>
                          <span className="font-bold text-slate-900 dark:text-white">{bankConfig.bankShortName}</span>
                        </div>
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-slate-600 dark:text-slate-400">Số tài khoản:</span>
                          <button
                            type="button"
                            onClick={handleCopyAccount}
                            className="inline-flex items-center gap-1 font-mono font-bold text-sky-700 dark:text-cyan-300 hover:text-cyan-200 cursor-pointer"
                            title="Sao chép số tài khoản"
                          >
                            <span>{bankConfig.accountNumber}</span>
                            {copiedAccount ? (
                              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-600 dark:text-slate-400">Chủ tài khoản:</span>
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {bankConfig.accountName}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                          <span className="text-slate-600 dark:text-slate-400">Nội dung CK:</span>
                          <span className="font-mono font-semibold text-amber-800 dark:text-amber-200">
                            {transferMemo}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleSimulateOrConfirmQrSuccess}
                        className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>Khách Quét QR Thành Công · Xác Nhận Thanh Toán</span>
                      </button>

                      <div className="flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-slate-400">
                        <Sparkles className="w-3 h-3 text-sky-600 dark:text-cyan-400 shrink-0" />
                        <span>
                          Mã QR chuẩn VietQR tự động điền sẵn số tiền {formatVnd(netTotal)} và nội dung chuyển khoản.
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
                </>
              )}
            </>
          )}
        </div>
      </div>

      {showSavedReceiptModal && (qrScanSuccess || cashPaidSuccess) && (
        <FnbReceiptModal
          isOpen={showSavedReceiptModal}
          invoiceNumber={invoiceNumber || (qrScanSuccess || cashPaidSuccess)!.transferRef}
          tableName={tableName || title}
          customerName={customerName || 'Khách Tại Bàn'}
          customerPhone={customerPhone}
          staffName={cashierName}
          cashierName={cashierName}
          transferRef={(qrScanSuccess || cashPaidSuccess)!.transferRef}
          items={items}
          subtotal={itemsSubtotal}
          discount={discountAmount}
          initialCashTendered={(qrScanSuccess || cashPaidSuccess)!.cashTendered}
          isPaid={true}
          paidAt={(qrScanSuccess || cashPaidSuccess)!.paidAt}
          paidMethod={qrScanSuccess ? 'VIETQR' : 'CASH'}
          bankConfig={bankConfig}
          onClose={() => setShowSavedReceiptModal(false)}
        />
      )}
    </div>
  );
};
