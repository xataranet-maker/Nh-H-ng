import React, { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  X,
  Printer,
  Share2,
  Copy,
  Check,
  CheckCircle2,
  Receipt,
  Gift,
} from 'lucide-react';
import { FnbOrderItem, ShareDiscountConfig } from '../../types';
import { buildVietQrPayload, FnbBankConfig, loadFnbBankConfig } from '../../lib/vietQr';
import { numberToVietnameseWords } from '../../lib/numberToWords';
import { getPublicShareOrigin } from '../../lib/staffQr';
import { buildSocialShareUrl, getShareableMenuUrl, useSyncedShareDiscountConfig } from '../../lib/shareDiscount';
import { FnbReceiptPaper, triggerFnbReceiptPrint } from './FnbReceiptPaper';

interface FnbReceiptModalProps {
  isOpen: boolean;
  invoiceNumber?: string;
  tableName: string;
  customerName?: string;
  customerPhone?: string;
  staffName?: string;
  items: FnbOrderItem[];
  subtotal: number;
  discount?: number;
  initialCashTendered?: number;
  cashierName?: string;
  transferRef?: string;
  isPaid?: boolean;
  paidAt?: string;
  paidMethod?: 'CASH' | 'VIETQR' | 'CARD';
  bankConfig?: FnbBankConfig;
  shareDiscountConfig?: ShareDiscountConfig;
  onApplyShareDiscount?: (addedDiscount: number, nextTotalDiscount: number, platform: string) => void;
  onConfirmPaidReceipt?: (meta: {
    paymentMethod: 'CASH' | 'VIETQR';
    cashTendered: number;
    changeAmount: number;
    transferRef: string;
    discount?: number;
  }) => void;
  onClose: () => void;
}

