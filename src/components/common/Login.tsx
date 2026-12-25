import React, { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { UserAccount, StaffRecord } from '../../types';
import {
  Lock,
  User,
  ArrowRight,
  QrCode,
  ScanLine,
  FileText,
  Download,
  Eye,
  EyeOff,
  RotateCw,
  Coffee,
  ChefHat,
  UserPlus,
  CreditCard,
  Phone,
  MapPin,
  Loader2,
  Check,
  LayoutGrid,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { AppQRModal } from './AppQRModal';
import { AppDownloadModal } from './AppDownloadModal';
import { StaffQRScannerModal } from './StaffQRScannerModal';
import { AdminContactFooter } from './AdminContactFooter';
import { CustomerAuthModal } from '../fnb/CustomerAuthModal';
import { getEffectiveStaffPin } from '../../lib/staffPin';
import { InstallerDownloadLinks } from '../../lib/installerLinks';
import { isPackagedAppShell } from '../../lib/apiBase';
import { normalizePhoneUsername, verifyCustomerPassword } from '../../lib/storeLocation';
import { HeaderSkyBackdrop } from './HeaderSkyBackdrop';
import { ThemeWeatherTogglePill } from './ThemeWeatherTogglePill';
import { BrandLogoBadge } from './BrandLogoBadge';
import { DEFAULT_STORE_DEPARTMENT } from '../../lib/departments';

const REMEMBER_USER_KEY = 'quynhtea_remember_login_id';

interface LoginProps {
  users: UserAccount[];
  allStaff: StaffRecord[];
  onLogin: (user: UserAccount) => void;
  onQrQuickAccess?: (params: { employeeId: string; token: string }, staff: StaffRecord) => void;
  onOpenCustomerMenu?: () => void;
  onOpenCatalog?: () => void;
  onOpenQrcodeGate?: () => void;
  onOpenPaymentStation?: () => void;
  onRegisterCustomer?: (payload: {
    fullName: string;
    phone: string;
    address: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; user?: UserAccount }>;
  onCustomerLogin?: (
    phone: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; user?: UserAccount }>;
  installerLinks?: InstallerDownloadLinks | null;
}

interface GlassyChamferShellProps {
  children: React.ReactNode;
  contentOpacity?: number;
}

const GlassyChamferShell: React.FC<GlassyChamferShellProps> = ({
  children,
  contentOpacity = 1,
}) => {
  const uid = useId().replace(/:/g, '');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState({ w: 445, h: 520 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const nextW = el.offsetWidth;
      const nextH = el.offsetHeight;
      if (nextW > 0 && nextH > 0) {
        setBox((prev) =>
          prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }
        );
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    if (typeof ResizeObserver === 'undefined') {
      return () => window.removeEventListener('resize', updateSize);
    }
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const w = Math.max(280, box.w);
  const h = Math.max(280, box.h);
  const c = 64; // 45-degree chamfer cut at Top-Left & Bottom-Right
  const r = 22; // Smooth corner radius at Top-Right & Bottom-Left
  const k = 9;  // Smooth transition curve at chamfer vertices

  // Main chamfered perimeter SVG path (1:1 CSS pixels)
  const cardBorderPath = [
    `M ${c + k} 1.5`,
    `L ${w - r} 1.5`,
    `Q ${w - 1.5} 1.5 ${w - 1.5} ${r}`,
    `L ${w - 1.5} ${h - c - k}`,
    `Q ${w - 1.5} ${h - c} ${w - 1.5 - k * 0.72} ${h - c + k * 0.72}`,
    `L ${w - c + k * 0.72} ${h - 1.5 - k * 0.72}`,
    `Q ${w - c} ${h - 1.5} ${w - c - k} ${h - 1.5}`,
    `L ${r} ${h - 1.5}`,
    `Q 1.5 ${h - 1.5} 1.5 ${h - r}`,
    `L 1.5 ${c + k}`,
    `Q 1.5 ${c} ${1.5 + k * 0.72} ${c - k * 0.72}`,
    `L ${c - k * 0.72} ${1.5 + k * 0.72}`,
    `Q ${c} 1.5 ${c + k} 1.5`,
    'Z',
  ].join(' ');

  // Top-Left floating rounded glass triangle cap (49x49 inside the 64px chamfer gap)
  const topLeftTriPath = 'M 14 2 L 45 2 Q 52 2 47 7 L 7 47 Q 2 52 2 45 L 2 14 Q 2 2 14 2 Z';
  // Bottom-Right floating rounded glass triangle cap (mirrored)
  const bottomRightTriPath = `M ${w - 14} ${h - 2} L ${w - 45} ${h - 2} Q ${w - 52} ${h - 2} ${w - 47} ${h - 7} L ${w - 7} ${h - 47} Q ${w - 2} ${h - 52} ${w - 2} ${h - 45} L ${w - 2} ${h - 14} Q ${w - 2} ${h - 2} ${w - 14} ${h - 2} Z`;

  const ledBeamGradId = `ledBeamGrad-${uid}`;
  const ledCoreGradId = `ledCoreGrad-${uid}`;
  const ledGlowFilterId = `ledGlowFilter-${uid}`;
  const triFillTLId = `triFillTL-${uid}`;
  const triFillBRId = `triFillBR-${uid}`;

  return (
    <div
      ref={containerRef}
      className="relative w-full drop-shadow-[0_22px_48px_rgba(15,23,42,0.16)] dark:drop-shadow-[0_32px_72px_rgba(0,0,0,0.88)]"
    >
      {/* Ambient Cyan Glows behind the Two Chamfered Corners */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-4 -left-4 w-32 h-32 rounded-full bg-cyan-400/24 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-4 -right-4 w-32 h-32 rounded-full bg-sky-400/24 blur-2xl"
      />

      {/* Frosted Chamfered Glass Card Body clipped cleanly to match SVG border */}
      <div
        className="relative bg-white/95 dark:bg-[#06111c]/82 backdrop-blur-xl px-7 py-8 sm:px-9 sm:py-8 overflow-hidden shadow-[0_18px_46px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.16)]"
        style={{
          clipPath: `polygon(${c}px 1px, calc(100% - ${r}px) 1px, calc(100% - 7px) 4px, calc(100% - 2px) 10px, calc(100% - 1px) ${r}px, calc(100% - 1px) calc(100% - ${c}px), calc(100% - ${c}px) calc(100% - 1px), ${r}px calc(100% - 1px), 7px calc(100% - 4px), 2px calc(100% - 10px), 1px calc(100% - ${r}px), 1px ${c}px)`,
        }}
      >
        {/* Glossy Diagonal Surface Reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,rgba(255,255,255,0.08)_0%,rgba(56,189,248,0.03)_34%,transparent_62%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-20 w-72 h-56 rounded-full bg-cyan-400/12 blur-2xl"
        />

        <motion.div
          animate={{ opacity: contentOpacity }}
          transition={{ duration: 0.2 }}
          className="relative z-10"
        >
          {children}
        </motion.div>
      </div>

      {/* Exact 1:1 SVG Overlay: Two Corner Prism Triangles + Dual Chasing LED Perimeter Beams */}
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full overflow-visible z-20"
      >
        <defs>
          <filter id={ledGlowFilterId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id={ledBeamGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#22d3ee" stopOpacity="1" />
            <stop offset="100%" stopColor="#a5f3fc" stopOpacity="1" />
          </linearGradient>

          <linearGradient id={ledCoreGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#ecfeff" stopOpacity="1" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.95" />
          </linearGradient>

          <linearGradient id={triFillTLId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.38" />
            <stop offset="60%" stopColor="#0ea5e9" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#082f49" stopOpacity="0.45" />
          </linearGradient>

          <linearGradient id={triFillBRId} x1="100%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.38" />
            <stop offset="60%" stopColor="#0ea5e9" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#082f49" stopOpacity="0.45" />
          </linearGradient>
        </defs>

        {/* Base Steel-Cyan Hairline Border around Main Chamfered Card */}
        <path
          d={cardBorderPath}
          fill="none"
          stroke="rgba(148, 163, 184, 0.28)"
          strokeWidth="1.4"
        />

        {/* Running LED Glow Halo (Primary Beam) */}
        <path
          d={cardBorderPath}
          pathLength={1000}
          fill="none"
          stroke={`url(#${ledBeamGradId})`}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray="210 790"
          filter={`url(#${ledGlowFilterId})`}
          className="animate-glassy-led-chase"
        />

        {/* Running LED Razor Core (Primary Beam) */}
        <path
          d={cardBorderPath}
          pathLength={1000}
          fill="none"
          stroke={`url(#${ledCoreGradId})`}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeDasharray="175 825"
          className="animate-glassy-led-chase"
        />

        {/* Opposing Secondary Running LED Beam (180° opposite along perimeter) */}
        <path
          d={cardBorderPath}
          pathLength={1000}
          fill="none"
          stroke="#22d3ee"
          strokeOpacity="0.72"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="135 865"
          filter={`url(#${ledGlowFilterId})`}
          className="animate-glassy-led-chase-alt"
        />
        <path
          d={cardBorderPath}
          pathLength={1000}
          fill="none"
          stroke="#cffafe"
          strokeOpacity="0.88"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="110 890"
          className="animate-glassy-led-chase-alt"
        />

        {/* Corner Cap 1: Top-Left Glowing Glass Prism Triangle */}
        <path
          d={topLeftTriPath}
          fill={`url(#${triFillTLId})`}
          stroke="rgba(103, 232, 249, 0.45)"
          strokeWidth="1.3"
        />
        <path
          d={topLeftTriPath}
          pathLength={1000}
          fill="none"
          stroke="#67e8f9"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="340 660"
          filter={`url(#${ledGlowFilterId})`}
          className="animate-glassy-led-chase"
        />

        {/* Corner Cap 2: Bottom-Right Glowing Glass Prism Triangle */}
        <path
          d={bottomRightTriPath}
          fill={`url(#${triFillBRId})`}
          stroke="rgba(103, 232, 249, 0.45)"
          strokeWidth="1.3"
        />
        <path
          d={bottomRightTriPath}
          pathLength={1000}
          fill="none"
          stroke="#67e8f9"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="340 660"
          filter={`url(#${ledGlowFilterId})`}
          className="animate-glassy-led-chase-alt"
        />
      </svg>
    </div>
  );
};

export const Login: React.FC<LoginProps> = ({
  users,
  allStaff,
  onLogin,
  onQrQuickAccess,
  onOpenCustomerMenu,
  onOpenCatalog,
  onOpenQrcodeGate,
  onOpenPaymentStation,
  onRegisterCustomer,
  onCustomerLogin,
  installerLinks,
}) => {
  const [username, setUsername] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_USER_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_USER_KEY));
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // 3D Card Flip State (matches Glassy Login Form v3 180-deg rotation)
  const [isFlipped, setIsFlipped] = useState(false);
  const [isFlippingMid, setIsFlippingMid] = useState(false);
  const [backTab, setBackTab] = useState<'register' | 'tools'>(
    onRegisterCustomer ? 'register' : 'tools'
  );
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [error, setError] = useState<string | null>(null);

  // Create Account (Back Face) State
  const [regFullName, setRegFullName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regAgreed, setRegAgreed] = useState(true);
  const [regError, setRegError] = useState<string | null>(null);
  const [regLoading, setRegLoading] = useState(false);

  // Modals
  const [showQRModal, setShowQRModal] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [customerModalMode, setCustomerModalMode] = useState<'register' | 'login' | null>(null);
  const showDownloadAction = !isPackagedAppShell();

  useEffect(() => {
    try {
      if (rememberMe && username.trim()) {
        localStorage.setItem(REMEMBER_USER_KEY, username.trim());
      } else if (!rememberMe) {
        localStorage.removeItem(REMEMBER_USER_KEY);
      }
    } catch {
      // ignore storage failure
    }
  }, [rememberMe, username]);

  const triggerFlip = (nextFlipped: boolean, targetBackTab?: 'register' | 'tools') => {
    if (targetBackTab) setBackTab(targetBackTab);
    setRegError(null);
    setError(null);
    setIsFlippingMid(true);
    setIsFlipped(nextFlipped);
    window.setTimeout(() => {
      setIsFlippingMid(false);
    }, 340);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedUser = username.trim();
    const trimmedPass = password.trim();
    const normalizedPhone = normalizePhoneUsername(trimmedUser);

    try {
      if (rememberMe && trimmedUser) {
        localStorage.setItem(REMEMBER_USER_KEY, trimmedUser);
      }
    } catch {
      // ignore
    }

    // 1. Check non-staff manager / admin / customer / station user accounts first
    const foundManager = users.find(
      (u) =>
        u.role !== 'staff' &&
        ((u.username || '').trim().toLowerCase() === trimmedUser.toLowerCase() ||
          (u.role === 'customer' &&
            normalizedPhone.length >= 9 &&
            normalizePhoneUsername(u.phone || u.username) === normalizedPhone))
    );

    if (foundManager) {
      if (foundManager.passwordHash) {
        const verified = await verifyCustomerPassword(trimmedPass, foundManager.passwordHash);
        if (verified) {
          onLogin(foundManager);
          return;
        }
        setError('Số điện thoại hoặc mật khẩu khách hàng không chính xác.');
        return;
      }

      const storedPass = (foundManager.password || '').trim();
      const isRootManager = (foundManager.username || '').trim().toLowerCase() === 'quynhtea';
      const isMatch =
        !storedPass ||
        storedPass === trimmedPass ||
        (isRootManager &&
          storedPass === 'New123@' &&
          (trimmedPass === '123' || trimmedPass.toLowerCase() === 'new123@'));

      if (isMatch) {
        onLogin(foundManager);
        return;
      }
      setError('Tài khoản hoặc mật khẩu không chính xác.');
      return;
    }

    // 2. Check employee ID login (Dùng chung mã PIN với Quét Mã QR; mặc định lần đầu 123)
    const foundStaff = allStaff.find(
      (s) => (s.employeeId || '').trim().toLowerCase() === trimmedUser.toLowerCase()
    );

    if (foundStaff) {
      const matchedAccount = users.find(
        (u) => (u.username || '').trim().toLowerCase() === trimmedUser.toLowerCase() && u.role === 'staff'
      );
      const expectedPin = getEffectiveStaffPin(foundStaff, matchedAccount?.password);
      if (trimmedPass === expectedPin) {
        onLogin({
          username: foundStaff.employeeId,
          fullName: foundStaff.fullName,
          role: 'staff',
          employeeId: foundStaff.employeeId,
          department: foundStaff.department || DEFAULT_STORE_DEPARTMENT,
        });
        return;
      }
      setError(
        'Mã PIN nhân viên không chính xác. Nếu quên, vui lòng liên hệ phòng HC & NS để cấp lại.'
      );
      return;
    }

    // 3. Check any remaining staff user account without StaffRecord
    const foundUser = users.find(
      (u) => (u.username || '').trim().toLowerCase() === trimmedUser.toLowerCase()
    );

    if (foundUser) {
      const storedUserPass = (foundUser.password || '').trim();
      if (!storedUserPass || storedUserPass === trimmedPass) {
        onLogin(foundUser);
        return;
      }
    }

    // 4. Fallback shortcuts
    if (
      trimmedUser.toLowerCase() === 'quynhtea' &&
      (trimmedPass === 'New123@' || trimmedPass.toLowerCase() === 'new123@' || trimmedPass === '123')
    ) {
      onLogin({
        username: 'quynhtea',
        fullName: 'Ban Quản Lý QUỲNH TEA',
        role: 'admin',
        employeeId: 'QT001',
        department: 'ADMIN',
      });
      return;
    }
    if (trimmedUser.toLowerCase() === 'admin' && trimmedPass === '123') {
      onLogin({
        username: 'admin',
        fullName: 'Root Admin',
        role: 'admin',
      });
      return;
    }
    if (trimmedUser.toLowerCase() === 'qrcode' && trimmedPass === '123') {
      onLogin({
        username: 'QRCODE',
        fullName: 'Trạm QR Chấm Công',
        role: 'qrcode',
        employeeId: 'QRCODE',
        department: 'ALL',
      });
      return;
    }
    if (
      (trimmedUser.toLowerCase() === 'an ninh' || trimmedUser.toLowerCase() === 'anninh') &&
      trimmedPass === '123'
    ) {
      onLogin({
        username: 'AN NINH',
        fullName: 'Bảo Vệ / An Ninh Cổng',
        role: 'security',
        employeeId: 'ANNINH',
        department: 'SECURITY',
      });
      return;
    }
    if (
      (trimmedUser.toLowerCase() === 'giao đơn' ||
        trimmedUser.toLowerCase() === 'giao don' ||
        trimmedUser.toLowerCase() === 'giaodon') &&
      trimmedPass === '123'
    ) {
      onLogin({
        username: 'GIAO ĐƠN',
        fullName: 'Nhân Viên Giao Đơn',
        role: 'delivery',
        employeeId: 'GIAODON',
        department: 'DELIVERY',
      });
      return;
    }

    setError('Tài khoản hoặc mật khẩu không chính xác.');
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRegisterCustomer) return;
    setRegError(null);

    if (!regFullName.trim()) {
      setRegError('Vui lòng nhập họ và tên.');
      return;
    }
    if (!regPhone.trim()) {
      setRegError('Vui lòng nhập số điện thoại.');
      return;
    }
    if (!regAddress.trim()) {
      setRegError('Vui lòng nhập địa chỉ giao hàng.');
      return;
    }
    if (regPassword.trim().length < 3) {
      setRegError('Mật khẩu cần tối thiểu 3 ký tự.');
      return;
    }
    if (regPassword.trim() !== regConfirmPassword.trim()) {
      setRegError('Mật khẩu xác nhận chưa trùng khớp.');
      return;
    }
    if (!regAgreed) {
      setRegError('Vui lòng xác nhận đồng ý điều khoản QUỲNH TEA.');
      return;
    }

    setRegLoading(true);
    try {
      const result = await onRegisterCustomer({
        fullName: regFullName.trim(),
        phone: regPhone.trim(),
        address: regAddress.trim(),
        password: regPassword.trim(),
      });
      if (!result.ok) {
        setRegError(result.error || 'Không thể tạo tài khoản. Vui lòng thử lại.');
      }
    } catch {
      setRegError('Có lỗi xảy ra khi đăng ký tài khoản.');
    } finally {
      setRegLoading(false);
    }
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const py = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setTilt({
      rx: Math.max(-4.5, Math.min(4.5, -py * 8)),
      ry: Math.max(-4.5, Math.min(4.5, px * 8)),
    });
  };

  const resetCardTilt = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#090f1a] flex flex-col justify-between gap-4 safe-area-page select-none text-slate-900 dark:text-slate-100 relative overflow-x-hidden">
      {/* Slim Single-Row Header with Dynamic Sky Backdrop */}
      <header className="relative z-10 max-w-6xl mx-auto w-full rounded-2xl border border-sky-200/90 dark:border-slate-800/90 bg-[#e8f4fe] dark:bg-[#07111e] px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-3 overflow-hidden shadow-sm">
        <HeaderSkyBackdrop />

        <div className="relative z-10 flex items-center gap-2.5 shrink-0">
          <BrandLogoBadge size="sm" />
          <div className="whitespace-nowrap">
            <div className="font-bold text-sm tracking-tight text-slate-900 dark:text-white leading-tight">
              QUỲNH TEA
            </div>
            <div className="text-[10px] text-sky-700 dark:text-cyan-300/85 font-mono tracking-wider leading-tight">
              Bistro, Tea &amp; Cafe
            </div>
          </div>
        </div>

        {/* Mobile Quick Controls */}
        <div className="relative z-10 flex md:hidden items-center gap-1.5 shrink-0">
          <ThemeWeatherTogglePill showWeather={false} />
          {onOpenCustomerMenu && (
            <button
              type="button"
              onClick={onOpenCustomerMenu}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/85 dark:bg-cyan-500/20 border border-sky-300 dark:border-cyan-400/45 text-sky-800 dark:text-cyan-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
            >
              <Coffee className="w-3 h-3" />
              <span>Menu</span>
            </button>
          )}
        </div>

        {/* Desktop Single-Line Actions + Weather/Theme Toggle */}
        <nav className="relative z-10 hidden md:flex items-center gap-2 shrink-0">
          <ThemeWeatherTogglePill />
          {onOpenCustomerMenu && (
            <button
              type="button"
              onClick={onOpenCustomerMenu}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/85 hover:bg-white dark:bg-[#081523]/75 dark:hover:bg-cyan-500/20 border border-sky-300 dark:border-cyan-300/30 text-sky-800 dark:text-cyan-200 text-xs font-semibold backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Coffee className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-300" />
              <span>Menu Chọn Món</span>
            </button>
          )}
          {onOpenQrcodeGate && (
            <button
              type="button"
              onClick={onOpenQrcodeGate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/85 hover:bg-white dark:bg-[#081523]/75 dark:hover:bg-cyan-500/20 border border-sky-200 dark:border-white/12 hover:border-sky-400 dark:hover:border-cyan-300/40 text-slate-800 dark:text-slate-200 text-xs font-medium backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <QrCode className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Trạm QRCODE</span>
            </button>
          )}
          {onOpenCatalog && (
            <button
              type="button"
              onClick={onOpenCatalog}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 border border-amber-300 dark:border-amber-400/45 text-amber-800 dark:text-amber-200 text-xs font-semibold backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
              <span>Giới thiệu App</span>
            </button>
          )}
          {showDownloadAction && (
            <button
              type="button"
              onClick={() => setShowDownloadModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/85 hover:bg-white dark:bg-[#081523]/75 dark:hover:bg-cyan-500/20 border border-sky-200 dark:border-white/12 hover:border-sky-400 dark:hover:border-cyan-300/40 text-slate-800 dark:text-slate-200 text-xs font-medium backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Tải App</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowQRModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/85 hover:bg-white dark:bg-[#081523]/75 dark:hover:bg-cyan-500/20 border border-sky-200 dark:border-white/12 hover:border-sky-400 dark:hover:border-cyan-300/40 text-slate-800 dark:text-slate-200 text-xs font-medium backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <QrCode className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
            <span>Mã QR App</span>
          </button>
        </nav>
      </header>

      {/* Main 3D Glassy Login Form V3 Focal Centerpiece */}
      <main
        className="relative z-10 w-full max-w-[445px] mx-auto my-auto py-2"
        style={{ perspective: '1400px' }}
        onPointerMove={handleCardPointerMove}
        onPointerLeave={resetCardTilt}
      >
        {/* Outer Pointer Parallax Tilt Wrapper */}
        <motion.div
          initial={{ opacity: 0, rotateY: -22, y: 20, scale: 0.94 }}
          animate={{
            opacity: 1,
            rotateX: tilt.rx,
            rotateY: tilt.ry,
            y: 0,
            scale: 1,
          }}
          transition={{
            opacity: { duration: 0.5 },
            y: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
            scale: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
            rotateX: { type: 'spring', stiffness: 210, damping: 24 },
            rotateY: { type: 'spring', stiffness: 210, damping: 24 },
          }}
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Inner 180° 3D Flip Prism Container */}
          <motion.div
            animate={{
              rotateY: isFlipped ? 180 : 0,
              scale: isFlippingMid ? 0.94 : 1,
            }}
            transition={{
              rotateY: { duration: 0.82, ease: [0.22, 1, 0.36, 1] },
              scale: { duration: 0.34, ease: [0.16, 1, 0.3, 1] },
            }}
            style={{ transformStyle: 'preserve-3d' }}
            className="grid grid-cols-1 items-center"
          >
            {/* ==================== FRONT FACE: SIGN IN (WELCOME BACK) ==================== */}
            <div
              className={`col-start-1 row-start-1 glassy-backface-hidden ${
                isFlipped ? 'pointer-events-none' : 'pointer-events-auto'
              }`}
              style={{ transform: 'rotateY(0deg) translateZ(2px)' }}
            >
              <GlassyChamferShell contentOpacity={isFlippingMid ? 0.15 : 1}>
                <div className="space-y-5">
                  {/* Centered Two-Tone Heading */}
                  <div className="text-center space-y-1.5 pt-2 px-4 sm:px-6">
                    <h1 className="text-[25px] sm:text-[28px] font-bold tracking-tight leading-tight text-balance">
                      <span className="text-slate-900 dark:text-white">Đăng Nhập </span>
                      <span className="text-sky-600 dark:text-[#22d3ee] dark:drop-shadow-[0_0_18px_rgba(34,211,238,0.5)]">
                        Hệ Thống
                      </span>
                    </h1>
                    <p className="text-xs text-slate-600 dark:text-slate-400 max-w-[30ch] mx-auto leading-relaxed">
                      Nhập thông tin tài khoản để truy cập hệ thống QUỲNH TEA
                    </p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-3.5">
                    {error && (
                      <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/65 border border-rose-300 dark:border-rose-500/45 text-rose-700 dark:text-rose-200 text-xs text-center">
                        {error}
                      </div>
                    )}

                    {/* Account / Employee ID / Phone */}
                    <div className="space-y-1.5">
                      <label className="block text-[11.5px] font-medium text-slate-700 dark:text-slate-300/90 pl-0.5">
                        Tài khoản / Mã NV / SĐT khách
                      </label>
                      <div className="relative flex items-center bg-slate-50 dark:bg-[#040b14]/78 border border-slate-300 dark:border-white/12 hover:border-sky-400 dark:hover:border-cyan-300/35 focus-within:border-sky-500 dark:focus-within:border-[#22d3ee]/85 focus-within:shadow-[0_0_16px_rgba(14,165,233,0.18)] rounded-xl transition-all duration-200">
                        <User className="w-4 h-4 text-slate-500 dark:text-slate-400 ml-3.5 shrink-0" />
                        <input
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="Mã nhân viên, tài khoản hoặc SĐT"
                          className="w-full bg-transparent px-3 py-2.5 text-xs sm:text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                          required
                        />
                      </div>
                    </div>

                    {/* Password / PIN */}
                    <div className="space-y-1.5">
                      <label className="block text-[11.5px] font-medium text-slate-700 dark:text-slate-300/90 pl-0.5">
                        Mật khẩu / Mã PIN
                      </label>
                      <div className="relative flex items-center bg-slate-50 dark:bg-[#040b14]/78 border border-slate-300 dark:border-white/12 hover:border-sky-400 dark:hover:border-cyan-300/35 focus-within:border-sky-500 dark:focus-within:border-[#22d3ee]/85 focus-within:shadow-[0_0_16px_rgba(14,165,233,0.18)] rounded-xl transition-all duration-200">
                        <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400 ml-3.5 shrink-0" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full bg-transparent px-3 py-2.5 text-xs sm:text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="p-2 mr-1 text-slate-500 hover:text-sky-700 dark:text-slate-400 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                          aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Remember me */}
                    <div className="flex items-center justify-between gap-2 text-[11.5px] pt-0.5">
                      <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer group">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={rememberMe}
                          onClick={() => setRememberMe((prev) => !prev)}
                          className={`w-4 h-4 rounded flex items-center justify-center border transition-all cursor-pointer ${
                            rememberMe
                              ? 'bg-sky-500 dark:bg-cyan-400 border-sky-500 dark:border-cyan-300 text-white dark:text-slate-950 shadow-[0_0_10px_rgba(14,165,233,0.35)]'
                              : 'bg-white dark:bg-[#040b14]/80 border-slate-300 dark:border-white/25 group-hover:border-sky-400 dark:group-hover:border-cyan-400/60'
                          }`}
                        >
                          {rememberMe && <Check className="w-3 h-3 stroke-[3]" />}
                        </button>
                        <span>Ghi nhớ tài khoản</span>
                      </label>
                    </div>

                    {/* Luminous Primary CTA Button */}
                    <motion.button
                      type="submit"
                      whileHover={{ scale: 1.015 }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="group relative overflow-hidden w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#22d3ee] via-[#0ea5e9] to-[#0284c7] hover:from-[#38bdf8] hover:via-[#0ea5e9] hover:to-[#0369a1] border-t border-white/35 text-white text-xs sm:text-sm font-bold shadow-[0_8px_28px_rgba(14,165,233,0.35)] hover:shadow-[0_10px_36px_rgba(34,211,238,0.5)] transition-all cursor-pointer"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-glassy-sheen"
                      />
                      <span className="relative z-10">Vào Hệ Thống</span>
                      <ArrowRight className="w-4 h-4 relative z-10 group-hover:translate-x-0.5 transition-transform" />
                    </motion.button>

                    {/* Divider */}
                    <div className="relative flex items-center py-1">
                      <div className="flex-grow border-t border-slate-200 dark:border-white/12" />
                      <span className="shrink mx-3 text-[11px] text-slate-500 dark:text-slate-400">
                        Hoặc truy cập nhanh
                      </span>
                      <div className="flex-grow border-t border-slate-200 dark:border-white/12" />
                    </div>

                    {/* Symmetrical 2-Button Glass Row */}
                    <div className="grid grid-cols-2 gap-3">
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() =>
                          onOpenCustomerMenu ? onOpenCustomerMenu() : setShowQRModal(true)
                        }
                        className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-sky-50 dark:bg-[#071321]/82 dark:hover:bg-cyan-500/15 border border-slate-200 dark:border-white/14 hover:border-sky-300 dark:hover:border-cyan-300/50 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Coffee className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
                        <span className="whitespace-nowrap">
                          {onOpenCustomerMenu ? 'Menu Chọn Món' : 'Mã QR App'}
                        </span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setShowQRScanner(true)}
                        className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-sky-50 dark:bg-[#071321]/82 dark:hover:bg-cyan-500/15 border border-slate-200 dark:border-white/14 hover:border-sky-300 dark:hover:border-cyan-300/50 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <ScanLine className="w-4 h-4 text-sky-600 dark:text-cyan-300 shrink-0" />
                        <span className="whitespace-nowrap">Quét Mã QR</span>
                      </motion.button>
                    </div>
                    {/* Prominent Full-Width Utilities & Stations Trigger */}
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.015 }}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => triggerFlip(true, 'tools')}
                      className="group w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500/12 via-teal-500/12 to-sky-500/12 hover:from-emerald-500/20 hover:via-teal-500/20 hover:to-sky-500/20 dark:from-emerald-500/18 dark:via-teal-500/18 dark:to-cyan-500/18 dark:hover:from-emerald-500/28 dark:hover:via-teal-500/28 dark:hover:to-cyan-500/28 border border-teal-400/60 dark:border-cyan-400/50 shadow-[0_4px_14px_rgba(20,184,166,0.14)] dark:shadow-[0_4px_18px_rgba(34,211,238,0.16)] transition-all cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-600 flex items-center justify-center text-white shadow-sm shrink-0">
                          <LayoutGrid className="w-4.5 h-4.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white leading-tight truncate">
                            Mở Tiện Ích &amp; Trạm Riêng
                          </div>
                          <div className="text-[11px] text-teal-800 dark:text-cyan-200/85 leading-tight truncate mt-0.5">
                            Trạm QR • Thanh toán • Bộ cài • Catalog
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-teal-700 dark:text-cyan-300 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                    </motion.button>
                  </form>

                  {/* Bottom 3D Flip Trigger ("Don't have an account? Sign Up") */}
                  <div className="pt-1 text-center text-xs text-slate-600 dark:text-slate-400">
                    {onRegisterCustomer ? 'Khách hàng mới đặt món?' : 'Cần mở trạm & tải app?'}{' '}
                    <button
                      type="button"
                      onClick={() =>
                        triggerFlip(true, onRegisterCustomer ? 'register' : 'tools')
                      }
                      className="inline-flex items-center gap-1 text-sky-600 hover:text-sky-800 dark:text-[#22d3ee] dark:hover:text-cyan-200 font-semibold underline-offset-4 hover:underline cursor-pointer"
                    >
                      <span>{onRegisterCustomer ? 'Đăng Ký Ngay' : 'Mở Tiện Ích'}</span>
                    </button>
                  </div>
                </div>
              </GlassyChamferShell>
            </div>

            {/* ==================== BACK FACE: CREATE ACCOUNT / SYSTEM TOOLS ==================== */}
            <div
              className={`col-start-1 row-start-1 glassy-backface-hidden ${
                isFlipped ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
              style={{ transform: 'rotateY(180deg) translateZ(2px)' }}
            >
              <GlassyChamferShell contentOpacity={isFlippingMid ? 0.15 : 1}>
                <div className="space-y-4">
                  {/* Centered Header + Clean Mode Switcher */}
                  <div className="flex flex-col items-center text-center gap-3 pt-2 px-4 sm:px-6">
                    {onRegisterCustomer && (
                      <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-[#040b14]/85 border border-slate-200 dark:border-white/12 rounded-lg p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setBackTab('register')}
                          className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            backTab === 'register'
                              ? 'bg-sky-600 dark:bg-cyan-500 text-white dark:text-slate-950'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          Đăng Ký
                        </button>
                        <button
                          type="button"
                          onClick={() => setBackTab('tools')}
                          className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            backTab === 'tools'
                              ? 'bg-sky-600 dark:bg-cyan-500 text-white dark:text-slate-950'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          Tiện Ích
                        </button>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <h2 className="text-[24px] sm:text-[26px] font-bold tracking-tight leading-tight text-balance">
                        {backTab === 'register' && onRegisterCustomer ? (
                          <>
                            <span className="text-slate-900 dark:text-white">Tạo </span>
                            <span className="text-sky-600 dark:text-[#22d3ee] dark:drop-shadow-[0_0_18px_rgba(34,211,238,0.5)]">
                              Tài Khoản
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-slate-900 dark:text-white">Tiện Ích </span>
                            <span className="text-sky-600 dark:text-[#22d3ee] dark:drop-shadow-[0_0_18px_rgba(34,211,238,0.5)]">
                              Hệ Thống
                            </span>
                          </>
                        )}
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 max-w-[32ch] mx-auto leading-relaxed">
                        {backTab === 'register' && onRegisterCustomer
                          ? 'Đăng ký tài khoản khách hàng đặt đồ uống & giao hàng'
                          : 'Truy cập Trạm QR, Thanh Toán, Bộ Cài & Catalog'}
                      </p>
                    </div>
                  </div>

                  {backTab === 'register' && onRegisterCustomer ? (
                    <form onSubmit={handleRegisterSubmit} className="space-y-3">
                      {regError && (
                        <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/65 border border-rose-300 dark:border-rose-500/45 text-rose-700 dark:text-rose-200 text-xs text-center">
                          {regError}
                        </div>
                      )}

                      {/* Full Name */}
                      <div className="space-y-1">
                        <label className="block text-[11.5px] font-medium text-slate-700 dark:text-slate-300/90 pl-0.5">
                          Họ và tên
                        </label>
                        <div className="relative flex items-center bg-slate-50 dark:bg-[#040b14]/78 border border-slate-300 dark:border-white/12 focus-within:border-sky-500 dark:focus-within:border-[#22d3ee]/85 rounded-xl transition-all">
                          <UserPlus className="w-4 h-4 text-slate-500 dark:text-slate-400 ml-3 shrink-0" />
                          <input
                            type="text"
                            value={regFullName}
                            onChange={(e) => setRegFullName(e.target.value)}
                            placeholder="Nguyễn Văn A"
                            className="w-full bg-transparent px-2.5 py-2 text-xs sm:text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                            required
                          />
                        </div>
                      </div>

                      {/* Phone & Address */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="block text-[11.5px] font-medium text-slate-700 dark:text-slate-300/90 pl-0.5">
                            Số điện thoại
                          </label>
                          <div className="relative flex items-center bg-slate-50 dark:bg-[#040b14]/78 border border-slate-300 dark:border-white/12 focus-within:border-sky-500 dark:focus-within:border-[#22d3ee]/85 rounded-xl transition-all">
                            <Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 ml-3 shrink-0" />
                            <input
                              type="tel"
                              value={regPhone}
                              onChange={(e) => setRegPhone(e.target.value)}
                              placeholder="09xx xxx xxx"
                              className="w-full bg-transparent px-2.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                              required
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11.5px] font-medium text-slate-700 dark:text-slate-300/90 pl-0.5">
                            Địa chỉ giao hàng
                          </label>
                          <div className="relative flex items-center bg-slate-50 dark:bg-[#040b14]/78 border border-slate-300 dark:border-white/12 focus-within:border-sky-500 dark:focus-within:border-[#22d3ee]/85 rounded-xl transition-all">
                            <MapPin className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 ml-3 shrink-0" />
                            <input
                              type="text"
                              value={regAddress}
                              onChange={(e) => setRegAddress(e.target.value)}
                              placeholder="Số nhà, đường..."
                              className="w-full bg-transparent px-2.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                              required
                            />
                          </div>
                        </div>
                      </div>

                      {/* 2-Column Password & Confirm Password */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="block text-[11.5px] font-medium text-slate-700 dark:text-slate-300/90 pl-0.5">
                            Mật khẩu
                          </label>
                          <div className="relative flex items-center bg-slate-50 dark:bg-[#040b14]/78 border border-slate-300 dark:border-white/12 focus-within:border-sky-500 dark:focus-within:border-[#22d3ee]/85 rounded-xl transition-all">
                            <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 ml-3 shrink-0" />
                            <input
                              type={showRegPassword ? 'text' : 'password'}
                              value={regPassword}
                              onChange={(e) => setRegPassword(e.target.value)}
                              placeholder="••••••••"
                              className="w-full bg-transparent px-2 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                              required
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11.5px] font-medium text-slate-700 dark:text-slate-300/90 pl-0.5">
                            Xác nhận MK
                          </label>
                          <div className="relative flex items-center bg-slate-50 dark:bg-[#040b14]/78 border border-slate-300 dark:border-white/12 focus-within:border-sky-500 dark:focus-within:border-[#22d3ee]/85 rounded-xl transition-all">
                            <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 ml-3 shrink-0" />
                            <input
                              type={showRegPassword ? 'text' : 'password'}
                              value={regConfirmPassword}
                              onChange={(e) => setRegConfirmPassword(e.target.value)}
                              placeholder="••••••••"
                              className="w-full bg-transparent px-2 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowRegPassword((p) => !p)}
                              className="p-1.5 mr-1 text-slate-500 hover:text-sky-700 dark:text-slate-400 dark:hover:text-cyan-300 cursor-pointer"
                              aria-label="Hiện mật khẩu đăng ký"
                            >
                              {showRegPassword ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Terms Checkbox */}
                      <label className="inline-flex items-center gap-2 text-[11.5px] text-slate-700 dark:text-slate-300 cursor-pointer pt-0.5">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={regAgreed}
                          onClick={() => setRegAgreed((prev) => !prev)}
                          className={`w-4 h-4 rounded flex items-center justify-center border transition-all cursor-pointer ${
                            regAgreed
                              ? 'bg-sky-500 dark:bg-cyan-400 border-sky-500 dark:border-cyan-300 text-white dark:text-slate-950'
                              : 'bg-white dark:bg-[#040b14]/80 border-slate-300 dark:border-white/25'
                          }`}
                        >
                          {regAgreed && <Check className="w-3 h-3 stroke-[3]" />}
                        </button>
                        <span>
                          Tôi đồng ý{' '}
                          <span className="text-sky-600 dark:text-[#22d3ee] font-medium">
                            Điều khoản &amp; Chính sách QUỲNH TEA
                          </span>
                        </span>
                      </label>

                      {/* Primary Luminous Create Account Button */}
                      <motion.button
                        type="submit"
                        disabled={regLoading}
                        whileHover={{ scale: 1.015 }}
                        whileTap={{ scale: 0.98 }}
                        className="group relative overflow-hidden w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#22d3ee] via-[#0ea5e9] to-[#0284c7] hover:from-[#38bdf8] hover:via-[#0ea5e9] hover:to-[#0369a1] border-t border-white/35 text-white text-xs sm:text-sm font-bold shadow-[0_8px_28px_rgba(14,165,233,0.35)] transition-all cursor-pointer disabled:opacity-60"
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-glassy-sheen"
                        />
                        {regLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin relative z-10" />
                        ) : null}
                        <span className="relative z-10">
                          {regLoading ? 'Đang tạo tài khoản...' : 'Tạo Tài Khoản'}
                        </span>
                        {!regLoading && (
                          <ArrowRight className="w-4 h-4 relative z-10 group-hover:translate-x-0.5 transition-transform" />
                        )}
                      </motion.button>

                      {/* Divider + Quick 2-Button Glass Row */}
                      <div className="relative flex items-center py-0.5">
                        <div className="flex-grow border-t border-slate-200 dark:border-white/12" />
                        <span className="shrink mx-3 text-[11px] text-slate-500 dark:text-slate-400">
                          Hoặc truy cập ngay
                        </span>
                        <div className="flex-grow border-t border-slate-200 dark:border-white/12" />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenCustomerMenu?.()}
                          className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-100 hover:bg-sky-50 dark:bg-[#071321]/82 dark:hover:bg-cyan-500/15 border border-slate-200 dark:border-white/14 hover:border-sky-300 dark:hover:border-cyan-300/50 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Coffee className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                          <span>Menu Chọn Món</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBackTab('tools')}
                          className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-100 hover:bg-sky-50 dark:bg-[#071321]/82 dark:hover:bg-cyan-500/15 border border-slate-200 dark:border-white/14 hover:border-sky-300 dark:hover:border-cyan-300/50 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <ChefHat className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-300 shrink-0" />
                          <span>Trạm &amp; Bộ Cài</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    /* Tools & Stations Grid */
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        {onOpenCustomerMenu && (
                          <button
                            type="button"
                            onClick={onOpenCustomerMenu}
                            className="p-3 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-[#05101c]/85 dark:hover:bg-amber-500/15 border border-amber-300 dark:border-amber-400/35 hover:border-amber-500 dark:hover:border-amber-400/70 text-left space-y-1 transition-all cursor-pointer"
                          >
                            <Coffee className="w-4 h-4 text-amber-600 dark:text-amber-300" />
                            <div className="text-xs font-bold text-slate-900 dark:text-white">Menu Chọn Món</div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400">Đặt đồ uống tại bàn</div>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setShowQRScanner(true)}
                          className="p-3 rounded-xl bg-slate-50 hover:bg-sky-50 dark:bg-[#05101c]/85 dark:hover:bg-cyan-500/15 border border-slate-200 dark:border-white/14 hover:border-sky-400 dark:hover:border-cyan-300/60 text-left space-y-1 transition-all cursor-pointer"
                        >
                          <ScanLine className="w-4 h-4 text-sky-600 dark:text-cyan-300" />
                          <div className="text-xs font-bold text-slate-900 dark:text-white">Quét QR Cá Nhân</div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400">Vào nhanh bằng thẻ QR</div>
                        </button>

                        {onOpenQrcodeGate && (
                          <button
                            type="button"
                            onClick={onOpenQrcodeGate}
                            className="p-3 rounded-xl bg-slate-50 hover:bg-emerald-50 dark:bg-[#05101c]/85 dark:hover:bg-emerald-500/15 border border-slate-200 dark:border-white/14 hover:border-emerald-400 dark:hover:border-emerald-400/60 text-left space-y-1 transition-all cursor-pointer"
                          >
                            <QrCode className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            <div className="text-xs font-bold text-slate-900 dark:text-white">Trạm QRCODE</div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400">Điểm danh &amp; khuôn mặt</div>
                          </button>
                        )}

                        {onOpenPaymentStation && (
                          <button
                            type="button"
                            onClick={onOpenPaymentStation}
                            className="p-3 rounded-xl bg-slate-50 hover:bg-amber-50 dark:bg-[#05101c]/85 dark:hover:bg-amber-500/15 border border-slate-200 dark:border-white/14 hover:border-amber-400 dark:hover:border-amber-400/60 text-left space-y-1 transition-all cursor-pointer"
                          >
                            <CreditCard className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                            <div className="text-xs font-bold text-slate-900 dark:text-white">Trạm Thanh Toán</div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400">Hóa đơn &amp; QR thu tiền</div>
                          </button>
                        )}

                        {showDownloadAction && (
                          <button
                            type="button"
                            onClick={() => setShowDownloadModal(true)}
                            className="p-3 rounded-xl bg-slate-50 hover:bg-sky-50 dark:bg-[#05101c]/85 dark:hover:bg-sky-500/15 border border-slate-200 dark:border-white/14 hover:border-sky-400 dark:hover:border-sky-400/60 text-left space-y-1 transition-all cursor-pointer"
                          >
                            <Download className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                            <div className="text-xs font-bold text-slate-900 dark:text-white">Tải Bộ Cài App</div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400">Windows, Android &amp; iOS</div>
                          </button>
                        )}

                        {onOpenCatalog ? (
                          <button
                            type="button"
                            onClick={onOpenCatalog}
                            className="p-3 rounded-xl bg-slate-50 hover:bg-amber-50 dark:bg-[#05101c]/85 dark:hover:bg-amber-500/15 border border-slate-200 dark:border-white/14 hover:border-amber-400 dark:hover:border-amber-400/60 text-left space-y-1 transition-all cursor-pointer"
                          >
                            <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                            <div className="text-xs font-bold text-slate-900 dark:text-white">Giới Thiệu Ứng Dụng</div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400">Xem chức năng từng tab</div>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowQRModal(true)}
                            className="p-3 rounded-xl bg-slate-50 hover:bg-sky-50 dark:bg-[#05101c]/85 dark:hover:bg-cyan-500/15 border border-slate-200 dark:border-white/14 hover:border-sky-400 dark:hover:border-cyan-400/60 text-left space-y-1 transition-all cursor-pointer"
                          >
                            <QrCode className="w-4 h-4 text-sky-600 dark:text-cyan-300" />
                            <div className="text-xs font-bold text-slate-900 dark:text-white">Mã QR Ứng Dụng</div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400">Quét chia sẻ link web</div>
                          </button>
                        )}
                      </div>

                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.015 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => triggerFlip(false)}
                        className="group relative overflow-hidden w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#22d3ee] via-[#0ea5e9] to-[#0284c7] hover:from-[#38bdf8] hover:via-[#0ea5e9] hover:to-[#0369a1] border-t border-white/35 text-white text-xs sm:text-sm font-bold shadow-[0_8px_28px_rgba(14,165,233,0.35)] transition-all cursor-pointer"
                      >
                        <RotateCw className="w-4 h-4" />
                        <span>Quay Lại Đăng Nhập</span>
                      </motion.button>
                    </div>
                  )}

                  {/* Bottom 3D Flip Prompt ("Already have an account? Sign In") */}
                  <div className="pt-0.5 text-center text-xs text-slate-600 dark:text-slate-400">
                    Đã có tài khoản?{' '}
                    <button
                      type="button"
                      onClick={() => triggerFlip(false)}
                      className="text-sky-600 hover:text-sky-800 dark:text-[#22d3ee] dark:hover:text-cyan-200 font-semibold underline-offset-4 hover:underline cursor-pointer"
                    >
                      Đăng Nhập
                    </button>
                  </div>
                </div>
              </GlassyChamferShell>
            </div>
          </motion.div>
        </motion.div>

        {/* Always-Visible App Feature Intro Banner directly below the Login Card */}
        {onOpenCatalog && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.985 }}
            onClick={onOpenCatalog}
            className="mt-3.5 w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/95 hover:bg-amber-50/90 dark:bg-[#0c1626]/90 dark:hover:bg-[#101f35] border border-amber-300/80 dark:border-amber-400/40 shadow-[0_8px_24px_rgba(245,158,11,0.12)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-all cursor-pointer text-left group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-sm shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white leading-tight truncate">
                  Giới Thiệu Chức Năng QUỲNH TEA
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300 leading-tight truncate mt-0.5">
                  Xem chi tiết Menu QR, Bếp KDS, Giao đơn &amp; Nhân sự
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200 text-[11px] font-bold shrink-0">
              <span>Xem</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </motion.button>
        )}
      </main>

      {/* Quiet Compact Footer */}
      <div className="relative z-10">
        <AdminContactFooter
          variant="centered"
          systemLabel="QUỲNH TEA · BISTRO, TEA & CAFE V2.1"
        />
      </div>

      <AppQRModal isOpen={showQRModal} onClose={() => setShowQRModal(false)} />

      <AppDownloadModal
        isOpen={showDownloadModal}
        onClose={() => setShowDownloadModal(false)}
        links={installerLinks}
      />

      <StaffQRScannerModal
        isOpen={showQRScanner}
        allStaff={allStaff}
        onClose={() => setShowQRScanner(false)}
        onSuccess={(params, staff) => {
          setShowQRScanner(false);
          if (onQrQuickAccess) {
            onQrQuickAccess(params, staff);
          } else {
            onLogin({
              username: staff.employeeId,
              fullName: staff.fullName,
              role: 'staff',
              employeeId: staff.employeeId,
              department: staff.department || DEFAULT_STORE_DEPARTMENT,
            });
          }
        }}
      />

      {onRegisterCustomer && onCustomerLogin && (
        <CustomerAuthModal
          isOpen={customerModalMode !== null}
          initialMode={customerModalMode || 'register'}
          onClose={() => setCustomerModalMode(null)}
          onRegisterCustomer={onRegisterCustomer}
          onCustomerLogin={onCustomerLogin}
        />
      )}
    </div>
  );
};
