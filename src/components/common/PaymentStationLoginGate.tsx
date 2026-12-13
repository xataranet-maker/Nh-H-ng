import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  QrCode,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  Smartphone,
  ArrowLeft,
  Link2,
  CreditCard,
} from 'lucide-react';
import {
  buildAdminQrLoginPayload,
  consumeRemoteQrLoginSession,
  createRemoteQrLoginSession,
  generateQrLoginSessionId,
  QR_LOGIN_TTL_MS,
  QrLoginSessionDoc,
  subscribeRemoteQrLoginSession,
} from '../../lib/qrLogin';
import { getDedicatedPaymentStationUrl } from '../../lib/paymentStation';
import { playSuccessChime } from '../../lib/attendanceQr';
import { AdminContactFooter } from './AdminContactFooter';
import { HeaderSkyBackdrop } from './HeaderSkyBackdrop';
import { ThemeWeatherTogglePill } from './ThemeWeatherTogglePill';
import { BrandLogoBadge } from './BrandLogoBadge';

interface PaymentStationLoginGateProps {
  onApprovedPaymentLogin: (approvedByName?: string) => void;
  onBackToLogin: () => void;
}

export const PaymentStationLoginGate: React.FC<PaymentStationLoginGateProps> = ({
  onApprovedPaymentLogin,
  onBackToLogin,
}) => {
  const [sessionId, setSessionId] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [secondsLeft, setSecondsLeft] = useState<number>(Math.floor(QR_LOGIN_TTL_MS / 1000));
  const [status, setStatus] = useState<'PENDING' | 'APPROVED' | 'EXPIRED'>('PENDING');
  const [approvedInfo, setApprovedInfo] = useState<QrLoginSessionDoc | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const dedicatedUrl = getDedicatedPaymentStationUrl();

  const initNewSession = useCallback(async () => {
    const newId = generateQrLoginSessionId();
    setSessionId(newId);
    setStatus('PENDING');
    setApprovedInfo(null);
    setSecondsLeft(Math.floor(QR_LOGIN_TTL_MS / 1000));

    const payload = buildAdminQrLoginPayload(newId, 'PAYMENT_KIOSK_GATE', 'LOGIN_PAYMENT_KIOSK');
    try {
      const url = await QRCode.toDataURL(payload, {
        width: 440,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#020617',
          light: '#ffffff',
        },
      });
      setQrDataUrl(url);
    } catch {
      setQrDataUrl('');
    }

    await createRemoteQrLoginSession(newId, 'Trạm Thanh Toán & Hóa Đơn (?payment=1)');
  }, []);

  useEffect(() => {
    initNewSession();
  }, [initNewSession]);

  useEffect(() => {
    if (!sessionId || status !== 'PENDING') return;

    const unsubscribe = subscribeRemoteQrLoginSession(sessionId, (docData) => {
      if (docData.status === 'APPROVED') {
        setStatus('APPROVED');
        setApprovedInfo(docData);
        playSuccessChime();
        consumeRemoteQrLoginSession(sessionId);

        window.setTimeout(() => {
          onApprovedPaymentLogin(docData.approvedBy?.fullName || docData.approvedBy?.username);
        }, 650);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [sessionId, status, onApprovedPaymentLogin]);

  useEffect(() => {
    if (status !== 'PENDING') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setStatus('EXPIRED');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleCopyCode = async () => {
    if (!sessionId) return;
    try {
      await navigator.clipboard.writeText(sessionId);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(dedicatedUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-dvh bg-slate-100 dark:bg-[#090f1a] text-slate-900 dark:text-slate-100 flex flex-col justify-between safe-area-page select-none relative overflow-hidden">
      {/* Header */}
      <div className="relative z-10 max-w-5xl mx-auto w-full rounded-2xl border border-sky-200 dark:border-slate-800/90 bg-[#e8f4fe] dark:bg-[#07111e] p-4 sm:px-6 sm:py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 overflow-hidden shadow-sm">
        <HeaderSkyBackdrop />
        <div className="relative z-10 flex items-center gap-3">
          <BrandLogoBadge size="sm" />
          <div className="min-w-0">
            <div className="font-bold text-sm tracking-tight text-slate-900 dark:text-white">QUỲNH TEA · BISTRO, TEA &amp; CAFE</div>
            <div className="text-[10px] text-amber-700 dark:text-amber-400 font-mono tracking-wider uppercase truncate">
              TRẠM THANH TOÁN · QUÉT QR ĐĂNG NHẬP MÁY PHỤ
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          <ThemeWeatherTogglePill showWeather={false} />
          <button
            type="button"
            onClick={handleCopyLink}
            className="flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-white/85 hover:bg-white dark:bg-slate-900 dark:hover:bg-slate-800 border border-sky-200 dark:border-slate-700 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer transition-colors"
            title="Sao chép đường link riêng cho Trạm Thanh Toán (?payment=1)"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <Link2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <span className="truncate">{copiedLink ? 'Đã chép Link' : 'Chép Link Trạm'}</span>
          </button>

          <button
            type="button"
            onClick={onBackToLogin}
            className="flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-white/85 hover:bg-white dark:bg-slate-800/90 dark:hover:bg-slate-700 border border-sky-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Đăng nhập thường</span>
          </button>
        </div>
      </div>

      {/* Main QR Gate Body */}
      <div className="relative z-10 max-w-lg mx-auto w-full p-4 sm:p-6 my-auto">
        <div className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-amber-300 dark:border-amber-500/40 p-6 sm:p-8 shadow-2xl text-center space-y-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-400/40 text-amber-700 dark:text-amber-300 text-[11px] font-bold uppercase tracking-wider">
              <QrCode className="w-4 h-4" />
              <span>Quét Đăng Nhập Trạm Thanh Toán</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              Dùng App Admin Quét Mã Này
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Mở tính năng <strong className="text-sky-700 dark:text-cyan-300">Quét Đăng Nhập</strong> trên tài khoản Quản trị viên (Admin) để xác thực và kích hoạt trạm thu ngân này ngay lập tức.
            </p>
          </div>

          <div className="flex flex-col items-center">
            <div className="p-4 rounded-3xl bg-white shadow-[0_0_40px_rgba(245,158,11,0.18)] border-4 border-amber-400/60 relative">
              {status === 'APPROVED' ? (
                <div className="w-56 h-56 sm:w-64 sm:h-64 flex flex-col items-center justify-center gap-3 bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 animate-fade-in">
                  <CheckCircle2 className="w-16 h-16 animate-bounce" />
                  <div className="text-sm font-bold text-slate-900 dark:text-white">Đăng Nhập Thành Công!</div>
                  {approvedInfo?.approvedBy && (
                    <div className="text-xs text-emerald-700 dark:text-emerald-300 font-mono">
                      Xác thực bởi: {approvedInfo.approvedBy.fullName}
                    </div>
                  )}
                </div>
              ) : qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Mã QR Đăng Nhập Trạm Thanh Toán"
                  className="w-56 h-56 sm:w-64 sm:h-64 object-contain select-none"
                />
              ) : (
                <div className="w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center text-slate-500 text-xs">
                  Đang tạo mã QR...
                </div>
              )}
            </div>

            {status === 'PENDING' && (
              <div className="mt-3.5 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-slate-950 border border-sky-200 dark:border-slate-800 text-xs font-mono text-sky-700 dark:text-cyan-300">
                <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 animate-spin" />
                <span>Hiệu lực mã: {mins}:{secs}</span>
              </div>
            )}

            {status === 'EXPIRED' && (
              <div className="mt-3.5 flex items-center gap-2">
                <span className="text-xs text-rose-600 dark:text-rose-400 font-semibold">Mã QR đã hết hạn.</span>
                <button
                  type="button"
                  onClick={initNewSession}
                  className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Tạo mã mới</span>
                </button>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-600 dark:text-slate-400">Mã phiên bảo mật:</span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="font-mono text-amber-700 dark:text-amber-300 font-semibold inline-flex items-center gap-1 hover:text-amber-900 dark:hover:text-amber-200 cursor-pointer"
              title="Sao chép mã phiên"
            >
              <span className="truncate max-w-[180px]">{sessionId || '---'}</span>
              {copiedCode ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      <AdminContactFooter variant="bar" className="relative z-10 shrink-0" />
    </div>
  );
};
