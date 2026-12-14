import React, { useEffect, useState } from 'react';
import {
  ThemeMode,
  THEME_EVENT,
  applyThemeToHtml,
  getSavedThemeMode,
  isSystemDarkActive,
  toggleThemeWithRipple,
} from '../../lib/themeWeather';

interface ThemeSwitch3DButtonProps {
  className?: string;
}

export const ThemeSwitch3DButton: React.FC<ThemeSwitch3DButtonProps> = ({ className = '' }) => {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getSavedThemeMode());
  const [isDark, setIsDark] = useState<boolean>(() => isSystemDarkActive(getSavedThemeMode()));

  useEffect(() => {
    const active = isSystemDarkActive(themeMode);
    setIsDark(active);
    applyThemeToHtml(active);

    const handleThemeEvent = (e: Event) => {
      const mode = (e as CustomEvent<ThemeMode>).detail;
      if (mode) {
        setThemeMode(mode);
        const nextActive = isSystemDarkActive(mode);
        setIsDark(nextActive);
        applyThemeToHtml(nextActive);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'quynhtea_theme_mode_v1') {
        const nextMode = getSavedThemeMode();
        setThemeMode(nextMode);
        const nextActive = isSystemDarkActive(nextMode);
        setIsDark(nextActive);
        applyThemeToHtml(nextActive);
      }
    };

    window.addEventListener(THEME_EVENT, handleThemeEvent);
    window.addEventListener('storage', handleStorage);

    const checkTimer = window.setInterval(() => {
      if (themeMode === 'auto') {
        const nextActive = isSystemDarkActive('auto');
        if (nextActive !== isDark) {
          setIsDark(nextActive);
          applyThemeToHtml(nextActive);
        }
      }
    }, 30_000);

    return () => {
      window.removeEventListener(THEME_EVENT, handleThemeEvent);
      window.removeEventListener('storage', handleStorage);
      window.clearInterval(checkTimer);
    };
  }, [themeMode, isDark]);

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const nextMode: ThemeMode = isDark ? 'light' : 'dark';
    setThemeMode(nextMode);
    setIsDark(!isDark);
    toggleThemeWithRipple({
      nextMode,
      originEl: e.currentTarget,
      clientX: e.clientX,
      clientY: e.clientY,
    });
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      className={`relative inline-flex items-center h-8 w-[68px] sm:h-9 sm:w-[76px] p-1 rounded-full overflow-hidden shrink-0 cursor-pointer transition-all duration-700 ease-out border focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
        isDark
          ? 'bg-gradient-to-b from-[#0a1222] via-[#13203b] to-[#192949] border-slate-600/75 shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),0_0_16px_rgba(56,189,248,0.22)]'
          : 'bg-gradient-to-b from-[#89c9f4] via-[#bae3fc] to-[#e0f2fe] border-sky-300/90 shadow-[inset_0_2px_6px_rgba(255,255,255,0.65),0_2px_12px_rgba(56,189,248,0.3)]'
      } ${className}`}
      title={
        isDark
          ? 'Đang ở chế độ Tối (bầu trời sao) — Bấm để chuyển sang Sáng'
          : 'Đang ở chế độ Sáng (mây & mưa nhẹ) — Bấm để chuyển sang Tối'
      }
      aria-label={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
    >
      {/* NIGHT SCENE INSIDE PILL (Stars + Shooting Star on Left) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
          isDark ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <span
          className="absolute top-1.5 left-2.5 w-1 h-1 rounded-full bg-white animate-pulse"
          style={{ animationDuration: '2.2s' }}
        />
        <span
          className="absolute top-4 left-4 w-0.5 h-0.5 rounded-full bg-cyan-200 animate-pulse"
          style={{ animationDuration: '3.1s' }}
        />
        <span
          className="absolute bottom-2 left-2.5 w-0.5 h-0.5 rounded-full bg-white/90 animate-pulse"
          style={{ animationDuration: '2.7s' }}
        />
        <span
          className="absolute top-2.5 left-7 w-1 h-1 rounded-full bg-sky-200 animate-pulse"
          style={{ animationDuration: '2.9s' }}
        />
        <span
          className="absolute bottom-1.5 left-8 w-0.5 h-0.5 rounded-full bg-white/80 animate-pulse"
          style={{ animationDuration: '3.4s' }}
        />
        {/* Shooting star inside pill */}
        <span
          style={{ animation: 'pillShootingStar 4.2s linear infinite' }}
          className="absolute top-1.5 left-1 w-5 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-cyan-200 to-white after:content-[''] after:absolute after:right-0 after:top-1/2 after:-translate-y-1/2 after:w-[2.5px] after:h-[2.5px] after:rounded-full after:bg-white after:shadow-[0_0_5px_1.5px_rgba(165,243,252,0.95)]"
        />
      </div>

      {/* DAY SCENE INSIDE PILL (Fluffy Clouds + Rain on Right) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
          isDark ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {/* Falling tiny raindrops */}
        <span
          style={{ animation: 'pillRainDrop 1.15s linear infinite', animationDelay: '0s' }}
          className="absolute top-2 right-5 w-[1.5px] h-2.5 rounded-full bg-sky-600/65"
        />
        <span
          style={{ animation: 'pillRainDrop 1.3s linear infinite', animationDelay: '0.4s' }}
          className="absolute top-2 right-3 w-[1.5px] h-2 rounded-full bg-sky-700/60"
        />
        <span
          style={{ animation: 'pillRainDrop 1.2s linear infinite', animationDelay: '0.75s' }}
          className="absolute top-1.5 right-7 w-[1.5px] h-2 rounded-full bg-sky-600/60"
        />

        {/* Fluffy layered miniature clouds */}
        <div
          style={{ animation: 'pillCloudFloat 4.5s ease-in-out infinite' }}
          className="absolute right-1.5 bottom-1 flex items-end"
        >
          <span className="w-3.5 h-2.5 rounded-full bg-white/95 shadow-sm" />
          <span className="-ml-1.5 w-4 h-3.5 rounded-full bg-white shadow-sm" />
          <span className="-ml-1.5 w-3 h-2.5 rounded-full bg-white/90" />
        </div>
        <div
          style={{ animation: 'pillCloudFloat 5.5s ease-in-out infinite', animationDelay: '-1.8s' }}
          className="absolute right-5 top-1.5 flex items-end opacity-90"
        >
          <span className="w-2.5 h-2 rounded-full bg-white/90" />
          <span className="-ml-1 w-3 h-2.5 rounded-full bg-white" />
        </div>
      </div>

      {/* SLIDING CELESTIAL KNOB (Sun on Left <-> Cratered Moon on Right) */}
      <span
        className={`relative z-10 flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full transition-transform duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          isDark ? 'translate-x-9 sm:translate-x-10' : 'translate-x-0'
        }`}
        style={{
          background: isDark
            ? 'radial-gradient(circle at 32% 32%, #ffffff 0%, #e2e8f0 55%, #94a3b8 100%)'
            : 'radial-gradient(circle at 35% 32%, #fef9c3 0%, #fde047 52%, #f59e0b 100%)',
          boxShadow: isDark
            ? '0 0 12px rgba(226, 232, 240, 0.85), inset -2px -2px 4px rgba(100, 116, 139, 0.4)'
            : '0 0 14px rgba(251, 191, 36, 0.9), inset -2px -2px 4px rgba(217, 119, 6, 0.3)',
        }}
      >
        {/* Subtle Moon Craters when Dark Mode */}
        <span
          className={`absolute inset-0 transition-opacity duration-500 ${
            isDark ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <span className="absolute top-1.5 left-2 w-1.5 h-1.5 rounded-full bg-slate-400/45" />
          <span className="absolute bottom-1.5 right-1.5 w-2 h-2 rounded-full bg-slate-400/35" />
          <span className="absolute top-3.5 left-1.5 w-1 h-1 rounded-full bg-slate-400/40" />
        </span>
      </span>
    </button>
  );
};
