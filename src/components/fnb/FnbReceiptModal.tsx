import React, { useEffect, useState, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Printer,
  Share2,
  Copy,
  Check,
  QrCode,
  CheckCircle2,
  Receipt,
  Download,
} from 'lucide-react';
import { FnbOrderItem } from '../../types';
import { buildVietQrPayload, FnbBankConfig, loadFnbBankConfig } from '../../lib/vietQr';
import { numberToVietnameseWords } from '../../lib/numberToWords';
import { getPublicShareOrigin } from '../../lib/staffQr';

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

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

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
    window.print();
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

        {/* Thermal Receipt Body (Matches reference image style precisely) */}
        <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar bg-slate-950 text-slate-900 flex justify-center">
          <div className="w-full max-w-[420px] bg-white rounded-xl shadow-2xl p-5 sm:p-6 font-mono text-slate-900 space-y-3.5 selection:bg-amber-100">
            {/* Store Header */}
            <div className="text-center space-y-1">
              <h2 className="text-base sm:text-lg font-black uppercase tracking-wider text-slate-950 font-sans">
                LÁ &amp; CÀ PHÊ BISTRO
              </h2>
              <p className="text-[11px] text-slate-600 font-sans leading-tight">
                ĐC: 1 Tràng Tiền, Hoàn Kiếm, Hà Nội
              </p>
              <p className="text-[11px] text-slate-600 font-sans">ĐT: 0904 123 456</p>
              <p className="text-[11px] text-slate-600 font-sans">
                Quản lý / Thu ngân: {staffName || 'Nguyễn Văn Quân'}
              </p>
            </div>

            {/* Title */}
            <div className="text-center pt-2 pb-1 border-b border-dashed border-slate-400 space-y-0.5">
              <h3 className="text-sm font-extrabold uppercase tracking-widest text-slate-950 font-sans">
                HÓA ĐƠN THANH TOÁN
              </h3>
              <p className="text-[11px] text-slate-600">
                Số: <strong className="font-mono">{invoiceNumber}</strong> · {nowStr}
              </p>
            </div>

            {/* Customer & Table */}
            <div className="text-[11px] space-y-1 text-slate-800 pb-2 border-b border-dashed border-slate-400 font-sans">
              <div>
                <strong>Bàn:</strong> <span className="font-mono font-bold text-slate-950">{tableName}</span>
              </div>
              <div>
                <strong>Khách hàng:</strong> {customerName || 'Khách Tại Bàn'} {customerPhone ? `· ${customerPhone}` : ''}
              </div>
            </div>

            {/* Items Table */}
            <div className="space-y-2 text-xs">
              <div className="grid grid-cols-12 text-[11px] font-bold text-slate-700 pb-1 border-b border-slate-300 font-sans">
                <span className="col-span-6">Dịch vụ / Món</span>
                <span className="col-span-2 text-center">SL</span>
                <span className="col-span-2 text-right">Đ.Giá</span>
                <span className="col-span-2 text-right">T.Tiền</span>
              </div>
              <div className="space-y-2 divide-y divide-slate-200">
                {items.map((item) => (
                  <div key={item.id} className="grid grid-cols-12 pt-1.5 items-start text-xs">
                    <div className="col-span-6 font-medium pr-1 text-slate-900 font-sans leading-snug">
                      {item.name}
                      {item.size ? ` (${item.size})` : ''}
                      {item.toppings && item.toppings.length > 0 ? (
                        <div className="text-[10px] text-slate-500 font-mono">
                          +{item.toppings.map((t) => t.name).join(', ')}
                        </div>
                      ) : null}
                    </div>
                    <div className="col-span-2 text-center font-mono">{item.quantity}</div>
                    <div className="col-span-2 text-right font-mono text-[11px]">
                      {item.unitPrice.toLocaleString('vi-VN')}
                    </div>
                    <div className="col-span-2 text-right font-mono font-bold text-[11px]">
                      {(item.unitPrice * item.quantity).toLocaleString('vi-VN')}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals */}
            <div className="pt-3 border-t border-dashed border-slate-400 space-y-1.5 font-sans">
              <div className="flex justify-between text-xs text-slate-700">
                <span>Tổng tiền hàng:</span>
                <span className="font-mono font-bold">{formatVnd(calculatedSubtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Giảm giá / Voucher:</span>
                  <span className="font-mono">-{formatVnd(discount)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-2 border-t border-slate-300">
                <span className="text-sm font-black uppercase tracking-wider text-slate-950">PHẢI THANH TOÁN</span>
                <span className="text-base font-black font-mono text-slate-950 tabular-nums">
                  {formatVnd(netTotal)}
                </span>
              </div>
              <div className="text-center text-[10px] italic text-slate-600 font-serif pb-2 border-b border-dashed border-slate-400">
                ({amountInWords})
              </div>
            </div>

            {/* Payment Status & Thank You */}
            <div className="text-center space-y-2 pt-1 font-sans">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-800">
                <CheckCircle2 className={`w-3.5 h-3.5 ${isPaid ? 'text-emerald-600' : 'text-amber-600'}`} />
                <span>
                  {isPaid
                    ? `Đã thanh toán đủ (${paidMethod === 'VIETQR' ? 'Chuyển khoản QR' : 'Tiền mặt'})`
                    : 'Chưa thanh toán (Chờ thu tiền)'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 leading-tight">
                Hóa đơn điện tử được theo dõi tự động trên hệ thống Lá &amp; Cà Phê. Vui lòng giữ phiếu để đối chiếu.
              </p>
              <p className="text-xs font-bold text-slate-900 pt-1 font-serif">
                Cảm ơn quý khách đã tin chọn Lá &amp; Cà Phê!
              </p>
            </div>

            {/* VietQR Code at Bottom */}
            <div className="pt-3 border-t border-dashed border-slate-400 flex flex-col items-center space-y-2">
              <div className="p-2 bg-white border-2 border-slate-900 rounded-lg shadow-sm">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="VietQR Thanh Toán"
                    className="w-32 h-32 object-contain select-none"
                  />
                ) : (
                  <div className="w-32 h-32 flex items-center justify-center text-[10px] text-slate-400">
                    Đang tạo QR...
                  </div>
                )}
              </div>
              <div className="text-center font-sans space-y-0.5">
                <p className="text-[11px] font-bold text-slate-900">
                  {bankConfig.bankShortName} · {bankConfig.accountNumber}
                </p>
                <p className="text-[10px] text-slate-500">
                  Quét mã QR qua ứng dụng ngân hàng để thanh toán nhanh
                </p>
              </div>
            </div>

            {/* Online Invoice Shareable Link Display */}
            <div className="pt-2.5 border-t border-dashed border-slate-400 text-center space-y-1 font-sans">
              <p className="text-[10px] text-slate-500 font-medium">Link tra cứu hóa đơn điện tử trực tuyến:</p>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-300 text-[10px] text-slate-700 max-w-full">
                <span className="font-mono text-cyan-800 font-semibold truncate max-w-[280px]">
                  {invoiceShareUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopyInvoiceLink}
                  className="p-1 hover:bg-slate-200 rounded text-slate-600 hover:text-cyan-700 shrink-0 cursor-pointer transition-colors"
                  title="Sao chép link hóa đơn Zalo"
                >
                  {copiedShareLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        </div>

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
