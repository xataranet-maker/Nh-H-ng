import React from 'react';
import { Check, CheckCircle2, Copy } from 'lucide-react';
import { numberToVietnameseWords } from '../../lib/numberToWords';
import { PaidStampOverlay } from './PaidStampOverlay';

export interface ReceiptPaperItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  size?: string;
  toppings?: { name: string; price?: number }[];
  toppingsText?: string;
}

interface FnbReceiptPaperProps {
  invoiceNumber?: string;
  tableName: string;
  customerName?: string;
  customerPhone?: string;
  staffName?: string;
  items: ReceiptPaperItem[];
  subtotal: number;
  discount?: number;
  cashTendered?: number;
  changeAmount?: number;
  isPaid?: boolean;
  paidAt?: string;
  paidMethod?: 'CASH' | 'VIETQR' | 'CARD';
  transferRef?: string;
  qrDataUrl?: string;
  bankShortName?: string;
  accountNumber?: string;
  invoiceShareUrl?: string;
  onCopyShareLink?: () => void;
  copiedShareLink?: boolean;
  hideShareSection?: boolean;
}

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

export function triggerFnbReceiptPrint() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  document.body.classList.add('printing-fnb-receipt');

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.body.classList.remove('printing-fnb-receipt');
    window.removeEventListener('afterprint', cleanup);
  };

  window.addEventListener('afterprint', cleanup);
  window.setTimeout(() => {
    window.print();
    // Safety fallback in case browser blocks or skips afterprint event
    window.setTimeout(cleanup, 2500);
  }, 80);
}

