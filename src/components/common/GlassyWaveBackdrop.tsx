import React, { useEffect, useRef, useState } from 'react';

export const SYSTEM_VIDEO_BACKDROP =
  '/assets/aistudio/Screenrecorder-2026-12-05-20-54-19-318_06af3e50.mp4';

interface GlassyWaveBackdropProps {
  /** Use 'vivid' on Login/Gate/Kiosk screens and 'balanced' behind data-dense workspace tabs */
  variant?: 'vivid' | 'balanced';
}

const LOOP_START_SEC = 0.25;
const COLOR_SHIFT_SLOW_START_SEC = 6.4;
const COLOR_SHIFT_SLOW_END_SEC = 10.2;
const CROSSFADE_START_SEC = 12.5;
const CROSSFADE_END_SEC = 17.0;
const BASE_PLAYBACK_RATE = 0.2;
const COLOR_SHIFT_PLAYBACK_RATE = 0.15;

export const GlassyWaveBackdrop: React.FC<GlassyWaveBackdropProps> = ({
  variant = 'vivid',
}) => {
  const videoARef = useRef<HTMLVideoElement | null>(null);
  const videoBRef = useRef<HTMLVideoElement | null>(null);
  const [isAnyLoaded, setIsAnyLoaded] = useState(false);
  const isBalanced = variant === 'balanced';

  useEffect(() => {
    const vidA = videoARef.current;
    const vidB = videoBRef.current;
    if (!vidA || !vidB) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const videos: [HTMLVideoElement, HTMLVideoElement] = [vidA, vidB];
    let activeIdx: 0 | 1 = 0;
    let isCrossfading = false;
    let rafId = 0;
    let cancelled = false;

    const setRate = (video: HTMLVideoElement, rate: number) => {
      try {
        if (Math.abs(video.playbackRate - rate) > 0.01) {
          video.playbackRate = rate;
        }
      } catch {
        // Ignore unsupported playbackRate clamping on strict browsers
      }
    };

    const prepareVideo = (video: HTMLVideoElement, opacity: number) => {
      video.muted = true;
      video.defaultMuted = true;
      video.style.opacity = String(opacity);
      setRate(video, BASE_PLAYBACK_RATE);
    };

    prepareVideo(videos[0], 1);
    prepareVideo(videos[1], 0);

    const startInitial = async () => {
      try {
        if (videos[0].readyState >= 1 && videos[0].currentTime < LOOP_START_SEC) {
          videos[0].currentTime = LOOP_START_SEC;
        }
        if (prefersReducedMotion) {
          videos[0].pause();
          setIsAnyLoaded(true);
          return;
        }
        await videos[0].play();
        setIsAnyLoaded(true);
      } catch {
        // Autoplay may wait for browser visibility or user gesture
      }
    };

    void startInitial();

    const tick = () => {
      if (cancelled || prefersReducedMotion) return;

      const active = videos[activeIdx];
      const standbyIdx: 0 | 1 = activeIdx === 0 ? 1 : 0;
      const standby = videos[standbyIdx];
      const t = active.currentTime || 0;

      // Ultra-slow playback across the teal -> particle -> violet color shift (~25s drift)
      const targetRate =
        t >= COLOR_SHIFT_SLOW_START_SEC && t <= COLOR_SHIFT_SLOW_END_SEC
          ? COLOR_SHIFT_PLAYBACK_RATE
          : BASE_PLAYBACK_RATE;
      setRate(active, targetRate);

      if (!isCrossfading && t >= CROSSFADE_START_SEC) {
        isCrossfading = true;
        try {
          standby.currentTime = LOOP_START_SEC;
        } catch {
          // Ignore seek errors before metadata loads
        }
        standby.muted = true;
        standby.defaultMuted = true;
        setRate(standby, BASE_PLAYBACK_RATE);
        void standby.play().catch(() => {});
      }

      if (isCrossfading) {
        const rawProgress = Math.min(
          1,
          Math.max(0, (t - CROSSFADE_START_SEC) / (CROSSFADE_END_SEC - CROSSFADE_START_SEC))
        );
        // Smooth ~22.5s cosine S-curve so neither layer's color shift is perceptible
        const eased = 0.5 - 0.5 * Math.cos(Math.PI * rawProgress);
        active.style.opacity = (1 - eased).toFixed(4);
        standby.style.opacity = eased.toFixed(4);
        setRate(standby, BASE_PLAYBACK_RATE);

        if (rawProgress >= 1 || active.ended || t >= 20.2) {
          standby.style.opacity = '1';
          active.style.opacity = '0';
          active.pause();
          try {
            active.currentTime = LOOP_START_SEC;
          } catch {
            // Ignore seek before ready
          }
          activeIdx = standbyIdx;
          isCrossfading = false;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    if (!prefersReducedMotion) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const videoClasses =
    'absolute inset-0 w-full h-full object-cover object-[48%_40%] origin-[48%_30%] scale-[1.82] sm:origin-[48%_40%] sm:scale-[1.24] will-change-[opacity]';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 bg-[#04101a]"
    >
      {/* Dual-Layer Seamless Crossfading Holographic Video Backdrop */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ${
          isAnyLoaded ? 'opacity-100' : 'opacity-65'
        }`}
      >
        <video
          ref={videoARef}
          src={SYSTEM_VIDEO_BACKDROP}
          muted
          playsInline
          preload="auto"
          onLoadedData={() => setIsAnyLoaded(true)}
          onCanPlay={() => setIsAnyLoaded(true)}
          className={videoClasses}
          style={{ opacity: 1 }}
        />
        <video
          ref={videoBRef}
          src={SYSTEM_VIDEO_BACKDROP}
          muted
          playsInline
          preload="auto"
          className={videoClasses}
          style={{ opacity: 0 }}
        />
      </div>

      {/* Soft atmospheric contrast glaze tailored for Login ('vivid') vs Workspace ('balanced') */}
      <div
        className={`absolute inset-0 ${
          isBalanced
            ? 'bg-[radial-gradient(ellipse_78%_76%_at_50%_50%,rgba(2,8,16,0.34)_0%,rgba(2,7,14,0.56)_68%,rgba(1,5,11,0.78)_100%)]'
            : 'bg-[radial-gradient(ellipse_78%_76%_at_50%_50%,rgba(3,10,18,0.06)_0%,rgba(2,7,14,0.32)_70%,rgba(1,5,11,0.58)_100%)]'
        }`}
      />
    </div>
  );
};

