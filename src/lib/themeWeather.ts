import React, { useEffect, useState, createContext, useContext, useCallback } from 'react';
import { Sun, Moon, CloudSun, CloudRain, Cloud, Thermometer, MapPin, Sparkles } from 'lucide-react';

export type ThemeMode = 'light' | 'dark' | 'auto';

export interface WeatherInfo {
  temp: number;
  condition: string;
  locationName: string;
  isRainy: boolean;
  humidity?: number;
  updatedAt: string;
}

const THEME_STORAGE_KEY = 'quynhtea_theme_mode_v1';
const THEME_EVENT = 'quynhtea_theme_changed';

export function getSavedThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'auto') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'auto';
}

export function saveThemeMode(mode: ThemeMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: mode }));
  } catch {
    // ignore
  }
}

export function isSystemDarkActive(mode: ThemeMode): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  // Auto mode: default dark after 16:00 (16h) until 06:00 (6h)
  const hour = new Date().getHours();
  return hour >= 16 || hour < 6;
}

export function applyThemeToHtml(isDark: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (isDark) {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
}

// Weather hook & helper
export function useRealtimeWeather() {
  const [weather, setWeather] = useState<WeatherInfo>({
    temp: 26,
    condition: 'Nắng ấm nhẹ · Chill',
    locationName: 'Cầu Đất · Đà Lạt & Sài Gòn',
    isRainy: false,
    humidity: 72,
    updatedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
  });

  useEffect(() => {
    let isMounted = true;
    const fetchWeather = async () => {
      try {
        // Open-Meteo API for Dalat / Ho Chi Minh City coordinates
        const res = await fetch(
          'https://api.open-meteo.com/v1/forecast?latitude=11.9404&longitude=108.4583&current=temperature_2m,relative_humidity_2m,weather_code',
          { signal: AbortSignal.timeout(6000) }
        );
        if (!res.ok) return;
        const data = await res.json();
        const current = data?.current;
        if (current && isMounted) {
          const temp = Math.round(current.temperature_2m || 25);
          const humidity = Math.round(current.relative_humidity_2m || 70);
          const code = Number(current.weather_code ?? 0);
          let condition = 'Nắng đẹp · Không khí trong lành';
          let isRainy = false;
          if (code >= 50 && code <= 67) {
            condition = 'Mưa rào nhẹ · Ấm áp bên ly trà';
            isRainy = true;
          } else if (code >= 71) {
            condition = 'Mưa lớn / Sương mù';
            isRainy = true;
          } else if (code >= 1 && code <= 3) {
            condition = 'Có mây · Mát mẻ';
          }
          setWeather({
            temp,
            condition,
            locationName: 'QUỲNH TEA · Cầu Đất & Chi Nhánh',
            isRainy,
            humidity,
            updatedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
          });
        }
      } catch {
        // fallback to default
      }
    };
    void fetchWeather();
    const timer = setInterval(fetchWeather, 600_000); // every 10 mins
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, []);

  return weather;
}
