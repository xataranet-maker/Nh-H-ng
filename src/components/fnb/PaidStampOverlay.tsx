import React from 'react';

interface PaidStampOverlayProps {
  paidAt?: string;
  paymentMethod?: 'CASH' | 'VIETQR' | 'CARD';
  invoiceNumber?: string;
  compact?: boolean;
}

export const PaidStampOverlay: React.FC<PaidStampOverlayProps> = ({
  paidAt,
  paymentMethod,
  invoiceNumber,
  compact = false,
}) => {
  const methodLabel =
    paymentMethod === 'VIETQR'
      ? 'CHUYỂN KHOẢN QR'
      : paymentMethod === 'CARD'
      ? 'THẺ / POS'
      : 'TIỀN MẶT';

  return (
    <div
      aria-label="Đã thanh toán"
      className={`pointer-events-none select-none inline-flex flex-col items-center justify-center rounded-xl border-[3.5px] border-rose-600/90 bg-white/85 px-4 py-2 text-rose-600 shadow-sm -rotate-12 print:bg-white/95 ${
        compact ? 'scale-90' : ''
      }`}
      style={{
        boxShadow: 'inset 0 0 0 2px rgba(225, 29, 72, 0.35)',
      }}
    >
      <div className="border border-rose-500/70 rounded-md px-3 py-1 text-center">
        <div className="text-base sm:text-lg font-black tracking-[0.22em] uppercase leading-none font-sans">
          ĐÃ THANH TOÁN
        </div>
        <div className="mt-1 flex items-center justify-center gap-1.5 text-[9px] font-mono font-bold tracking-wider uppercase text-rose-700">
          <span>{methodLabel}</span>
          {invoiceNumber ? <span>· {invoiceNumber}</span> : null}
        </div>
        {paidAt ? (
          <div className="mt-0.5 text-[9px] font-mono font-semibold text-rose-600/90">
            {paidAt}
          </div>
        ) : null}
      </div>
    </div>
  );
};
