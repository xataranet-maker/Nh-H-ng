import React, { useState, useEffect } from 'react';
import { UserAccount } from '../../types';
import {
  LayoutGrid,
  PanelLeftClose,
  X,
  Cloud,
  CloudOff,
  RefreshCw,
  LogOut,
  Clock,
  Shield,
  Lock,
  QrCode,
  CloudRain,
} from 'lucide-react';
import { ThemeSwitch3DButton } from './ThemeSwitch3DButton';
import { HeaderSkyBackdrop } from './HeaderSkyBackdrop';
import { useRealtimeWeather } from '../../lib/themeWeather';

export type SyncStatusKind = 'idle' | 'turso' | 'local' | 'firestore' | 'error';

interface TopBarProps {
  currentUser: UserAccount | null;
  activeTabLabel: string;
  activeItemLabel: string;
  toggleSidebar: () => void;
  isSidebarOpen?: boolean;
  isSyncing: boolean;
  onSync: () => void;
  lastSyncTime: string | null;
  syncStatus?: SyncStatusKind;
  syncDetail?: string | null;
  onOpenQR?: () => void;
  hideOnMobile?: boolean;
  onLogout?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentUser,
  toggleSidebar,
  isSidebarOpen = false,
  isSyncing,
  onSync,
  lastSyncTime,
  syncStatus = 'idle',
  syncDetail = null,
  onOpenQR,
  hideOnMobile = false,
  onLogout,
}) => {
  const [time, setTime] = useState<string>('');
  const [currentShift, setCurrentShift] = useState<'Ca Sáng' | 'Ca Chiều-Tối'>('Ca Sáng');
  const weather = useRealtimeWeather();

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString('vi-VN', { hour12: false }));
      const hour = now.getHours();
      setCurrentShift(hour >= 7 && hour < 15 ? 'Ca Sáng' : 'Ca Chiều-Tối');
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  const isError = syncStatus === 'error';
  const isFallback = syncStatus === 'local' || syncStatus === 'firestore';
  const defaultTitle =
    syncDetail ||
    'Đồng bộ dữ liệu Nhà hàng - Trà - Cafe & HC-NS với Cloud Database';

  return (
    <header
      className={`${
        hideOnMobile ? 'hidden md:flex' : 'flex'
      } relative h-14 border-b border-sky-200/90 dark:border-slate-800/85 px-3 sm:px-4 items-center justify-between text-xs font-medium z-30 select-none shrink-0 overflow-hidden bg-[#e8f4fe] dark:bg-[#07111e]`}
    >
      {/* Dynamic Sky Backdrop: Moving Clouds + Rain (Light) / Stars + Shooting Stars (Dark) */}
      <HeaderSkyBackdrop />

      {/* Zone 1: Prominent Utilities/Menu Trigger & Theme Switch */}
      <div className="relative z-10 flex items-center gap-2 sm:gap-3 min-w-0 pr-2">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-expanded={isSidebarOpen}
          className={`inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl font-bold text-xs whitespace-nowrap transition-all duration-200 cursor-pointer shrink-0 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            isSidebarOpen
              ? 'bg-white/95 hover:bg-sky-50 text-sky-800 border border-sky-400 shadow-sm dark:bg-cyan-500/20 dark:hover:bg-cyan-500/30 dark:text-cyan-200 dark:border-cyan-400/60'
              : 'bg-gradient-to-r from-sky-600 via-cyan-600 to-teal-600 hover:from-sky-500 hover:via-cyan-500 hover:to-teal-500 text-white border border-white/40 dark:border-cyan-300/45 shadow-[0_2px_10px_rgba(2,132,199,0.38)] dark:shadow-[0_2px_14px_rgba(34,211,238,0.32)]'
          }`}
          title={
            isSidebarOpen
              ? 'Thu gọn bảng tiện ích & menu (phím M)'
              : 'Mở bảng tiện ích & menu điều hướng (phím M)'
          }
          aria-label={
            isSidebarOpen ? 'Đóng bảng tiện ích' : 'Mở bảng tiện ích'
          }
        >
          {isSidebarOpen ? (
            <>
              <X className="w-4 h-4 shrink-0 md:hidden" />
              <PanelLeftClose className="w-4 h-4 shrink-0 hidden md:block" />
              <span className="sm:hidden">Đóng</span>
              <span className="hidden sm:inline">Đóng tiện ích</span>
            </>
          ) : (
            <>
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">Tiện ích</span>
              <span className="hidden sm:inline">Mở tiện ích</span>
            </>
          )}
        </button>

        <ThemeSwitch3DButton />

        <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/75 dark:bg-slate-900/70 border border-sky-200/90 dark:border-slate-700/80 text-slate-800 dark:text-slate-200 backdrop-blur-sm shadow-xs">
          {weather.isRainy ? (
            <CloudRain className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 shrink-0" />
          ) : (
            <Cloud className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
          )}
          <span className="font-bold text-amber-600 dark:text-amber-300 tabular-nums">
            {weather.temp}°C
          </span>
          <span className="text-[11px] text-slate-600 dark:text-slate-300 hidden xl:inline truncate max-w-[110px]">
            · {weather.condition}
          </span>
        </div>
      </div>

      {/* Zone 2: Shift, Clock, Sync status */}
      <div className="relative z-10 hidden lg:flex items-center gap-3 text-slate-700 dark:text-slate-300">
        <div className="flex items-center gap-1.5 bg-white/75 dark:bg-slate-950/65 px-2.5 py-1 rounded-md border border-sky-200/90 dark:border-slate-800 backdrop-blur-sm">
          <span
            className={`w-2 h-2 rounded-full ${
              currentShift === 'Ca Sáng' ? 'bg-amber-500 dark:bg-amber-400' : 'bg-indigo-500 dark:bg-indigo-400'
            }`}
          />
          <span className="font-semibold text-slate-900 dark:text-slate-200">{currentShift}</span>
          <span className="text-slate-500 dark:text-slate-400 text-[11px] font-mono">
            ({currentShift === 'Ca Sáng' ? '07:00 - 15:00' : '15:00 - 23:00'})
          </span>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-slate-800 dark:text-slate-200 tabular-nums bg-white/75 dark:bg-slate-950/65 px-2.5 py-1 rounded-md border border-sky-200/90 dark:border-slate-800 backdrop-blur-sm">
          <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span>{time || '--:--:--'}</span>
        </div>

        <button
          onClick={onSync}
          disabled={isSyncing}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-colors cursor-pointer backdrop-blur-sm ${
            isError
              ? 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-700 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 dark:border-rose-500/50 dark:text-rose-300'
              : isFallback
              ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-800 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 dark:border-amber-500/40 dark:text-amber-200'
              : 'bg-white/80 hover:bg-white border-sky-200 text-slate-800 hover:text-cyan-700 dark:bg-slate-800/80 dark:hover:bg-slate-700 dark:border-slate-700/60 dark:text-slate-200 dark:hover:text-cyan-300'
          }`}
          title={defaultTitle}
        >
          {isSyncing ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-600 dark:text-cyan-400" />
          ) : isError ? (
            <CloudOff className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
          ) : (
            <Cloud
              className={`w-3.5 h-3.5 ${
                isFallback ? 'text-amber-600 dark:text-amber-400' : 'text-cyan-600 dark:text-cyan-400'
              }`}
            />
          )}
          <span>{isSyncing ? 'Đang lưu...' : isError ? 'Lỗi Cloud' : 'Lưu Cloud'}</span>
          {lastSyncTime && (
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
              ({lastSyncTime})
            </span>
          )}
        </button>
      </div>

      {/* Zone 3: User Info & Actions */}
      <div className="relative z-10 flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {onOpenQR && (
          <button
            type="button"
            onClick={onOpenQR}
            className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg bg-white/80 hover:bg-white border border-sky-300 text-sky-800 hover:text-sky-950 dark:bg-cyan-500/15 dark:hover:bg-cyan-500/25 dark:border-cyan-500/40 dark:text-cyan-300 dark:hover:text-cyan-200 transition-colors cursor-pointer backdrop-blur-sm"
            title="Hiển thị & tải Mã QR truy cập ứng dụng"
          >
            <QrCode className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <span className="hidden sm:inline font-semibold">Mã QR App</span>
          </button>
        )}

        <div className="flex items-center gap-2 pl-2 sm:pl-2.5 border-l border-sky-200 dark:border-slate-800">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-600 to-blue-600 flex items-center justify-center text-white font-bold text-xs shadow-inner">
            {currentUser?.fullName ? currentUser.fullName.charAt(0).toUpperCase() : 'U'}
          </div>
          <div className="hidden md:flex flex-col text-left leading-tight">
            <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs truncate max-w-[140px]">
              {currentUser?.fullName || 'Người dùng'}
            </span>
            <span className="text-[10px] text-slate-600 dark:text-slate-400 flex items-center gap-1 font-mono uppercase">
              <Shield className="w-2.5 h-2.5 text-cyan-600 dark:text-cyan-400" />
              {currentUser?.role || 'User'}
            </span>
          </div>
        </div>

        {currentUser?.role === 'qrcode' ? (
          <div
            className="px-2.5 py-1.5 rounded-lg bg-sky-100 border border-sky-300 text-sky-800 dark:bg-cyan-950/50 dark:border-cyan-500/30 dark:text-cyan-300 text-[11px] font-semibold flex items-center gap-1.5 ml-1"
            title="Trạm QRCODE đang được bảo vệ — Sử dụng nút QR Đăng Nhập / Thoát để Quản trị viên quét mở khóa"
          >
            <Lock className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
            <span className="hidden sm:inline">Đã khóa trạm QR</span>
          </div>
        ) : (
          <button
            onClick={() => (onLogout ? onLogout() : window.location.reload())}
            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 border border-rose-200 dark:bg-red-950/40 dark:hover:bg-red-900/50 dark:text-red-400 dark:hover:text-red-300 dark:border-red-900/30 transition-colors cursor-pointer ml-1"
            title="Đăng xuất"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </header>
  );
};
