import React, { useEffect, useState } from 'react';
import {
  ThemeMode,
  getSavedThemeMode,
  isSystemDarkActive,
} from '../../lib/themeWeather';

export const AtmosphericEffects: React.FC = () => {
  const [isDark, setIsDark] = useState<boolean>(() => isSystemDarkActive(getSavedThemeMode()));

  useEffect(() => {
    const updateThemeState = () => {
      const mode = getSavedThemeMode();
      setIsDark(isSystemDarkActive(mode));
    };
    updateThemeState();

    const handleThemeEvent = (e: Event) => {
      const mode = (e as CustomEvent<ThemeMode>).detail;
      if (mode) {
        setIsDark(isSystemDarkActive(mode));
      }
    };

    window.addEventListener('quynhtea_theme_changed', handleThemeEvent);
    const interval = setInterval(updateThemeState, 10000);
    return () => {
      window.removeEventListener('quynhtea_theme_changed', handleThemeEvent);
      clearInterval(interval);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none">
      {isDark ? (
        /* Dark Mode: Starry Night & Shooting Stars */
        <div className="absolute inset-0 bg-[#020810]/40 transition-colors duration-1000">
          {/* Twinkling Stars */}
          <div className="absolute top-[8%] left-[15%] w-1.5 h-1.5 rounded-full bg-white animate-pulse shadow-[0_0_8px_#ffffff]" style={{ animationDuration: '3s' }} />
          <div className="absolute top-[18%] left-[75%] w-2 h-2 rounded-full bg-cyan-200 animate-pulse shadow-[0_0_10px_#22d3ee]" style={{ animationDuration: '4.5s' }} />
          <div className="absolute top-[32%] left-[42%] w-1 h-1 rounded-full bg-white animate-pulse" style={{ animationDuration: '2.5s' }} />
          <div className="absolute top-[65%] left-[85%] w-1.5 h-1.5 rounded-full bg-amber-200 animate-pulse" style={{ animationDuration: '5s' }} />
          <div className="absolute top-[75%] left-[22%] w-2 h-2 rounded-full bg-white animate-pulse" style={{ animationDuration: '3.8s' }} />
          <div className="absolute top-[25%] left-[90%] w-1.5 h-1.5 rounded-full bg-cyan-300 animate-pulse" style={{ animationDuration: '4s' }} />

          {/* Shooting Stars (Sao băng di chuyển) */}
          <div
            className="absolute top-12 left-[-10%] w-36 h-[2px] bg-gradient-to-r from-transparent via-cyan-300 to-white rotate-[-35deg] animate-[shootingStar_6s_ease-in-out_infinite]"
            style={{ animationDelay: '1.2s' }}
          />
          <div
            className="absolute top-36 left-[-15%] w-48 h-[2px] bg-gradient-to-r from-transparent via-amber-200 to-white rotate-[-30deg] animate-[shootingStar_8s_ease-in-out_infinite]"
            style={{ animationDelay: '4.5s' }}
          />
        </div>
      ) : (
        /* Light Mode: Drifting Clouds, Sun Rays & Gentle Rain Shimmer */
        <div className="absolute inset-0 bg-gradient-to-b from-sky-100/30 via-amber-50/20 to-transparent transition-colors duration-1000">
          {/* Drifting Clouds */}
          <div
            className="absolute top-10 left-[-15%] w-64 h-16 rounded-full bg-white/40 blur-xl animate-[cloudDrift_24s_linear_infinite]"
          />
          <div
            className="absolute top-28 left-[-20%] w-80 h-20 rounded-full bg-white/35 blur-2xl animate-[cloudDrift_32s_linear_infinite]"
            style={{ animationDelay: '8s' }}
          />
          {/* Gentle Sunlight / Rain shimmer lines */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-200/20 via-transparent to-transparent pointer-events-none" />
        </div>
      )}
    </div>
  );
};
