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
  const [shareSuccess, setShareSuccess] = useState<string | null>(null);

  const calculatedSubtotal = subtotal > 0 ? subtotal : items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const netTotal = Math.max(0, calculatedSubtotal - Math.max(0, discount));
  const amountInWords = numberToVietnameseWords(netTotal);
  const nowStr = paidAt || new Date().toLocaleString('vi-VN');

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
        `Cảm ơn quý khách đã ủng hộ!`,
      ].join('\n');

      await navigator.clipboard.writeText(textSummary);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // fallback
    }
  };

  const handleShareSocial = (platform: 'zalo' | 'facebook' | 'whatsapp') => {
    const summary = encodeURIComponent(
      `Hóa đơn ${invoiceNumber} - ${tableName}: ${netTotal.toLocaleString('vi-VN')}đ (${isPaid ? 'Đã thanh toán' : 'Chờ thanh toán'}). Cảm ơn quý khách!`
    );
    let shareUrl = '';
    if (platform === 'zalo') {
      shareUrl = `https://zalome.me/share?text=${summary}`;
    } else if (platform === 'facebook') {
      shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}&quote=${summary}`;
    } else {
      shareUrl = `https://api.whatsapp.com/send?text=${summary}`;
    }
    window.open(shareUrl, '_blank', 'width=600,height=500');
    setShareSuccess(`Đã mở chia sẻ qua ${platform.toUpperCase()}!`);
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
          </div>
        </div>

        {/* Bottom Social Share & Actions Bar */}
        <div className="px-4 py-3 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0 print:hidden text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-400 font-semibold inline-flex items-center gap-1">
              <Share2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Chia sẻ:</span>
            </span>
            <button
              type="button"
              onClick={() => handleShareSocial('zalo')}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 font-bold cursor-pointer transition-colors"
            >
              Zalo
            </button>
            <button
              type="button"
              onClick={() => handleShareSocial('facebook')}
              className="px-2.5 py-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-200 font-bold cursor-pointer transition-colors"
            >
              Facebook
            </button>
            <button
              type="button"
              onClick={handleCopyInvoiceText}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-cyan-400" />}
              <span>{copiedLink ? 'Đã sao chép nội dung!' : 'Sao chép hóa đơn'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            Đóng
          </button>
        </div>

        {shareSuccess && (
          <div className="px-4 py-2 bg-emerald-950 text-emerald-300 text-center text-[11px] font-semibold border-t border-emerald-500/30 shrink-0 print:hidden">
            {shareSuccess}
          </div>
        )}
      </div>
    </div>
  );
};
