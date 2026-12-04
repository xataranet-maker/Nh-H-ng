import React, { useRef, useEffect, useState } from 'react';

export const LOGIN_VIDEO_BACKDROP = '/assets/aistudio/24715-345209726_medium_b44c9875.mp4';

export const FruitSplashLoginBackdrop: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const playVideo = async () => {
      try {
        video.muted = true;
        await video.play();
        setIsVideoLoaded(true);
      } catch {
        // Autoplay may require interaction or low power mode handling
      }
    };

    playVideo();
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 bg-[#02070f]"
    >
      {/* Video Background Layer */}
      <video
        ref={videoRef}
        src={LOGIN_VIDEO_BACKDROP}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
          isVideoLoaded ? 'opacity-75' : 'opacity-35'
        }`}
      />

      {/* Flowing Cyan Liquid-Metal Wave Highlights (Glassy Login V3 Refraction) */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute -inset-10 w-[112%] h-[112%] opacity-60 animate-glassy-wave-a mix-blend-screen"
      >
        <defs>
          <linearGradient id="loginWaveCyanA" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#082f49" stopOpacity="0" />
            <stop offset="40%" stopColor="#0284c7" stopOpacity="0.32" />
            <stop offset="56%" stopColor="#67e8f9" stopOpacity="0.58" />
            <stop offset="78%" stopColor="#0ea5e9" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#020810" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M-120,310 C220,110 480,530 840,320 C1160,130 1350,390 1580,210"
          fill="none"
          stroke="url(#loginWaveCyanA)"
          strokeWidth="34"
        />
        <path
          d="M-120,314 C220,114 480,534 840,324 C1160,134 1350,394 1580,214"
          fill="none"
          stroke="#a5f3fc"
          strokeOpacity="0.35"
          strokeWidth="2.5"
        />
      </svg>

      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute -inset-10 w-[112%] h-[112%] opacity-50 animate-glassy-wave-b mix-blend-screen"
      >
        <defs>
          <linearGradient id="loginWaveCyanB" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#020810" stopOpacity="0" />
            <stop offset="42%" stopColor="#0ea5e9" stopOpacity="0.26" />
            <stop offset="60%" stopColor="#22d3ee" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#082f49" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M-100,640 C260,390 580,770 960,510 C1220,330 1390,590 1560,440"
          fill="none"
          stroke="url(#loginWaveCyanB)"
          strokeWidth="28"
        />
      </svg>

      {/* Ambient Cyan Core Bloom behind the Glass Prism Card */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full bg-cyan-500/12 blur-[120px] animate-glassy-orb" />

      {/* Measured Contrast Vignette Scrim */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_68%_at_50%_48%,rgba(3,10,20,0.42)_0%,rgba(2,8,16,0.62)_58%,rgba(1,5,11,0.88)_100%)]" />
    </div>
  );
};
