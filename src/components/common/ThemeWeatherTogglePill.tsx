import React, { useEffect, useState } from 'react';
import { Sun, Moon, Sparkles, Cloud, Thermometer, CloudRain } from 'lucide-react';
import {
  ThemeMode,
  getSavedThemeMode,
  saveThemeMode,
  isSystemDarkActive,
  applyThemeToHtml,
  useRealtimeWeather,
} from '../../lib/themeWeather';

interface ThemeWeatherTogglePillProps {
  className?: string;
  showWeather?: boolean;
}

export const ThemeWeatherTogglePill: React.FC<ThemeWeatherTogglePillProps> = ({
  className = '',
  showWeather = true,
}) => {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getSavedThemeMode());
  const [isDark, setIsDark] = useState<boolean>(() => isSystemDarkActive(themeMode));
  const weather = useRealtimeWeather();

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

    window.addEventListener('quynhtea_theme_changed', handleThemeEvent);
    const checkAutoTimer = setInterval(() => {
      if (themeMode === 'auto') {
        const nextActive = isSystemDarkActive('auto');
        if (nextActive !== isDark) {
          setIsDark(nextActive);
          applyThemeToHtml(nextActive);
        }
      }
    }, 30000);

    return () => {
      window.removeEventListener('quynhtea_theme_changed', handleThemeEvent);
      clearInterval(checkAutoTimer);
    };
  }, [themeMode, isDark]);

  const toggleTheme = () => {
    // Cycle: auto -> light -> dark -> auto (or simple toggle between light & dark)
    let nextMode: ThemeMode = 'light';
    if (themeMode === 'auto') {
      nextMode = isDark ? 'light' : 'dark';
    } else if (themeMode === 'light') {
      nextMode = 'dark';
    } else {
      nextMode = 'auto';
    }
    setThemeMode(nextMode);
    saveThemeMode(nextMode);
    const nextActive = isSystemDarkActive(nextMode);
    setIsDark(nextActive);
    applyThemeToHtml(nextActive);
  };

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      {/* Real-time Weather Badge */}
      {showWeather && (
        <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-950/40 dark:bg-slate-900/70 border border-slate-800/80 text-slate-200 text-[11px] font-medium shadow-sm backdrop-blur-md">
          {weather.isRainy ? (
            <CloudRain className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          ) : (
            <Cloud className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          )}
          <span className="font-bold text-amber-300 tabular-nums">{weather.temp}°C</span>
          <span className="text-slate-300 truncate max-w-[120px] hidden md:inline">· {weather.condition}</span>
        </div>
      )}

      {/* Sliding Theme Toggle Pill (Matching Video Style) */}
      <button
        type="button"
        onClick={toggleTheme}
        className="relative flex items-center h-8 w-16 p-1 rounded-full bg-slate-900/90 dark:bg-slate-950 border border-amber-400/35 shadow-[inset_0_2px_4px_rgba(0,0,0,0.6)] cursor-pointer transition-colors duration-500 group"
        title={`Chế độ giao diện: ${themeMode.toUpperCase()} (${isDark ? 'Tối' : 'Sáng'}) - Bấm để chuyển`}
        aria-label="Chuyển đổi giao diện sáng tối"
      >
        <div
          className={`absolute flex items-center justify-center h-6 w-6 rounded-full bg-gradient-to-tr from-amber-400 to-yellow-300 dark:from-indigo-600 dark:to-cyan-500 shadow-md transform transition-all duration-700 ease-in-out ${
            isDark ? 'translate-x-8 rotate-180' : 'translate-x-0 rotate-0'
          }`}
        >
          {isDark ? (
            <Moon className="w-3.5 h-3.5 text-slate-100" />
          ) : (
            <Sun className="w-3.5 h-3.5 text-slate-950" />
          )}
        </div>
        <div className="flex w-full justify-between px-1.5 text-[10px] font-bold z-10 pointer-events-none">
          <span className={!isDark ? 'text-slate-950 font-black' : 'text-slate-400'}>☀️</span>
          <span className={isDark ? 'text-cyan-200 font-black' : 'text-slate-500'}>🌙</span>
        </div>
      </button>
    </div>
  );
};
