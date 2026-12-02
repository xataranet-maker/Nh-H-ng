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
} from 'lucide-react';
import { FnbOrderItem } from '../../types';
import { buildVietQrPayload, FnbBankConfig, loadFnbBankConfig } from '../../lib/vietQr';
import { numberToVietnameseWords } from '../../lib/numberToWords';
import { getPublicShareOrigin } from '../../lib/staffQr';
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
  onConfirmPaidReceipt?: (meta: {
    paymentMethod: 'CASH' | 'VIETQR';
    cashTendered: number;
    changeAmount: number;
    transferRef: string;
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
  onConfirmPaidReceipt,
  onClose,
}) => {
  const bankConfig = externalBankConfig || loadFnbBankConfig();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [shareSuccess, setShareSuccess] = useState<string | null>(null);
  const [selectedPayMethod, setSelectedPayMethod] = useState<'CASH' | 'VIETQR'>('CASH');
  const [confirmedSavedLocal, setConfirmedSavedLocal] = useState(false);

  const itemsTotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const calculatedSubtotal = items.length > 0 ? itemsTotal : Math.max(0, subtotal);
  const netTotal = Math.max(0, calculatedSubtotal - Math.max(0, discount));
  const amountInWords = numberToVietnameseWords(netTotal);
  const nowStr = paidAt || new Date().toLocaleString('vi-VN');

  const [cashInputStr, setCashInputStr] = useState<string>(() =>
    String(initialCashTendered ?? netTotal)
  );

  useEffect(() => {
    if (!isOpen) return;
    setCashInputStr(String(initialCashTendered ?? netTotal));
    setConfirmedSavedLocal(false);
    setSelectedPayMethod('CASH');
  }, [isOpen, invoiceNumber, initialCashTendered, netTotal]);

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

  if (!isOpen) return null;

  const handlePrint = () => {
    triggerFnbReceiptPrint();
  };

  const handleCopyInvoiceText = async () => {
    try {
      const textSummary = [
        `=== LÁ & CÀ PHÊ BISTRO ===`,
        `ĐC: 1 Tràng Tiền, Hoàn Kiếm, Hà Nội`,
        `ĐT: 0904 123 456`,
        `HÓA ĐƠN THANH TOÁN: ${invoiceNumber} (${nowStr})`,
        `Bàn / Khách: ${tableName} · ${customerName || 'Khách vãng lai'} ${customerPhone ? `(${customerPhone})` : ''}`,
        `----------------------------------------`,
        ...items.map(
          (i) => `${i.name}${i.size ? ` [${i.size}]` : ''} x${i.quantity} : ${(i.unitPrice * i.quantity).toLocaleString('vi-VN')}đ`
        ),
        `----------------------------------------`,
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

  const handleShareSocial = async (platform: 'zalo' | 'facebook' | 'whatsapp' | 'native') => {
    const summaryText = `Hóa đơn ${invoiceNumber} (${tableName}) - ${netTotal.toLocaleString('vi-VN')}đ [${isPaid ? 'ĐÃ THANH TOÁN' : 'CHỜ THANH TOÁN'}]. Tra cứu: ${invoiceShareUrl}`;

    if (platform === 'native' && typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Hóa Đơn ${invoiceNumber} · Lá & Cà Phê Bistro`,
          text: summaryText,
          url: invoiceShareUrl,
        });
        setShareSuccess('Đã mở chia sẻ thành công!');
        window.setTimeout(() => setShareSuccess(null), 2500);
        return;
      } catch {
        // User cancelled or unsupported
      }
    }

    let shareUrl = '';
    if (platform === 'zalo') {
      // Official Zalo Web share link pointing to public shared invoice URL
      shareUrl = `https://zalo.me/share?url=${encodeURIComponent(invoiceShareUrl)}`;
      // Also copy text to clipboard as handy fallback for pasting in Zalo chat
      try {
        await navigator.clipboard.writeText(`${summaryText}\n${invoiceShareUrl}`);
      } catch {
        // ignore clipboard error
      }
    } else if (platform === 'facebook') {
      shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(invoiceShareUrl)}&quote=${encodeURIComponent(summaryText)}`;
    } else {
      shareUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(summaryText)}`;
    }

    window.open(shareUrl, '_blank', 'noopener,noreferrer');
    setShareSuccess(`Đã mở trang chia sẻ ${platform === 'zalo' ? 'ZALO' : platform.toUpperCase()}!`);
    window.setTimeout(() => setShareSuccess(null), 2500);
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
        <div className="px-5 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0 print:hidden">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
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
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Thermal Receipt Body */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar bg-slate-950 text-slate-900 flex flex-col items-center gap-4">
          {/* Interactive 3-Box Payment Summary */}
          <div className="w-full max-w-[420px] rounded-xl bg-slate-900/95 border border-amber-500/35 p-3.5 text-slate-100 space-y-2.5 print:hidden">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Số tiền cần thanh toán
                </div>
                <div className="text-sm font-black font-mono text-amber-300 tabular-nums mt-0.5">
                  {netTotal.toLocaleString('vi-VN')}đ
                </div>
              </div>

              <div className="rounded-lg bg-slate-950 border border-cyan-500/40 p-2.5">
                <label className="block text-[10px] uppercase tracking-wider text-cyan-300 font-semibold">
                  Số tiền khách đưa
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cashInputStr}
                  onChange={(e) => setCashInputStr(e.target.value.replace(/\D/g, ''))}
                  placeholder="0"
                  className="w-full mt-0.5 bg-transparent border-b border-slate-700 focus:border-cyan-400 text-sm font-black font-mono text-white tabular-nums focus:outline-none"
                />
              </div>

              <div className="rounded-lg bg-slate-950 border border-emerald-500/35 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  {cashShort > 0 ? 'Còn thiếu' : 'Số tiền thừa trả khách'}
                </div>
                <div
                  className={`text-sm font-black font-mono tabular-nums mt-0.5 ${
                    cashShort > 0 ? 'text-rose-400' : 'text-emerald-400'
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
                <span className="text-[10px] text-slate-400 mr-1">Gợi ý khách đưa:</span>
                {quickCashOptions.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashInputStr(String(amt))}
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold cursor-pointer ${
                      cashTendered === amt
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {amt === netTotal ? `Đủ (${amt.toLocaleString('vi-VN')}đ)` : `${amt.toLocaleString('vi-VN')}đ`}
                  </button>
                ))}
              </div>
            )}

            {effectiveIsPaid ? (
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-[11px] text-emerald-300 font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Đã nhận đủ · Hóa đơn đã được lưu đầy đủ thông tin</span>
                </span>
                {transferRef && <span className="font-mono text-cyan-300">{transferRef}</span>}
              </div>
            ) : onConfirmPaidReceipt ? (
              <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setSelectedPayMethod('CASH')}
                    className={`px-2 py-1 rounded font-bold cursor-pointer ${
                      selectedPayMethod === 'CASH'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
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
                        : 'text-slate-400 hover:text-white'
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
            discount={discount}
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
                discount={discount}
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

        {/* Bottom Social Share & Actions Bar */}
        <div className="px-4 py-3 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0 print:hidden text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-400 font-semibold inline-flex items-center gap-1">
              <Share2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Chia sẻ:</span>
            </span>

            {/* Zalo Button */}
            <button
              type="button"
              onClick={() => handleShareSocial('zalo')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 font-extrabold cursor-pointer transition-all active:scale-95 shadow"
              title="Chia sẻ hóa đơn trực tiếp lên Zalo"
            >
              <span className="w-4 h-4 rounded bg-sky-500 text-slate-950 text-[10px] font-black flex items-center justify-center leading-none">
                Z
              </span>
              <span>Gửi qua Zalo</span>
            </button>

            {/* Facebook Button */}
            <button
              type="button"
              onClick={() => handleShareSocial('facebook')}
              className="px-2.5 py-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-200 font-bold cursor-pointer transition-colors"
              title="Chia sẻ qua Facebook"
            >
              Facebook
            </button>

            {/* Native Mobile Share (Zalo App, Messenger, etc.) */}
            {typeof navigator !== 'undefined' && 'share' in navigator && (
              <button
                type="button"
                onClick={() => handleShareSocial('native')}
                className="px-2.5 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-200 font-bold cursor-pointer transition-colors inline-flex items-center gap-1"
                title="Mở ứng dụng Zalo / Tin nhắn trên điện thoại"
              >
                <Share2 className="w-3 h-3 text-purple-300" />
                <span>App ĐT</span>
              </button>
            )}

            {/* Copy Link Button */}
            <button
              type="button"
              onClick={handleCopyInvoiceLink}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Sao chép link web để gửi Zalo hoặc tin nhắn"
            >
              {copiedShareLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-cyan-400" />}
              <span>{copiedShareLink ? 'Đã chép link!' : 'Chép link Zalo'}</span>
            </button>

            {/* Copy Text Receipt Button */}
            <button
              type="button"
              onClick={handleCopyInvoiceText}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Sao chép toàn bộ nội dung text hóa đơn"
            >
              {copiedLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-amber-400" />}
              <span>{copiedLink ? 'Đã chép nội dung!' : 'Chép chữ'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer transition-colors"
          >
            Đóng
          </button>
        </div>

        {shareSuccess && (
          <div className="px-4 py-2 bg-emerald-950 text-emerald-300 text-center text-[11px] font-semibold border-t border-emerald-500/30 shrink-0 print:hidden animate-fade-in">
            {shareSuccess}
          </div>
        )}
      </div>
    </div>
  );
};