export const FnbReceiptModal: React.FC<FnbReceiptModalProps> = ({
  isOpen,
  invoiceNumber = 'HD54',
  tableName,
  customerName,
  customerPhone,
  staffName,
  items,
  subtotal,
  discount = 0,
  initialCashTendered,
  cashierName,
  transferRef,
  isPaid = false,
  paidAt,
  paidMethod,
  bankConfig: externalBankConfig,
  shareDiscountConfig: externalShareConfig,
  onApplyShareDiscount,
  onConfirmPaidReceipt,
  onClose,
}) => {
  const bankConfig = externalBankConfig || loadFnbBankConfig();
  const shareConfig = useSyncedShareDiscountConfig(externalShareConfig);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [shareSuccess, setShareSuccess] = useState<string | null>(null);
  const [selectedPayMethod, setSelectedPayMethod] = useState<'CASH' | 'VIETQR'>('CASH');
  const [confirmedSavedLocal, setConfirmedSavedLocal] = useState(false);
  const [extraShareDiscount, setExtraShareDiscount] = useState<number>(0);
  const [receiptShareCount, setReceiptShareCount] = useState<number>(0);

  const itemsTotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const toppingsSubtotal = items.reduce((sum, i) => {
    const perUnit = (i.toppings || []).reduce(
      (s, t) => s + Math.max(0, Number(t.price) || 0),
      0
    );
    return sum + Math.min(i.unitPrice, perUnit) * i.quantity;
  }, 0);
  const calculatedSubtotal = items.length > 0 ? itemsTotal : Math.max(0, subtotal);
  const baseItemsSubtotal = Math.max(0, calculatedSubtotal - toppingsSubtotal);
  const effectiveDiscount = Math.min(
    calculatedSubtotal,
    Math.max(0, discount) + extraShareDiscount
  );
  const netTotal = Math.max(0, calculatedSubtotal - effectiveDiscount);
  const amountInWords = numberToVietnameseWords(netTotal);
  const nowStr = paidAt || new Date().toLocaleString('vi-VN');

  const [cashInputStr, setCashInputStr] = useState<string>(() =>
    String(initialCashTendered ?? netTotal)
  );

  const wasOpenReceiptRef = React.useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      wasOpenReceiptRef.current = null;
      return;
    }
    if (wasOpenReceiptRef.current !== invoiceNumber) {
      wasOpenReceiptRef.current = invoiceNumber;
      setExtraShareDiscount(0);
      setReceiptShareCount(0);
      setCashInputStr(
        String(initialCashTendered ?? Math.max(0, calculatedSubtotal - Math.max(0, discount)))
      );
      setConfirmedSavedLocal(false);
      setSelectedPayMethod('CASH');
    }
  }, [isOpen, invoiceNumber, initialCashTendered, calculatedSubtotal, discount]);

  useEffect(() => {
    if (isOpen && initialCashTendered === undefined) {
      const nextStr = String(netTotal);
      setCashInputStr((prev) => (prev === nextStr ? prev : nextStr));
    }
  }, [isOpen, netTotal, initialCashTendered]);

  const cashTendered = Math.max(0, Number(cashInputStr.replace(/\D/g, '')) || 0);
  const cashChange = Math.max(0, cashTendered - netTotal);
  const cashShort = Math.max(0, netTotal - cashTendered);
  const effectiveIsPaid = isPaid || confirmedSavedLocal;

  const quickCashOptions = useMemo(
    () =>
      Array.from(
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
        .slice(0, 5),
    [netTotal]
  );

  const invoiceShareUrl = useMemo(() => {
    const origin = getPublicShareOrigin();
    const cleanId = encodeURIComponent(invoiceNumber || '');
    return `${origin}?invoice=${cleanId}`;
  }, [invoiceNumber]);

  const vietQrPayload = useMemo(
    () =>
      buildVietQrPayload({
        bankBin: bankConfig.bankBin,
        accountNumber: bankConfig.accountNumber,
        amount: netTotal,
        memo: `TT ${tableName} ${invoiceNumber}`,
      }),
    [bankConfig.bankBin, bankConfig.accountNumber, netTotal, tableName, invoiceNumber]
  );

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    QRCode.toDataURL(vietQrPayload, {
      width: 240,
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
  }, [isOpen, vietQrPayload]);

  const menuShareUrl = useMemo(() => getShareableMenuUrl(), []);

  if (!isOpen) return null;

  const handlePrint = () => {
    triggerFnbReceiptPrint();
  };

  const handleCopyInvoiceText = async () => {
    try {
      const textSummary = [
        `=== QUỲNH TEA · TEA & CAFE ===`,
        `ĐC: 1 Tràng Tiền, Hoàn Kiếm, Hà Nội`,
        `ĐT: 0904 123 456`,
        `HÓA ĐƠN THANH TOÁN: ${invoiceNumber} (${nowStr})`,
        `Bàn / Khách: ${tableName} · ${customerName || 'Khách vãng lai'} ${customerPhone ? `(${customerPhone})` : ''}`,
        `----------------------------------------`,
        ...items.flatMap((i) => {
          const tpPerUnit = (i.toppings || []).reduce(
            (s, t) => s + Math.max(0, Number(t.price) || 0),
            0
          );
          const hasPricedTp = i.toppings && i.toppings.length > 0 && tpPerUnit > 0 && i.unitPrice >= tpPerUnit;
          const baseUnit = hasPricedTp ? i.unitPrice - tpPerUnit : i.unitPrice;
          const lines = [
            `${i.name}${i.size ? ` [${i.size}]` : ''} x${i.quantity} : ${(baseUnit * i.quantity).toLocaleString('vi-VN')}đ`,
          ];
          if (i.toppings && i.toppings.length > 0) {
            i.toppings.forEach((t) => {
              const tpAmt = Math.max(0, Number(t.price) || 0) * i.quantity;
              lines.push(
                `  + Topping: ${t.name}${tpAmt > 0 ? ` (+${tpAmt.toLocaleString('vi-VN')}đ)` : ''}`
              );
            });
          }
          return lines;
        }),
        `----------------------------------------`,
        ...(toppingsSubtotal > 0
          ? [
              `Tiền món chính: ${baseItemsSubtotal.toLocaleString('vi-VN')}đ`,
              `Tiền topping: +${toppingsSubtotal.toLocaleString('vi-VN')}đ`,
            ]
          : []),
        `Số tiền cần thanh toán: ${netTotal.toLocaleString('vi-VN')}đ`,
        `Số tiền khách đưa: ${cashTendered.toLocaleString('vi-VN')}đ`,
        cashShort > 0
          ? `Còn thiếu: ${cashShort.toLocaleString('vi-VN')}đ`
          : `Số tiền thừa trả khách: ${cashChange.toLocaleString('vi-VN')}đ`,
        `(${amountInWords})`,
        `Trạng thái: ${isPaid ? `Đã thanh toán (${paidMethod || 'CASH'})` : 'Chưa thanh toán'}`,
        `Tra cứu trực tuyến: ${invoiceShareUrl}`,
        `Cảm ơn quý khách đã ủng hộ!`,
      ].join('\n');

      await navigator.clipboard.writeText(textSummary);
      setCopiedLink(true);
      setShareSuccess('Đã sao chép toàn bộ nội dung hóa đơn!');
      window.setTimeout(() => {
        setCopiedLink(false);
        setShareSuccess(null);
      }, 2500);
    } catch {
      // fallback
    }
  };

  const handleCopyInvoiceLink = async () => {
    try {
      await navigator.clipboard.writeText(invoiceShareUrl);
      setCopiedShareLink(true);
      setShareSuccess('Đã sao chép link tra cứu hóa đơn trực tuyến!');
      window.setTimeout(() => {
        setCopiedShareLink(false);
        setShareSuccess(null);
      }, 2500);
    } catch {
      // fallback
    }
  };

  const socialShareMessage =
    shareConfig.shareMessage ||
    `Hóa đơn ${invoiceNumber} (${tableName}) tại QUỲNH TEA!`;

  const applyShareDiscountForPlatform = (platformLabel: string): number => {
    if (effectiveIsPaid || !shareConfig.enabled || shareConfig.discountPerShare <= 0) return 0;
    const maxAllowed = shareConfig.maxSharesPerOrder;
    if (maxAllowed > 0 && receiptShareCount >= maxAllowed) {
      setShareSuccess(
        `Đã chia sẻ ${platformLabel} (đạt tối đa ${maxAllowed} lượt giảm giá trên hóa đơn này).`
      );
      window.setTimeout(() => setShareSuccess(null), 2800);
      return 0;
    }
    const nextTotal = Math.min(
      calculatedSubtotal,
      effectiveDiscount + shareConfig.discountPerShare
    );
    const added = Math.max(0, nextTotal - effectiveDiscount);
    if (!onApplyShareDiscount) {
      setExtraShareDiscount((prev) => prev + added);
    }
    setReceiptShareCount((c) => c + 1);
    onApplyShareDiscount?.(added, nextTotal, platformLabel);
    return added;
  };

  const handleShareSocial = async (platform: 'zalo' | 'facebook' | 'whatsapp' | 'native') => {
    const summaryText = `Hóa đơn ${invoiceNumber} (${tableName}) - ${netTotal.toLocaleString('vi-VN')}đ [${effectiveIsPaid ? 'ĐÃ THANH TOÁN' : 'CHỜ THANH TOÁN'}]. ${socialShareMessage} ${menuShareUrl}`;
    const platformName =
      platform === 'zalo'
        ? 'Zalo'
        : platform === 'facebook'
        ? 'Facebook'
        : platform === 'whatsapp'
        ? 'WhatsApp'
        : 'Ứng dụng ĐT';

    if (platform === 'native' && typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `QUỲNH TEA · Hóa Đơn ${invoiceNumber}`,
          text: summaryText,
          url: menuShareUrl,
        });
        const added = applyShareDiscountForPlatform(platformName);
        setShareSuccess(
          added > 0
            ? `Đã chia sẻ thành công! Giảm ngay -${added.toLocaleString('vi-VN')}đ vào hóa đơn.`
            : 'Đã mở chia sẻ thành công!'
        );
        window.setTimeout(() => setShareSuccess(null), 2800);
        return;
      } catch {
        // User cancelled or unsupported
      }
    }

    if (platform === 'zalo') {
      try {
        await navigator.clipboard.writeText(`${summaryText}\n${invoiceShareUrl}`);
      } catch {
        // ignore clipboard error
      }
    }

    const added = applyShareDiscountForPlatform(platformName);
    setShareSuccess(
      added > 0
        ? `Đã chia sẻ lên ${platformName}! Giảm ngay -${added.toLocaleString('vi-VN')}đ vào hóa đơn.`
        : `Đã mở trang chia sẻ ${platformName}!`
    );
    window.setTimeout(() => setShareSuccess(null), 2800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#0b1324] border border-amber-500/40 shadow-2xl overflow-hidden max-h-[94dvh] flex flex-col text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Actions */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 print:hidden">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Receipt className="w-4 h-4 text-amber-400" />
            <span>Hóa Đơn &amp; In / Chia Sẻ (Thermal Receipt)</span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold inline-flex items-center gap-1.5 cursor-pointer shadow"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In Hóa Đơn</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Thermal Receipt Body */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar bg-slate-50 dark:bg-slate-950 text-slate-900 flex flex-col items-center gap-4">
          {/* Interactive 3-Box Payment Summary */}
          <div className="w-full max-w-[420px] rounded-xl bg-white dark:bg-slate-900/95 border border-amber-500/35 p-3.5 text-slate-900 dark:text-slate-100 space-y-2.5 print:hidden">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400 font-semibold">
                  Số tiền cần thanh toán
                </div>
                <div className="text-sm font-black font-mono text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
                  {netTotal.toLocaleString('vi-VN')}đ
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-cyan-500/40 p-2.5">
                <label className="block text-[10px] uppercase tracking-wider text-sky-700 dark:text-cyan-300 font-semibold">
                  Số tiền khách đưa
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cashInputStr}
                  onChange={(e) => setCashInputStr(e.target.value.replace(/\D/g, ''))}
                  placeholder="0"
                  className="w-full mt-0.5 bg-transparent border-b border-slate-300 dark:border-slate-700 focus:border-cyan-400 text-sm font-black font-mono text-slate-900 dark:text-white tabular-nums focus:outline-none"
                />
              </div>

              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-emerald-500/35 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400 font-semibold">
                  {cashShort > 0 ? 'Còn thiếu' : 'Số tiền thừa trả khách'}
                </div>
                <div
                  className={`text-sm font-black font-mono tabular-nums mt-0.5 ${
                    cashShort > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {cashShort > 0
                    ? `${cashShort.toLocaleString('vi-VN')}đ`
                    : `${cashChange.toLocaleString('vi-VN')}đ`}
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
                    onClick={() => setCashInputStr(String(amt))}
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold cursor-pointer ${
                      cashTendered === amt
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-800 dark:text-emerald-200'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {amt === netTotal ? `Đủ (${amt.toLocaleString('vi-VN')}đ)` : `${amt.toLocaleString('vi-VN')}đ`}
                  </button>
                ))}
              </div>
            )}

            {effectiveIsPaid ? (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-300 font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Đã nhận đủ · Hóa đơn đã được lưu đầy đủ thông tin</span>
                </span>
                {transferRef && <span className="font-mono text-sky-700 dark:text-cyan-300">{transferRef}</span>}
              </div>
            ) : onConfirmPaidReceipt ? (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setSelectedPayMethod('CASH')}
                    className={`px-2 py-1 rounded font-bold cursor-pointer ${
                      selectedPayMethod === 'CASH'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Tiền mặt
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPayMethod('VIETQR')}
                    className={`px-2 py-1 rounded font-bold cursor-pointer ${
                      selectedPayMethod === 'VIETQR'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    QR Ngân hàng
                  </button>
                </div>

                <button
                  type="button"
                  disabled={cashShort > 0}
                  onClick={() => {
                    const ref =
                      selectedPayMethod === 'VIETQR'
                        ? `FT${Date.now().toString().slice(-8)}`
                        : `TM${Date.now().toString().slice(-6)}`;
                    onConfirmPaidReceipt({
                      paymentMethod: selectedPayMethod,
                      cashTendered,
                      changeAmount: cashChange,
                      transferRef: ref,
                      discount: effectiveDiscount,
                    });
                    setConfirmedSavedLocal(true);
                    setShareSuccess('Đã xác nhận nhận đủ và tự động lưu hóa đơn đầy đủ thông tin!');
                    window.setTimeout(() => setShareSuccess(null), 3000);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-extrabold text-[11px] inline-flex items-center gap-1.5 cursor-pointer shadow"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Xác Nhận Đã Nhận Đủ &amp; Lưu Hóa Đơn</span>
                </button>
              </div>
            ) : null}
          </div>

          <FnbReceiptPaper
            invoiceNumber={invoiceNumber}
            tableName={tableName}
            customerName={customerName}
            customerPhone={customerPhone}
            staffName={cashierName || staffName}
            items={items}
            subtotal={calculatedSubtotal}
            discount={effectiveDiscount}
            cashTendered={cashTendered}
            changeAmount={cashChange}
            isPaid={effectiveIsPaid}
            paidAt={paidAt}
            paidMethod={confirmedSavedLocal ? selectedPayMethod : paidMethod}
            transferRef={transferRef}
            qrDataUrl={qrDataUrl}
            bankShortName={bankConfig.bankShortName}
            accountNumber={bankConfig.accountNumber}
            invoiceShareUrl={invoiceShareUrl}
            onCopyShareLink={handleCopyInvoiceLink}
            copiedShareLink={copiedShareLink}
          />
        </div>

        {typeof document !== 'undefined' &&
          createPortal(
            <div id="fnb-receipt-print-root">
              <FnbReceiptPaper
                invoiceNumber={invoiceNumber}
                tableName={tableName}
                customerName={customerName}
                customerPhone={customerPhone}
                staffName={cashierName || staffName}
                items={items}
                subtotal={calculatedSubtotal}
                discount={effectiveDiscount}
                cashTendered={cashTendered}
                changeAmount={cashChange}
                isPaid={effectiveIsPaid}
                paidAt={paidAt}
                paidMethod={confirmedSavedLocal ? selectedPayMethod : paidMethod}
                transferRef={transferRef}
                qrDataUrl={qrDataUrl}
                bankShortName={bankConfig.bankShortName}
                accountNumber={bankConfig.accountNumber}
                hideShareSection={true}
              />
            </div>,
            document.body
          )}

        {/* Share Discount Notice */}
        {!effectiveIsPaid && shareConfig.enabled && shareConfig.discountPerShare > 0 && (
          <div className="px-4 py-2 bg-pink-50 dark:bg-pink-950/60 border-t border-pink-500/30 text-[11px] text-pink-800 dark:text-pink-200 flex items-center justify-between gap-2 shrink-0 print:hidden">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Gift className="w-3.5 h-3.5 text-pink-400 shrink-0" />
              <span>
                Chia sẻ trang lên MXH giảm ngay{' '}
                <strong className="text-amber-700 dark:text-amber-300">
                  -{shareConfig.discountPerShare.toLocaleString('vi-VN')}đ/lần
                </strong>{' '}
                vào hóa đơn!
              </span>
            </span>
            <span className="font-mono text-[10px] text-pink-700 dark:text-pink-300 shrink-0">
              {receiptShareCount}
              {shareConfig.maxSharesPerOrder > 0 ? `/${shareConfig.maxSharesPerOrder}` : ''} lần
            </span>
          </div>
        )}

        {/* Bottom Social Share & Actions Bar */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0 print:hidden text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-600 dark:text-slate-400 font-semibold inline-flex items-center gap-1">
              <Share2 className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
              <span>Chia sẻ:</span>
            </span>

            {/* Zalo Link */}
            <a
              href={buildSocialShareUrl('zalo', menuShareUrl, socialShareMessage)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void handleShareSocial('zalo')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-800 dark:text-sky-200 font-extrabold cursor-pointer transition-all active:scale-95 shadow"
              title="Chia sẻ trang lên Zalo để nhận giảm giá hóa đơn"
            >
              <span className="w-4 h-4 rounded bg-sky-500 text-slate-950 text-[10px] font-black flex items-center justify-center leading-none">
                Z
              </span>
              <span>Gửi qua Zalo</span>
            </a>

            {/* Facebook Link */}
            <a
              href={buildSocialShareUrl('facebook', menuShareUrl, socialShareMessage)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void handleShareSocial('facebook')}
              className="px-2.5 py-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-800 dark:text-blue-200 font-bold cursor-pointer transition-colors"
              title="Chia sẻ trang lên Facebook để nhận giảm giá hóa đơn"
            >
              Facebook
            </a>

            {/* Native Mobile Share (Zalo App, Messenger, etc.) */}
            {typeof navigator !== 'undefined' && 'share' in navigator && (
              <button
                type="button"
                onClick={() => handleShareSocial('native')}
                className="px-2.5 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-800 dark:text-purple-200 font-bold cursor-pointer transition-colors inline-flex items-center gap-1"
                title="Mở ứng dụng Zalo / Tin nhắn trên điện thoại"
              >
                <Share2 className="w-3 h-3 text-purple-700 dark:text-purple-300" />
                <span>App ĐT</span>
              </button>
            )}

            {/* Copy Link Button */}
            <button
              type="button"
              onClick={handleCopyInvoiceLink}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Sao chép link web để gửi Zalo hoặc tin nhắn"
            >
              {copiedShareLink ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3 h-3 text-sky-600 dark:text-cyan-400" />}
              <span>{copiedShareLink ? 'Đã chép link!' : 'Chép link Zalo'}</span>
            </button>

            {/* Copy Text Receipt Button */}
            <button
              type="button"
              onClick={handleCopyInvoiceText}
              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Sao chép toàn bộ nội dung text hóa đơn"
            >
              {copiedLink ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3 h-3 text-amber-400" />}
              <span>{copiedLink ? 'Đã chép nội dung!' : 'Chép chữ'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold cursor-pointer transition-colors"
          >
            Đóng
          </button>
        </div>

        {shareSuccess && (
          <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-center text-[11px] font-semibold border-t border-emerald-500/30 shrink-0 print:hidden animate-fade-in">
            {shareSuccess}
          </div>
        )}
      </div>
    </div>
  );
};
