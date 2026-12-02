import React, { useMemo } from 'react';
import {
  Sparkles,
  CreditCard,
  QrCode,
  ScanFace,
  ScanLine,
  Clock,
  CalendarDays,
  CheckCircle2,
  Coffee,
} from 'lucide-react';

export interface TeaCommercialScreensaverProps {
  now: Date;
  stationType: 'PAYMENT' | 'ATTENDANCE_KIOSK';
  activeAttendanceMode?: 'QR' | 'FACE';
  onDismiss: (targetMode?: 'QR' | 'FACE') => void;
  lastPaidSummary?: {
    tableName?: string;
    total?: number;
    paymentMethod?: string;
  } | null;
  idleCountdownSeconds?: number;
}

/* --- High-Fidelity SVG Botanical & Fruit Elements --- */

// Fresh Lemon Slice with translucent pulp vesicles & rind
const LemonSlice: React.FC<{ className?: string; size?: number }> = ({ className = '', size = 72 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    className={`drop-shadow-[0_8px_16px_rgba(234,179,8,0.35)] select-none pointer-events-none ${className}`}
  >
    <defs>
      <radialGradient id="lemonRind" cx="50%" cy="50%" r="50%">
        <stop offset="85%" stopColor="#eab308" />
        <stop offset="92%" stopColor="#fef08a" />
        <stop offset="100%" stopColor="#ca8a04" />
      </radialGradient>
      <radialGradient id="lemonPulp" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.85" />
        <stop offset="70%" stopColor="#facc15" stopOpacity="0.75" />
        <stop offset="100%" stopColor="#eab308" stopOpacity="0.9" />
      </radialGradient>
    </defs>
    {/* Outer Rind */}
    <circle cx="50" cy="50" r="48" fill="url(#lemonRind)" stroke="#fef08a" strokeWidth="1.5" />
    {/* White Pith */}
    <circle cx="50" cy="50" r="43" fill="#ffffff" fillOpacity="0.85" />
    {/* Central Core */}
    <circle cx="50" cy="50" r="6" fill="#fef9c3" />
    {/* 8 Citrus Segments */}
    {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
      <path
        key={angle}
        d="M 50 50 L 46 16 A 38 38 0 0 1 54 16 Z"
        transform={`rotate(${angle} 50 50)`}
        fill="url(#lemonPulp)"
        stroke="#ffffff"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    ))}
    {/* Specular Droplets */}
    <circle cx="34" cy="36" r="2.5" fill="#ffffff" fillOpacity="0.8" />
    <circle cx="62" cy="42" r="2" fill="#ffffff" fillOpacity="0.7" />
  </svg>
);

