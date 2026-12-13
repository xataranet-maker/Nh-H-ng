import React, { useState } from 'react';
import {
  User,
  Phone,
  MapPin,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  LogIn,
  X,
  Loader2,
  CheckCircle2,
  Navigation,
} from 'lucide-react';
import { UserAccount } from '../../types';
import { resolveApiUrl } from '../../lib/apiBase';

interface CustomerAuthModalProps {
  isOpen: boolean;
  initialMode?: 'register' | 'login';
  onClose: () => void;
  onRegisterCustomer: (payload: {
    fullName: string;
    phone: string;
    address: string;
    password: string;
    lat?: number;
    lng?: number;
  }) => Promise<{ ok: boolean; error?: string; user?: UserAccount }>;
  onCustomerLogin: (
    phone: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; user?: UserAccount }>;
}

export const CustomerAuthModal: React.FC<CustomerAuthModalProps> = ({
  isOpen,
  initialMode = 'register',
  onClose,
  onRegisterCustomer,
  onCustomerLogin,
}) => {
  const [mode, setMode] = useState<'register' | 'login'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [lat, setLat] = useState<number | undefined>(undefined);
  const [lng, setLng] = useState<number | undefined>(undefined);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError(null);
    }
  }, [isOpen, initialMode]);

  const handleCaptureRegisterGps = () => {
    setError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Trình duyệt hiện tại chưa hỗ trợ định vị GPS.');
      return;
    }
    setIsLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        setLat(nextLat);
        setLng(nextLng);
        try {
          const res = await fetch(resolveApiUrl('/api/delivery-route'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'REVERSE_GEOCODE', lat: nextLat, lng: nextLng }),
          });
          if (res.ok) {
            const json = (await res.json()) as { success?: boolean; point?: { displayName?: string } };
            if (json.success && json.point?.displayName && !address.trim()) {
              setAddress(json.point.displayName);
            }
          }
        } catch {
          // ignore
        } finally {
          setIsLocatingGps(false);
        }
      },
      () => {
        setIsLocatingGps(false);
        setError('Không lấy được GPS. Bạn vẫn có thể nhập địa chỉ giao hàng bằng tay.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Vui lòng nhập họ tên khách hàng hợp lệ.');
        return;
      }
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 9 || digits.length > 12) {
        setError('Số điện thoại phải gồm 9–12 chữ số.');
        return;
      }
      if (address.trim().length < 6) {
        setError('Vui lòng nhập đầy đủ địa chỉ giao hàng (số nhà, tên đường, quận/huyện...).');
        return;
      }
      if (password.length < 4) {
        setError('Mật khẩu phải có ít nhất 4 ký tự.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Xác nhận mật khẩu chưa khớp.');
        return;
      }

      setIsSubmitting(true);
      try {
        const res = await onRegisterCustomer({
          fullName: fullName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          password,
          lat,
          lng,
        });
        if (!res.ok) {
          setError(res.error || 'Không thể đăng ký tài khoản khách hàng.');
          return;
        }
        onClose();
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!phone.trim() || !password) {
      setError('Vui lòng nhập số điện thoại và mật khẩu.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await onCustomerLogin(phone.trim(), password);
      if (!res.ok) {
        setError(res.error || 'Số điện thoại hoặc mật khẩu chưa chính xác.');
        return;
      }
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#0b1324] border border-amber-500/40 shadow-2xl overflow-hidden text-xs max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-700 dark:text-amber-300">
              {mode === 'register' ? (
                <UserPlus className="w-4 h-4" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {mode === 'register' ? 'Đăng Ký Tài Khoản Khách Hàng' : 'Đăng Nhập Khách Hàng'}
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Lưu địa chỉ giao hàng &amp; đặt order nhanh chóng
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 pt-4 shrink-0">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 rounded-lg font-bold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Đăng Ký Mới
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-lg font-bold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Đã Có Tài Khoản
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto custom-scrollbar">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-500/45 text-rose-800 dark:text-rose-200 text-xs font-medium">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Họ và tên khách hàng *
              </label>
              <div className="relative flex items-center bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-amber-400 rounded-xl">
                <User className="w-4 h-4 text-slate-500 ml-3 shrink-0" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="VD: Nguyễn Minh Tâm"
                  className="w-full bg-transparent px-3 py-2.5 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Số điện thoại (tên đăng nhập) *
            </label>
            <div className="relative flex items-center bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-amber-400 rounded-xl">
              <Phone className="w-4 h-4 text-slate-500 ml-3 shrink-0" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="VD: 0912345678"
                className="w-full bg-transparent px-3 py-2.5 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                required
              />
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Địa chỉ giao hàng *
                </label>
                <button
                  type="button"
                  onClick={handleCaptureRegisterGps}
                  disabled={isLocatingGps}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:text-emerald-200 cursor-pointer disabled:opacity-50"
                >
                  {isLocatingGps ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Navigation className="w-3 h-3" />
                  )}
                  <span>
                    {typeof lat === 'number' && typeof lng === 'number'
                      ? 'Đã ghim GPS ✓'
                      : 'Lấy vị trí GPS'}
                  </span>
                </button>
              </div>
              <div className="relative flex items-start bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-amber-400 rounded-xl">
                <MapPin className="w-4 h-4 text-amber-400 ml-3 mt-2.5 shrink-0" />
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành phố"
                  className="w-full bg-transparent px-3 py-2 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none resize-none"
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Mật khẩu *
            </label>
            <div className="relative flex items-center bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-amber-400 rounded-xl">
              <Lock className="w-4 h-4 text-slate-500 ml-3 shrink-0" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Tạo mật khẩu (từ 4 ký tự)' : 'Nhập mật khẩu'}
                className="w-full bg-transparent px-3 py-2.5 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="p-2 mr-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Xác nhận mật khẩu *
              </label>
              <div className="relative flex items-center bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-amber-400 rounded-xl">
                <Lock className="w-4 h-4 text-slate-500 ml-3 shrink-0" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  className="w-full bg-transparent px-3 py-2.5 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                  required
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang xử lý...</span>
              </>
            ) : mode === 'register' ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Đăng Ký &amp; Bắt Đầu Đặt Món</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Đăng Nhập Khách Hàng</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
