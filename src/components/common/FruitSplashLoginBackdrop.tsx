import React, { useRef, useEffect, useState } from 'react';

export const LOGIN_VIDEO_BACKDROP =
  '/assets/aistudio/Screenrecorder-2026-12-05-20-54-19-318_06af3e50.mp4';

export const FruitSplashLoginBackdrop: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const playVideo = async () => {
      try {
        video.muted = true;
        video.defaultMuted = true;
        await video.play();
        setIsVideoLoaded(true);
      } catch {
        // Autoplay may be deferred on low-power mode until user gesture
      }
    };

    void playVideo();
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 bg-[#04101a]"
    >
      {/* Full-Screen Video Background Layer (framed to isolate the clean holographic core & waves) */}
      <video
        ref={videoRef}
        src={LOGIN_VIDEO_BACKDROP}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        onLoadedData={() => setIsVideoLoaded(true)}
        onCanPlay={() => setIsVideoLoaded(true)}
        className={`absolute inset-0 w-full h-full object-cover object-[48%_40%] origin-[48%_30%] scale-[1.82] sm:origin-[48%_40%] sm:scale-[1.24] transition-opacity duration-700 ${
          isVideoLoaded ? 'opacity-100' : 'opacity-65'
        }`}
      />

      {/* Subtle edge vignette to preserve text legibility without muting the video colors */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_78%_76%_at_50%_50%,rgba(3,10,18,0.06)_0%,rgba(2,7,14,0.34)_70%,rgba(1,5,11,0.62)_100%)]" />
    </div>
  );
};

