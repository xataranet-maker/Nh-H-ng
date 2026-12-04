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
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 bg-[#020810]"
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
          isVideoLoaded ? 'opacity-85' : 'opacity-40'
        }`}
      />

      {/* Subtle Cyan-Slate Gradient Scrim for Optimal Login Card Legibility */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_55%_65%_at_50%_45%,rgba(2,8,16,0.65)_0%,rgba(2,12,22,0.45)_55%,rgba(2,6,12,0.82)_100%)] backdrop-blur-[1px]" />
    </div>
  );
};
