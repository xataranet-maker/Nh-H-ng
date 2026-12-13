import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Printer, Copy, Check, QrCode } from 'lucide-react';
import { FnbTableRecord } from '../../types';
import { getPublicShareOrigin } from '../../lib/staffQr';

interface TableQrModalProps {
  isOpen: boolean;
  table: FnbTableRecord | null;
  onClose: () => void;
}

export const TableQrModal: React.FC<TableQrModalProps> = ({ isOpen, table, onClose }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const tableUrl = table
    ? `${getPublicShareOrigin()}?menu=1&table=${encodeURIComponent(table.id)}`
    : getPublicShareOrigin();

  useEffect(() => {
    if (!isOpen || !table) return;
    let active = true;
    QRCode.toDataURL(tableUrl, {
      width: 320,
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
  }, [isOpen, table, tableUrl]);

  if (!isOpen || !table) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(tableUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-[#0b1324] border border-cyan-500/40 shadow-2xl overflow-hidden flex flex-col text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 print:hidden">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <QrCode className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <span>Mã QR Gọi Món · {table.name}</span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold inline-flex items-center gap-1.5 cursor-pointer shadow"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In Mã Bàn</span>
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

        {/* Printable QR Card Content */}
        <div className="p-6 bg-slate-50 dark:bg-slate-950 flex justify-center overflow-y-auto">
          <div className="w-full max-w-[320px] bg-white rounded-2xl shadow-2xl p-6 text-slate-900 text-center space-y-4 font-sans border-2 border-slate-200 dark:border-slate-900">
            {/* Store Branding */}
            <div className="space-y-1 pb-3 border-b-2 border-slate-200 dark:border-slate-900">
              <h2 className="text-lg font-black uppercase tracking-wider text-slate-950">
                QUỲNH TEA · TEA &amp; CAFE
              </h2>
              <p className="text-xs font-bold text-cyan-700 uppercase tracking-widest font-mono">
                {table.name} {table.zone ? `· ${table.zone}` : ''}
              </p>
            </div>

            {/* Instruction */}
            <div className="py-2 px-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 font-bold text-xs uppercase tracking-wide">
              Vui lòng quét mã để chọn món
            </div>

            {/* QR Code */}
            <div className="flex justify-center py-2">
              <div className="p-3 bg-white border-4 border-slate-200 dark:border-slate-900 rounded-xl shadow-md inline-block">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR ${table.name}`}
                    className="w-44 h-44 object-contain select-none"
                  />
                ) : (
                  <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-600 dark:text-slate-400">
                    Đang tạo QR...
                  </div>
                )}
              </div>
            </div>

            {/* Footer note */}
            <div className="text-[11px] text-slate-600 font-mono space-y-0.5 pt-1">
              <p className="font-bold text-slate-800">Mở Camera điện thoại hoặc Zalo</p>
              <p>để quét mã gọi món tự động không cần nhân viên</p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 print:hidden text-xs">
          <button
            type="button"
            onClick={handleCopyLink}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />}
            <span>{copied ? 'Đã sao chép liên kết!' : 'Sao chép Link QR'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
