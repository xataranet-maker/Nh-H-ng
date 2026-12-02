import React, { useMemo } from 'react';
import { Coffee, Sparkles, CreditCard, Clock, CalendarDays, UtensilsCrossed, CheckCircle2 } from 'lucide-react';

interface PaymentStationScreensaverProps {
  now: Date;
  onDismiss: () => void;
  lastPaidSummary?: {
    tableName?: string;
    total?: number;
    paymentMethod?: string;
  } | null;
}

export const PaymentStationScreensaver: React.FC<PaymentStationScreensaverProps> = ({
  now,
  onDismiss,
  lastPaidSummary,
}) => {
  const timeString = useMemo(
    () =>
      now.toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }),
    [now]
  );

  const dateString = useMemo(
    () =>
      now.toLocaleDateString('vi-VN', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    [now]
  );

  return (
    <div
      onClick={onDismiss}
      className="fixed inset-0 z-50 bg-[#020817] text-slate-100 flex flex-col items-center justify-between p-6 sm:p-10 select-none cursor-pointer overflow-hidden animate-fade-in"
    >
      {/* Background Glowing Water Gradients & Animated Waving Currents */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-[550px] h-[550px] rounded-full bg-cyan-600/15 blur-[120px] animate-pulse" />
        <div className="absolute -bottom-40 -right-40 w-[600px] h-[600px] rounded-full bg-amber-500/15 blur-[140px] animate-pulse" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-emerald-600/10 blur-[160px]" />

        {/* Gentle Rolling Water Waves SVG */}
        <svg
          className="absolute bottom-0 left-0 w-full h-[40vh] opacity-35 pointer-events-none animate-water-wave"
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
        >
          <path
            fill="rgba(6, 182, 212, 0.25)"
            d="M0,160L48,176C96,192,192,224,288,213.3C384,203,480,149,576,149.3C672,149,768,203,864,213.3C960,224,1056,192,1152,165.3C1248,139,1344,117,1392,106.7L1440,96L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
          />
        </svg>
        <svg
          className="absolute bottom-0 left-0 w-full h-[35vh] opacity-30 pointer-events-none animate-water-wave"
          style={{ animationDelay: '1.8s' }}
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
        >
          <path
            fill="rgba(245, 158, 11, 0.2)"
            d="M0,96L48,112C96,128,192,160,288,181.3C384,203,480,213,576,197.3C672,181,768,139,864,128C960,117,1056,139,1152,160C1248,181,1344,203,1392,213.3L1440,224L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
          />
        </svg>

        {/* Floating Fruits & Coffee/Tea Elements Drifting in Waves */}
        <div className="absolute top-[22%] left-[12%] p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-300 animate-fruit-drift shadow-lg backdrop-blur-md">
          <Coffee className="w-8 h-8" />
        </div>
        <div
          className="absolute top-[30%] right-[15%] p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 animate-fruit-drift shadow-lg backdrop-blur-md"
          style={{ animationDelay: '1.2s' }}
        >
          <Sparkles className="w-8 h-8" />
        </div>
        <div
          className="absolute bottom-[28%] left-[18%] p-3.5 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 animate-fruit-drift shadow-lg backdrop-blur-md"
          style={{ animationDelay: '2.4s' }}
        >
          <UtensilsCrossed className="w-7 h-7" />
        </div>
        <div
          className="absolute bottom-[35%] right-[22%] p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-300 animate-fruit-drift shadow-lg backdrop-blur-md"
          style={{ animationDelay: '0.8s' }}
        >
          <CreditCard className="w-7 h-7" />
        </div>
      </div>

      {/* Top Header: App Branding / Logo */}
      <div className="relative z-10 flex flex-col items-center text-center space-y-2">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-amber-500/20 border-2 border-amber-400/60 flex items-center justify-center text-amber-400 shadow-[0_0_50px_rgba(245,158,11,0.35)]">
          <Coffee className="w-9 h-9 sm:w-11 sm:h-11" />
        </div>
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase font-serif">
            Lá &amp; Cà Phê · Bistro, Tea &amp; Cafe
          </h1>
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 text-xs font-mono tracking-wider uppercase">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            <span>TRẠM THANH TOÁN · CHẾ ĐỘ NGHỈ / CHỜ</span>
          </div>
        </div>
      </div>

      {/* Center Main Clock & Last Paid Summary Card */}
      <div className="relative z-10 max-w-xl mx-auto w-full text-center space-y-6">
        <div className="p-8 sm:p-10 rounded-3xl bg-slate-900/80 backdrop-blur-xl border border-amber-500/30 shadow-[0_0_60px_rgba(245,158,11,0.15)] space-y-4">
          <div className="text-5xl sm:text-7xl font-black font-mono tracking-wider text-amber-300 tabular-nums">
            {timeString}
          </div>
          <div className="flex items-center justify-center gap-2 text-sm sm:text-base text-slate-300 font-medium capitalize">
            <CalendarDays className="w-4 h-4 text-emerald-400" />
            <span>{dateString}</span>
          </div>

          {lastPaidSummary ? (
            <div className="pt-4 border-t border-slate-800 flex items-center justify-center gap-2.5 text-xs sm:text-sm text-emerald-300 font-mono">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Vừa thanh toán xong: <strong className="text-white">{lastPaidSummary.tableName}</strong> ·{' '}
                <strong className="text-amber-300">
                  {lastPaidSummary.total?.toLocaleString('vi-VN')}đ
                </strong>{' '}
                ({lastPaidSummary.paymentMethod || 'Tiền mặt'})
              </span>
            </div>
          ) : (
            <div className="pt-4 border-t border-slate-800 text-xs text-slate-400">
              Trạm thu ngân sẵn sàng ghi nhận đơn và in hóa đơn kèm dấu mộc xác nhận.
            </div>
          )}
        </div>
      </div>

      {/* Footer Wakeup Instruction */}
      <div className="relative z-10 text-center space-y-2 animate-bounce">
        <div className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500/20 via-cyan-500/20 to-emerald-500/20 border border-amber-400/50 text-amber-200 text-sm font-bold shadow-xl">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>CHẠM HOẶC CLICK BẤT KỲ ĐÂU ĐỂ TIẾP TỤC THANH TOÁN ĐƠN MỚI</span>
        </div>
      </div>
    </div>
  );
};
