import React, { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  X,
  Printer,
  Share2,
  Copy,
  Check,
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
  isPaid?: boolean;
  paidAt?: string;
  paidMethod?: 'CASH' | 'VIETQR' | 'CARD';
  bankConfig?: FnbBankConfig;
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
  isPaid = false,
  paidAt,
  paidMethod,
  bankConfig: externalBankConfig,
  onClose,
}) => {
  const bankConfig = externalBankConfig || loadFnbBankConfig();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [shareSuccess, setShareSuccess] = useState<string | null>(null);

  const calculatedSubtotal = subtotal > 0 ? subtotal : items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const netTotal = Math.max(0, calculatedSubtotal - Math.max(0, discount));
  const amountInWords = numberToVietnameseWords(netTotal);
  const nowStr = paidAt || new Date().toLocaleString('vi-VN');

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
        `PHẢI THANH TOÁN: ${netTotal.toLocaleString('vi-VN')}đ`,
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
        <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar bg-slate-950 text-slate-900 flex justify-center">
          <FnbReceiptPaper
            invoiceNumber={invoiceNumber}
            tableName={tableName}
            customerName={customerName}
            customerPhone={customerPhone}
            staffName={staffName}
            items={items}
            subtotal={subtotal}
            discount={discount}
            isPaid={isPaid}
            paidAt={paidAt}
            paidMethod={paidMethod}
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
                staffName={staffName}
                items={items}
                subtotal={subtotal}
                discount={discount}
                isPaid={isPaid}
                paidAt={paidAt}
                paidMethod={paidMethod}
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
