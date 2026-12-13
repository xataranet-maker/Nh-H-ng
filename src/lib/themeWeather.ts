import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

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
export const THEME_EVENT = 'quynhtea_theme_changed';

export function getSavedThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'auto') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

export function saveThemeMode(mode: ThemeMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: mode }));
  } catch {
    // ignore storage errors
  }
}

export function isSystemDarkActive(mode: ThemeMode): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  // Auto schedule: Dark from 16:00 until 05:59; Light from 06:00 until 15:59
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
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', isDark ? '#090f1a' : '#e8f3fe');
  }
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

/**
 * Switches between Light and Dark mode with a slow radial ripple originating
 * from the toggle button coordinates (or top-left fallback), matching the video.
 */
export function toggleThemeWithRipple(params: {
  nextMode: ThemeMode;
  originEl?: HTMLElement | null;
  clientX?: number;
  clientY?: number;
}): void {
  const nextIsDark = isSystemDarkActive(params.nextMode);

  let cx = params.clientX;
  let cy = params.clientY;
  if ((cx === undefined || cy === undefined || (cx === 0 && cy === 0)) && params.originEl) {
    const rect = params.originEl.getBoundingClientRect();
    cx = rect.left + rect.width / 2;
    cy = rect.top + rect.height / 2;
  }
  if (cx === undefined || cy === undefined) {
    cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 0;
    cy = typeof window !== 'undefined' ? 28 : 0;
  }

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const docAny = document as unknown as {
    startViewTransition?: (cb: () => void) => ViewTransitionLike;
  };

  if (
    typeof document !== 'undefined' &&
    typeof docAny.startViewTransition === 'function' &&
    !prefersReducedMotion
  ) {
    const endRadius = Math.hypot(
      Math.max(cx, window.innerWidth - cx),
      Math.max(cy, window.innerHeight - cy)
    );

    const root = document.documentElement;
    root.classList.add('theme-ripple-transitioning');

    const transition = docAny.startViewTransition(() => {
      flushSync(() => {
        saveThemeMode(params.nextMode);
        applyThemeToHtml(nextIsDark);
      });
    });

    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${cx}px ${cy}px)`,
              `circle(${endRadius}px at ${cx}px ${cy}px)`,
            ],
          },
          {
            duration: 1250,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {
        // ignore aborted view transition
      });

    transition.finished
      .finally(() => {
        root.classList.remove('theme-ripple-transitioning');
      })
      .catch(() => {
        root.classList.remove('theme-ripple-transitioning');
      });
    return;
  }

  // Fallback smooth fade if View Transitions API is unavailable
  const root = document.documentElement;
  root.classList.add('theme-fallback-transition');
  saveThemeMode(params.nextMode);
  applyThemeToHtml(nextIsDark);
  window.setTimeout(() => {
    root.classList.remove('theme-fallback-transition');
  }, 1100);
}

export function useRealtimeWeather() {
  const [weather, setWeather] = useState<WeatherInfo>({
    temp: 26,
    condition: 'Mây nhẹ · Mát mẻ',
    locationName: 'QUỲNH TEA',
    isRainy: false,
    humidity: 72,
    updatedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
  });

  useEffect(() => {
    let isMounted = true;

    const fetchForCoords = async (lat: number, lng: number) => {
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,weather_code`,
          { signal: AbortSignal.timeout(6000) }
        );
        if (!res.ok) return;
        const data = await res.json();
        const current = data?.current;
        if (current && isMounted) {
          const temp = Math.round(Number(current.temperature_2m ?? 25));
          const humidity = Math.round(Number(current.relative_humidity_2m ?? 70));
          const code = Number(current.weather_code ?? 0);
          let condition = 'Nắng đẹp';
          let isRainy = false;
          if (code >= 50 && code <= 67) {
            condition = 'Mưa nhẹ';
            isRainy = true;
          } else if (code >= 71 && code <= 99) {
            condition = 'Mưa rào';
            isRainy = true;
          } else if (code >= 1 && code <= 3) {
            condition = 'Có mây';
          }
          setWeather({
            temp,
            condition,
            locationName: 'QUỲNH TEA',
            isRainy,
            humidity,
            updatedAt: new Date().toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          });
        }
      } catch {
        // keep cached/fallback weather
      }
    };

    const runFetch = () => {
      // Default Dalat / Ho Chi Minh region coordinates; refine via geolocation if already granted
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        navigator.permissions
          .query({ name: 'geolocation' })
          .then((status) => {
            if (status.state === 'granted' && navigator.geolocation) {
              navigator.geolocation.getCurrentPosition(
                (pos) => void fetchForCoords(pos.coords.latitude, pos.coords.longitude),
                () => void fetchForCoords(10.8231, 106.6297),
                { timeout: 4000, maximumAge: 300000 }
              );
            } else {
              void fetchForCoords(10.8231, 106.6297);
            }
          })
          .catch(() => void fetchForCoords(10.8231, 106.6297));
      } else {
        void fetchForCoords(10.8231, 106.6297);
      }
    };

    runFetch();
    const timer = window.setInterval(runFetch, 600_000);
    return () => {
      isMounted = false;
      window.clearInterval(timer);
    };
  }, []);

  return weather;
}
