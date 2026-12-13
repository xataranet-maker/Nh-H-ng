import React from 'react';
import { Cloud, CloudRain } from 'lucide-react';
import { useRealtimeWeather } from '../../lib/themeWeather';
import { ThemeSwitch3DButton } from './ThemeSwitch3DButton';

interface ThemeWeatherTogglePillProps {
  className?: string;
  showWeather?: boolean;
}

export const ThemeWeatherTogglePill: React.FC<ThemeWeatherTogglePillProps> = ({
  className = '',
  showWeather = true,
}) => {
  const weather = useRealtimeWeather();

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      {showWeather && (
        <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/80 dark:bg-slate-900/75 border border-sky-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-200 text-[11px] font-semibold shadow-sm backdrop-blur-md">
          {weather.isRainy ? (
            <CloudRain className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 shrink-0" />
          ) : (
            <Cloud className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
          )}
          <span className="font-bold text-amber-600 dark:text-amber-300 tabular-nums">
            {weather.temp}°C
          </span>
          <span className="text-slate-600 dark:text-slate-300 truncate max-w-[130px] hidden md:inline">
            · {weather.condition}
          </span>
        </div>
      )}

      <ThemeSwitch3DButton />
    </div>
  );
};