export const FnbReceiptPaper: React.FC<FnbReceiptPaperProps> = ({
  invoiceNumber = 'HD54',
  tableName,
  customerName,
  customerPhone,
  staffName,
  items,
  subtotal,
  discount = 0,
  cashTendered,
  changeAmount,
  isPaid = false,
  paidAt,
  paidMethod,
  transferRef,
  qrDataUrl,
  bankShortName = 'MB Bank',
  accountNumber = '',
  invoiceShareUrl,
  onCopyShareLink,
  copiedShareLink = false,
  hideShareSection = false,
}) => {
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
  const netTotal = Math.max(0, calculatedSubtotal - Math.max(0, discount));
  const hasCustomerCash = typeof cashTendered === 'number' || isPaid;
  const resolvedCashTendered = typeof cashTendered === 'number' ? Math.max(0, cashTendered) : netTotal;
  const resolvedChange =
    typeof changeAmount === 'number'
      ? Math.max(0, changeAmount)
      : Math.max(0, resolvedCashTendered - netTotal);
  const resolvedShort = Math.max(0, netTotal - resolvedCashTendered);
  const amountInWords = numberToVietnameseWords(netTotal);
  const nowStr = paidAt || new Date().toLocaleString('vi-VN');

  return (
    <div className="relative w-full max-w-[420px] bg-white rounded-xl shadow-2xl p-5 sm:p-6 font-mono text-slate-900 space-y-3.5 selection:bg-amber-100 print:shadow-none print:rounded-none print:p-3">
      {/* Authentic Rubber Stamp Overlay when Paid */}
      {isPaid && (
        <div className="absolute right-3 top-24 sm:right-5 sm:top-28 z-20 opacity-95">
          <PaidStampOverlay
            paidAt={paidAt}
            paymentMethod={paidMethod}
            invoiceNumber={invoiceNumber}
          />
        </div>
      )}

      {/* Store Header */}
      <div className="text-center space-y-1">
        <h2 className="text-base sm:text-lg font-black uppercase tracking-wider text-slate-950 font-sans">
          QUỲNH TEA · TEA &amp; CAFE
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
          <strong>Bàn:</strong>{' '}
          <span className="font-mono font-bold text-slate-950">{tableName}</span>
        </div>
        <div>
          <strong>Khách hàng:</strong> {customerName || 'Khách Tại Bàn'}{' '}
          {customerPhone ? `· ${customerPhone}` : ''}
        </div>
        {transferRef ? (
          <div>
            <strong>Mã giao dịch:</strong>{' '}
            <span className="font-mono font-semibold text-slate-900">{transferRef}</span>
          </div>
        ) : null}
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
          {items.map((item) => {
            const rawToppings = item.toppings || [];
            const rawToppingPerUnit = rawToppings.reduce(
              (s, t) => s + Math.max(0, Number(t.price) || 0),
              0
            );
            const hasPricedToppings =
              rawToppings.length > 0 && rawToppingPerUnit > 0 && item.unitPrice >= rawToppingPerUnit;
            const baseUnitPrice = hasPricedToppings
              ? item.unitPrice - rawToppingPerUnit
              : item.unitPrice;
            const toppingsDisplay =
              item.toppingsText ||
              (rawToppings.length > 0
                ? rawToppings
                    .map((t) =>
                      t.price && t.price > 0
                        ? `${t.name} (+${Number(t.price).toLocaleString('vi-VN')}đ)`
                        : t.name
                    )
                    .join(', ')
                : '');
            return (
              <div key={item.id} className="pt-1.5 space-y-0.5 text-xs">
                <div className="grid grid-cols-12 items-start">
                  <div className="col-span-6 font-medium pr-1 text-slate-900 font-sans leading-snug">
                    {item.name}
                    {item.size ? ` (${item.size})` : ''}
                    {!hasPricedToppings && toppingsDisplay ? (
                      <div className="text-[10px] text-slate-500 font-mono">
                        +{toppingsDisplay}
                      </div>
                    ) : null}
                  </div>
                  <div className="col-span-2 text-center font-mono">{item.quantity}</div>
                  <div className="col-span-2 text-right font-mono text-[11px]">
                    {baseUnitPrice.toLocaleString('vi-VN')}
                  </div>
                  <div className="col-span-2 text-right font-mono font-bold text-[11px]">
                    {(baseUnitPrice * item.quantity).toLocaleString('vi-VN')}
                  </div>
                </div>
                {hasPricedToppings &&
                  rawToppings.map((tp, tpIdx) => {
                    const tpPrice = Math.max(0, Number(tp.price) || 0);
                    return (
                      <div
                        key={`${item.id}-tp-${tpIdx}`}
                        className="grid grid-cols-12 items-start text-[10px] text-slate-600"
                      >
                        <div className="col-span-6 pl-2 pr-1 font-sans leading-snug">
                          + Topping: {tp.name}
                        </div>
                        <div className="col-span-2 text-center font-mono">{item.quantity}</div>
                        <div className="col-span-2 text-right font-mono">
                          {tpPrice.toLocaleString('vi-VN')}
                        </div>
                        <div className="col-span-2 text-right font-mono font-semibold text-slate-800">
                          {(tpPrice * item.quantity).toLocaleString('vi-VN')}
                        </div>
                      </div>
                    );
                  })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Totals */}
      <div className="pt-3 border-t border-dashed border-slate-400 space-y-1.5 font-sans">
        {toppingsSubtotal > 0 ? (
          <>
            <div className="flex justify-between text-xs text-slate-700">
              <span>Tiền món chính:</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatVnd(baseItemsSubtotal)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-amber-800">
              <span>Tiền topping thêm:</span>
              <span className="font-mono font-bold tabular-nums">
                +{formatVnd(toppingsSubtotal)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-slate-800 pt-0.5 border-t border-slate-200">
              <span className="font-semibold">Tổng tiền (Món + Topping):</span>
              <span className="font-mono font-bold tabular-nums">
                {formatVnd(calculatedSubtotal)}
              </span>
            </div>
          </>
        ) : (
          <div className="flex justify-between text-xs text-slate-700">
            <span>Tổng tiền các món:</span>
            <span className="font-mono font-bold tabular-nums">{formatVnd(calculatedSubtotal)}</span>
          </div>
        )}
        {discount > 0 && (
          <div className="flex justify-between text-xs text-rose-700 font-semibold">
            <span>Giảm giá / Chia sẻ MXH:</span>
            <span className="font-mono font-bold tabular-nums">-{formatVnd(discount)}</span>
          </div>
        )}
        <div className="mt-1 rounded-lg border border-slate-300 bg-slate-50 p-2.5 space-y-1.5">
          <div className="flex justify-between items-baseline">
            <span className="text-xs font-black uppercase tracking-wide text-slate-950">
              Số tiền cần thanh toán
            </span>
            <span className="text-base font-black font-mono text-slate-950 tabular-nums">
              {formatVnd(netTotal)}
            </span>
          </div>
          {hasCustomerCash && (
            <>
              <div className="flex justify-between items-baseline text-xs text-slate-700 pt-1 border-t border-slate-200">
                <span className="font-semibold">Số tiền khách đưa:</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {formatVnd(resolvedCashTendered)}
                </span>
              </div>
              <div className="flex justify-between items-baseline text-xs">
                <span className="font-semibold text-slate-700">
                  {resolvedShort > 0 ? 'Còn thiếu:' : 'Số tiền thừa trả khách:'}
                </span>
                <span
                  className={`font-mono font-extrabold tabular-nums ${
                    resolvedShort > 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {resolvedShort > 0 ? formatVnd(resolvedShort) : formatVnd(resolvedChange)}
                </span>
              </div>
            </>
          )}
        </div>
        <div className="text-center text-[10px] italic text-slate-600 font-serif pb-2 border-b border-dashed border-slate-400">
          ({amountInWords})
        </div>
      </div>

      {/* Payment Status & Thank You */}
      <div className="text-center space-y-2 pt-1 font-sans">
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold ${
            isPaid
              ? 'bg-rose-50 border-rose-400 text-rose-700'
              : 'bg-slate-100 border-slate-300 text-slate-800'
          }`}
        >
          <CheckCircle2
            className={`w-3.5 h-3.5 ${isPaid ? 'text-rose-600' : 'text-amber-600'}`}
          />
          <span>
            {isPaid
              ? `ĐÃ THANH TOÁN ĐỦ (${
                  paidMethod === 'VIETQR'
                    ? 'Chuyển khoản QR'
                    : paidMethod === 'CARD'
                    ? 'Thẻ'
                    : 'Tiền mặt'
                })`
              : 'Chưa thanh toán (Chờ thu tiền)'}
          </span>
        </div>

        {isPaid && (
          <div className="pt-1 flex justify-center">
            <div className="inline-block border-2 border-rose-600 rounded-md px-3 py-0.5 text-[10px] font-black tracking-widest uppercase text-rose-600">
              DẤU XÁC NHẬN: ĐÃ THANH TOÁN · {paidAt || nowStr}
            </div>
          </div>
        )}

        <p className="text-[11px] text-slate-600 leading-tight">
          Hóa đơn điện tử được theo dõi tự động trên hệ thống QUỲNH TEA. Vui lòng giữ phiếu để đối chiếu.
        </p>
        <p className="text-xs font-bold text-slate-900 pt-1 font-serif">
          Cảm ơn quý khách đã tin chọn QUỲNH TEA!
        </p>
      </div>

      {/* VietQR Code at Bottom */}
      {qrDataUrl ? (
        <div className="pt-3 border-t border-dashed border-slate-400 flex flex-col items-center space-y-2">
          <div className="p-2 bg-white border-2 border-slate-900 rounded-lg shadow-sm">
            <img
              src={qrDataUrl}
              alt="VietQR Thanh Toán"
              className="w-32 h-32 object-contain select-none"
            />
          </div>
          <div className="text-center font-sans space-y-0.5">
            <p className="text-[11px] font-bold text-slate-900">
              {bankShortName} {accountNumber ? `· ${accountNumber}` : ''}
            </p>
            <p className="text-[10px] text-slate-500">
              Quét mã QR qua ứng dụng ngân hàng để thanh toán nhanh
            </p>
          </div>
        </div>
      ) : null}

      {/* Online Invoice Shareable Link Display */}
      {!hideShareSection && invoiceShareUrl && (
        <div className="pt-2.5 border-t border-dashed border-slate-400 text-center space-y-1 font-sans print:hidden">
          <p className="text-[10px] text-slate-500 font-medium">
            Link tra cứu hóa đơn điện tử trực tuyến:
          </p>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-300 text-[10px] text-slate-700 max-w-full">
            <span className="font-mono text-cyan-800 font-semibold truncate max-w-[280px]">
              {invoiceShareUrl}
            </span>
            {onCopyShareLink && (
              <button
                type="button"
                onClick={onCopyShareLink}
                className="p-1 hover:bg-slate-200 rounded text-slate-600 hover:text-cyan-700 shrink-0 cursor-pointer transition-colors"
                title="Sao chép link hóa đơn Zalo"
              >
                {copiedShareLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