// Fresh Orange Slice
const OrangeSlice: React.FC<{ className?: string; size?: number }> = ({ className = '', size = 80 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    className={`drop-shadow-[0_8px_18px_rgba(249,115,22,0.4)] select-none pointer-events-none ${className}`}
  >
    <defs>
      <radialGradient id="orangeRind" cx="50%" cy="50%" r="50%">
        <stop offset="85%" stopColor="#ea580c" />
        <stop offset="93%" stopColor="#ffedd5" />
        <stop offset="100%" stopColor="#c2410c" />
      </radialGradient>
      <radialGradient id="orangePulp" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ffedd5" stopOpacity="0.9" />
        <stop offset="60%" stopColor="#fb923c" stopOpacity="0.85" />
        <stop offset="100%" stopColor="#f97316" stopOpacity="0.95" />
      </radialGradient>
    </defs>
    <circle cx="50" cy="50" r="48" fill="url(#orangeRind)" stroke="#fed7aa" strokeWidth="1.5" />
    <circle cx="50" cy="50" r="43" fill="#fff7ed" fillOpacity="0.85" />
    <circle cx="50" cy="50" r="6" fill="#ffedd5" />
    {[0, 40, 80, 120, 160, 200, 240, 280, 320].map((angle) => (
      <path
        key={angle}
        d="M 50 50 L 46 16 A 38 38 0 0 1 54 16 Z"
        transform={`rotate(${angle} 50 50)`}
        fill="url(#orangePulp)"
        stroke="#fff7ed"
        strokeWidth="1.2"
      />
    ))}
  </svg>
);

// Fresh Red Strawberry with seeds & green leaves
const Strawberry: React.FC<{ className?: string; size?: number }> = ({ className = '', size = 64 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    className={`drop-shadow-[0_8px_16px_rgba(244,63,94,0.4)] select-none pointer-events-none ${className}`}
  >
    <defs>
      <radialGradient id="strawberryGlow" cx="40%" cy="35%" r="60%">
        <stop offset="0%" stopColor="#fda4af" />
        <stop offset="40%" stopColor="#f43f5e" />
        <stop offset="85%" stopColor="#be123c" />
        <stop offset="100%" stopColor="#881337" />
      </radialGradient>
    </defs>
    {/* Berry Body */}
    <path
      d="M 50 92 C 30 75 16 52 18 36 C 20 20 38 18 50 24 C 62 18 80 20 82 36 C 84 52 70 75 50 92 Z"
      fill="url(#strawberryGlow)"
      stroke="#ffe4e6"
      strokeWidth="0.8"
    />
    {/* Tiny Golden Seeds */}
    {[
      [36, 40], [50, 42], [64, 40],
      [30, 52], [44, 54], [58, 54], [72, 52],
      [38, 66], [50, 68], [62, 66],
      [46, 78], [54, 78],
    ].map(([x, y], idx) => (
      <ellipse key={idx} cx={x} cy={y} rx="1.4" ry="2.2" fill="#fef08a" transform={`rotate(10 ${x} ${y})`} />
    ))}
    {/* Green Calyx / Leaves */}
    <path
      d="M 50 20 C 44 8 32 10 26 14 C 34 18 42 20 48 24 Z"
      fill="#22c55e"
      stroke="#15803d"
      strokeWidth="0.5"
    />
    <path
      d="M 50 20 C 56 8 68 10 74 14 C 66 18 58 20 52 24 Z"
      fill="#22c55e"
      stroke="#15803d"
      strokeWidth="0.5"
    />
    <path
      d="M 50 20 C 50 6 48 2 52 2 C 54 2 52 10 50 20 Z"
      fill="#16a34a"
      stroke="#15803d"
      strokeWidth="0.5"
    />
  </svg>
);

// Fresh Peach Slice
const PeachSlice: React.FC<{ className?: string; size?: number }> = ({ className = '', size = 68 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    className={`drop-shadow-[0_8px_16px_rgba(251,146,60,0.35)] select-none pointer-events-none ${className}`}
  >
    <defs>
      <linearGradient id="peachGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fecdd3" />
        <stop offset="40%" stopColor="#fb7185" />
        <stop offset="75%" stopColor="#fb923c" />
        <stop offset="100%" stopColor="#f59e0b" />
      </linearGradient>
    </defs>
    <path
      d="M 20 25 C 50 10 85 25 85 65 C 85 85 65 90 45 80 C 25 70 12 50 20 25 Z"
      fill="url(#peachGradient)"
      stroke="#ffe4e6"
      strokeWidth="1.2"
    />
    <path
      d="M 30 35 C 55 25 75 35 75 62 C 65 72 50 68 38 60 C 28 52 24 42 30 35 Z"
      fill="#ffedd5"
      fillOpacity="0.5"
    />
  </svg>
);

// Organic Curved Fresh Green Tea Leaf with delicate veins & dew drops
const TeaLeaf: React.FC<{ className?: string; size?: number; flip?: boolean }> = ({
  className = '',
  size = 64,
  flip = false,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    className={`drop-shadow-[0_6px_14px_rgba(16,185,129,0.4)] select-none pointer-events-none ${className} ${
      flip ? 'scale-x-[-1]' : ''
    }`}
  >
    <defs>
      <linearGradient id="teaLeafGrad" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#047857" />
        <stop offset="45%" stopColor="#10b981" />
        <stop offset="85%" stopColor="#34d399" />
        <stop offset="100%" stopColor="#a7f3d0" />
      </linearGradient>
    </defs>
    {/* Leaf Blade */}
    <path
      d="M 15 85 C 20 60 30 35 70 18 C 88 12 92 14 90 28 C 84 55 65 80 28 88 C 22 89 16 88 15 85 Z"
      fill="url(#teaLeafGrad)"
      stroke="#a7f3d0"
      strokeWidth="1"
    />
    {/* Central Spine */}
    <path
      d="M 18 85 C 32 65 48 48 85 18"
      fill="none"
      stroke="#d1fae5"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    {/* Side Ribs */}
    <path d="M 35 68 C 42 62 48 64 54 62" fill="none" stroke="#6ee7b7" strokeWidth="1" />
    <path d="M 46 56 C 54 50 60 52 66 50" fill="none" stroke="#6ee7b7" strokeWidth="1" />
    <path d="M 58 44 C 66 38 72 40 76 38" fill="none" stroke="#6ee7b7" strokeWidth="1" />
    {/* Sparkling Dew Drop */}
    <circle cx="58" cy="38" r="3.2" fill="#ffffff" fillOpacity="0.85" />
    <circle cx="59.5" cy="36.5" r="1.2" fill="#ffffff" />
  </svg>
);

// Crystal Clear Ice Cube
const IceCube: React.FC<{ className?: string; size?: number }> = ({ className = '', size = 56 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    className={`drop-shadow-[0_8px_20px_rgba(34,211,238,0.35)] select-none pointer-events-none ${className}`}
  >
    <defs>
      <linearGradient id="iceGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ecfeff" stopOpacity="0.8" />
        <stop offset="50%" stopColor="#a5f3fc" stopOpacity="0.4" />
        <stop offset="100%" stopColor="#0891b2" stopOpacity="0.6" />
      </linearGradient>
    </defs>
    {/* Front Face */}
    <polygon
      points="20,40 50,22 80,40 50,58"
      fill="#cffafe"
      fillOpacity="0.65"
      stroke="#ffffff"
      strokeWidth="1.2"
    />
    {/* Left Face */}
    <polygon
      points="20,40 50,58 50,88 20,70"
      fill="url(#iceGrad)"
      stroke="#ffffff"
      strokeWidth="1.2"
    />
    {/* Right Face */}
    <polygon
      points="80,40 50,58 50,88 80,70"
      fill="#06b6d4"
      fillOpacity="0.5"
      stroke="#ffffff"
      strokeWidth="1.2"
    />
    {/* Specular Glint */}
    <line x1="30" y1="46" x2="45" y2="55" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const TeaCommercialScreensaver: React.FC<TeaCommercialScreensaverProps> = ({
  now,
  stationType,
  activeAttendanceMode = 'QR',
  onDismiss,
  lastPaidSummary,
  idleCountdownSeconds,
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
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
    [now]
  );

  const hour = now.getHours();
  const isDayShift = hour >= 8 && hour < 20;

  return (
    <div
      onClick={() => onDismiss()}
      className="fixed inset-0 z-[120] bg-[#020d09] text-slate-100 flex flex-col items-center justify-between p-4 sm:p-8 select-none cursor-pointer overflow-hidden animate-fade-in"
    >
      {/* Cinematic Tea Backdrop Lighting (Liquid Amber & Matcha Emerald Glow) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Sunbeams / Sunlight Caustics streaming from top-center */}
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[550px] bg-[radial-gradient(ellipse_at_top,rgba(250,204,21,0.22),rgba(16,185,129,0.18)_45%,transparent_75%)] animate-tea-sunray blur-2xl" />
        <div className="absolute -bottom-40 -left-40 w-[600px] h-[600px] rounded-full bg-emerald-600/20 blur-[130px] animate-pulse" />
        <div className="absolute -bottom-40 -right-40 w-[650px] h-[650px] rounded-full bg-amber-500/20 blur-[140px] animate-pulse" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full bg-cyan-500/10 blur-[160px]" />

        {/* Effervescent Rising Tea Bubbles */}
        {[
          { left: '10%', delay: '0s', dur: '9s', size: 10 },
          { left: '22%', delay: '2s', dur: '11s', size: 7 },
          { left: '35%', delay: '4.5s', dur: '8.5s', size: 12 },
          { left: '52%', delay: '1.2s', dur: '10s', size: 8 },
          { left: '68%', delay: '3.8s', dur: '9.2s', size: 11 },
          { left: '82%', delay: '0.8s', dur: '12s', size: 9 },
          { left: '92%', delay: '5s', dur: '8s', size: 6 },
        ].map((b, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-gradient-to-t from-emerald-300/60 to-white/90 shadow-[0_0_8px_rgba(255,255,255,0.8)] pointer-events-none"
            style={{
              left: b.left,
              bottom: 0,
              width: `${b.size}px`,
              height: `${b.size}px`,
              animation: `teaBubbleRise ${b.dur} ease-in infinite`,
              animationDelay: b.delay,
            }}
          />
        ))}

        {/* Multi-layered Translucent Tea Liquid Waves (Amber & Emerald currents) */}
        <svg
          className="absolute bottom-0 left-0 w-full h-[45vh] opacity-30 pointer-events-none animate-water-wave"
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
        >
          <path
            fill="rgba(5, 150, 105, 0.45)"
            d="M0,192L48,181.3C96,171,192,149,288,160C384,171,480,213,576,224C672,235,768,213,864,181.3C960,149,1056,107,1152,106.7C1248,107,1344,149,1392,170.7L1440,192L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
          />
        </svg>

        <svg
          className="absolute bottom-0 left-0 w-full h-[40vh] opacity-35 pointer-events-none animate-water-wave-fast"
          style={{ animationDelay: '2.2s' }}
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
        >
          <path
            fill="rgba(217, 119, 6, 0.35)"
            d="M0,96L48,117.3C96,139,192,181,288,186.7C384,192,480,160,576,144C672,128,768,128,864,149.3C960,171,1056,213,1152,218.7C1248,224,1344,192,1392,176L1440,160L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
          />
        </svg>

        <svg
          className="absolute bottom-0 left-0 w-full h-[32vh] opacity-25 pointer-events-none animate-water-wave"
          style={{ animationDelay: '4s' }}
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
        >
          <path
            fill="rgba(6, 182, 212, 0.28)"
            d="M0,224L60,208C120,192,240,160,360,165.3C480,171,600,213,720,224C840,235,960,213,1080,197.3C1200,181,1320,171,1380,165.3L1440,160L1440,320L1380,320C1320,320,1200,320,1080,320C960,320,840,320,720,320C600,320,480,320,360,320C240,320,120,320,60,320L0,320Z"
          />
        </svg>

        {/* Floating Fruits & Tea Leaves drifting and swirling together (Hoa quả & lá trà quện vào nhau) */}
        {/* Top-Left: Fresh Lemon Slice + Tea Leaf */}
        <div className="absolute top-[14%] left-[6%] sm:left-[10%] animate-fruit-drift">
          <LemonSlice size={76} />
        </div>
        <div
          className="absolute top-[26%] left-[16%] sm:left-[18%] animate-fruit-drift-rev"
          style={{ animationDelay: '1.4s' }}
        >
          <TeaLeaf size={68} />
        </div>

        {/* Top-Right: Orange Slice + Strawberry */}
        <div
          className="absolute top-[12%] right-[8%] sm:right-[12%] animate-fruit-drift"
          style={{ animationDelay: '0.8s' }}
        >
          <OrangeSlice size={84} />
        </div>
        <div
          className="absolute top-[28%] right-[18%] sm:right-[20%] animate-fruit-drift-rev"
          style={{ animationDelay: '2.5s' }}
        >
          <Strawberry size={58} />
        </div>

        {/* Middle/Bottom-Left: Peach Slice + Ice Cube */}
        <div
          className="absolute bottom-[28%] left-[8%] sm:left-[14%] animate-fruit-drift-rev"
          style={{ animationDelay: '1.9s' }}
        >
          <PeachSlice size={72} />
        </div>
        <div
          className="absolute bottom-[16%] left-[20%] sm:left-[24%] animate-fruit-drift"
          style={{ animationDelay: '3.2s' }}
        >
          <IceCube size={54} />
        </div>

        {/* Middle/Bottom-Right: Tea Leaf + Ice Cube + Strawberry */}
        <div
          className="absolute bottom-[24%] right-[10%] sm:right-[15%] animate-fruit-drift"
          style={{ animationDelay: '2.1s' }}
        >
          <TeaLeaf size={74} flip />
        </div>
        <div
          className="absolute bottom-[14%] right-[22%] sm:right-[26%] animate-fruit-drift-rev"
          style={{ animationDelay: '0.5s' }}
        >
          <IceCube size={50} />
        </div>
      </div>

      {/* Top Header: Brand Medallion with the User's Uploaded Logo */}
      <div className="relative z-10 flex flex-col items-center text-center space-y-3 pt-2">
        <div className="relative group">
          {/* Rotating Radiant Tea Aura Ring */}
          <div className="absolute -inset-2.5 rounded-[32px] bg-gradient-to-tr from-amber-400 via-emerald-400 to-cyan-400 opacity-70 blur-md animate-tea-aura" />

          {/* Official Shield Badge Logo Container with 97 (left) and 79 (right) */}
          <div className="relative flex items-center justify-center gap-3.5">
            <span className="text-amber-300 font-mono font-black text-sm sm:text-base tracking-tighter drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              97
            </span>
            <div className="relative w-20 h-24 sm:w-24 sm:h-28 rounded-2xl bg-[#3a1b0a] border-2 border-amber-400/80 shadow-[0_0_35px_rgba(245,158,11,0.5)] overflow-hidden flex items-center justify-center p-1.5 transition-transform hover:scale-105">
              <img
                src="/assets/aistudio/image_887ec9b5.png"
                alt="Logo Lá &amp; Cafe"
                className="w-full h-full object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
              />
            </div>
            <span className="text-amber-300 font-mono font-black text-sm sm:text-base tracking-tighter drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              79
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-xl sm:text-3xl font-black tracking-wider text-white uppercase font-serif drop-shadow-[0_2px_12px_rgba(16,185,129,0.4)]">
            LÁ &amp; CAFE
          </div>
          <div className="text-xs sm:text-sm font-semibold tracking-widest text-amber-300 uppercase font-mono">
            BISTRO · TEA &amp; CAFE
          </div>
          <p className="text-[11px] sm:text-xs text-emerald-200/90 italic font-serif max-w-md mx-auto">
            &ldquo;Chắt lọc từng búp trà tươi nguyên bản · Quyện cùng hương vị hoa quả nhiệt đới tươi mát&rdquo;
          </p>
        </div>
      </div>

      {/* Center Main Stage: Time Display & Context Information */}
      <div className="relative z-10 max-w-xl mx-auto w-full text-center space-y-5 my-auto">
        <div className="p-6 sm:p-9 rounded-3xl bg-slate-950/70 backdrop-blur-2xl border border-amber-500/40 shadow-[0_0_60px_rgba(245,158,11,0.2)] space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/50 text-emerald-300 text-[11px] font-mono tracking-wider uppercase">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>
              {stationType === 'PAYMENT'
                ? 'TRẠM THANH TOÁN & HÓA ĐƠN · CHẾ ĐỘ NGHỈ'
                : 'TRẠM QR CHẤM CÔNG · CHẾ ĐỘ NGHỈ'}
            </span>
          </div>

          {/* Majestic Large Digital Clock */}
          <div className="text-5xl sm:text-7xl font-black font-mono tracking-wider text-amber-300 tabular-nums drop-shadow-[0_0_24px_rgba(245,158,11,0.4)]">
            {timeString}
          </div>

          <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-slate-300 font-medium capitalize">
            <CalendarDays className="w-4 h-4 text-emerald-400" />
            <span>{dateString}</span>
          </div>

          {/* Context Card: Payment Station details */}
          {stationType === 'PAYMENT' && (
            <div className="pt-3 border-t border-slate-800/80">
              {lastPaidSummary ? (
                <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-emerald-300 font-mono">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    Vừa thanh toán:{' '}
                    <strong className="text-white">{lastPaidSummary.tableName}</strong> ·{' '}
                    <strong className="text-amber-300">
                      {lastPaidSummary.total?.toLocaleString('vi-VN')}đ
                    </strong>{' '}
                    ({lastPaidSummary.paymentMethod || 'Tiền mặt'})
                  </span>
                </div>
              ) : (
                <div className="text-xs text-slate-300 flex items-center justify-center gap-2">
                  <Coffee className="w-4 h-4 text-amber-400" />
                  <span>Trạm thu ngân sẵn sàng kết nối và in hóa đơn kèm dấu mộc.</span>
                </div>
              )}
            </div>
          )}

          {/* Context Card: Attendance QR Kiosk details */}
          {stationType === 'ATTENDANCE_KIOSK' && (
            <div className="pt-3 border-t border-slate-800/80 flex items-center justify-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  isDayShift
                    ? 'bg-amber-950/70 border-amber-400/50 text-amber-200'
                    : 'bg-indigo-950/70 border-indigo-400/50 text-indigo-200'
                }`}
              >
                {isDayShift ? 'CA NGÀY (08:00 - 17:00)' : 'CA ĐÊM (20:00 - 05:00)'}
              </span>
              <span className="text-xs text-emerald-300 font-mono">
                Sẵn sàng quét mã QR &amp; Khuôn mặt
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Footer Controls & Wake-Up Actions */}
      <div className="relative z-10 pb-2 px-4 flex flex-col items-center gap-3">
        {stationType === 'ATTENDANCE_KIOSK' ? (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss(activeAttendanceMode);
              }}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500 hover:from-emerald-400 hover:to-amber-400 text-slate-950 font-black text-xs sm:text-sm tracking-wide uppercase flex items-center gap-2 shadow-[0_0_24px_rgba(16,185,129,0.5)] cursor-pointer transition-all active:scale-95"
            >
              <ScanLine className="w-4 h-4 stroke-[2.5]" />
              <span>Tắt Nghỉ · Quét Chấm Công</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss('QR');
              }}
              className="px-4 py-3 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-emerald-400/50 text-emerald-300 text-xs font-bold flex items-center gap-1.5 backdrop-blur-md cursor-pointer transition-all"
            >
              <QrCode className="w-4 h-4" />
              <span>Mở Mã QR</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss('FACE');
              }}
              className="px-4 py-3 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-sky-400/50 text-sky-300 text-xs font-bold flex items-center gap-1.5 backdrop-blur-md cursor-pointer transition-all"
            >
              <ScanFace className="w-4 h-4" />
              <span>Mở Khuôn Mặt</span>
            </button>
          </div>
        ) : (
          <div className="animate-bounce">
            <div className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500/25 via-emerald-500/25 to-cyan-500/25 border border-amber-400/60 text-amber-200 text-xs sm:text-sm font-bold shadow-2xl backdrop-blur-md">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>CHẠM HOẶC CLICK BẤT KỲ ĐÂU ĐỂ TIẾP TỤC THANH TOÁN</span>
            </div>
          </div>
        )}

        <div className="text-[11px] text-slate-400 font-mono text-center">
          LÁ &amp; CAFE · Hệ thống quản lý bán hàng &amp; Chấm công thông minh
        </div>
      </div>
    </div>
  );
};
