import React from 'react';

const HEADER_STARS = [
  { top: '22%', left: '6%', size: 2, delay: '0s', dur: '2.8s' },
  { top: '65%', left: '11%', size: 1.5, delay: '0.6s', dur: '3.4s' },
  { top: '34%', left: '18%', size: 2.5, delay: '1.1s', dur: '2.5s' },
  { top: '72%', left: '24%', size: 1.5, delay: '0.4s', dur: '3.9s' },
  { top: '18%', left: '31%', size: 2, delay: '1.7s', dur: '3.1s' },
  { top: '54%', left: '38%', size: 1.5, delay: '0.9s', dur: '2.7s' },
  { top: '28%', left: '45%', size: 2.5, delay: '1.4s', dur: '3.6s' },
  { top: '68%', left: '52%', size: 1.5, delay: '0.2s', dur: '2.9s' },
  { top: '20%', left: '59%', size: 2, delay: '1.8s', dur: '3.5s' },
  { top: '48%', left: '66%', size: 2, delay: '0.7s', dur: '2.6s' },
  { top: '76%', left: '72%', size: 1.5, delay: '1.3s', dur: '3.8s' },
  { top: '24%', left: '78%', size: 2.5, delay: '0.5s', dur: '3.0s' },
  { top: '62%', left: '84%', size: 1.5, delay: '1.5s', dur: '2.8s' },
  { top: '30%', left: '91%', size: 2, delay: '0.8s', dur: '3.3s' },
  { top: '70%', left: '96%', size: 1.5, delay: '1.9s', dur: '3.2s' },
];

const HEADER_RAIN_DROPS = [
  { left: '8%', height: 12, delay: '0s', dur: '1.4s' },
  { left: '15%', height: 15, delay: '0.45s', dur: '1.65s' },
  { left: '22%', height: 10, delay: '0.9s', dur: '1.35s' },
  { left: '29%', height: 14, delay: '0.2s', dur: '1.55s' },
  { left: '36%', height: 11, delay: '0.7s', dur: '1.45s' },
  { left: '43%', height: 16, delay: '1.1s', dur: '1.7s' },
  { left: '51%', height: 12, delay: '0.35s', dur: '1.5s' },
  { left: '58%', height: 14, delay: '0.8s', dur: '1.6s' },
  { left: '65%', height: 10, delay: '0.15s', dur: '1.4s' },
  { left: '73%', height: 15, delay: '0.6s', dur: '1.75s' },
  { left: '80%', height: 12, delay: '1.0s', dur: '1.5s' },
  { left: '87%', height: 14, delay: '0.3s', dur: '1.6s' },
  { left: '93%', height: 11, delay: '0.75s', dur: '1.42s' },
];

interface HeaderSkyBackdropProps {
  className?: string;
}

export const HeaderSkyBackdrop: React.FC<HeaderSkyBackdropProps> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none z-0 ${className}`}
    >
      {/* LIGHT MODE SKY: Soft Sky Gradient + Drifting Fluffy Clouds + Gentle Rain */}
      <div className="absolute inset-0 opacity-100 dark:opacity-0 transition-opacity duration-700 bg-gradient-to-r from-[#d8ecfd] via-[#ecf6ff] to-[#dceeff]">
        {/* Drifting Clouds */}
        <div
          className="absolute top-1 left-0 flex items-end opacity-85"
          style={{ animation: 'headerCloudDrift 34s linear infinite', animationDelay: '-6s' }}
        >
          <span className="w-10 h-5 rounded-full bg-white/95 shadow-sm" />
          <span className="-ml-5 w-14 h-7 rounded-full bg-white shadow-sm" />
          <span className="-ml-4 w-9 h-5 rounded-full bg-white/90 shadow-sm" />
        </div>
        <div
          className="absolute top-3 left-0 flex items-end opacity-75"
          style={{ animation: 'headerCloudDrift 44s linear infinite', animationDelay: '-22s' }}
        >
          <span className="w-8 h-4 rounded-full bg-white/90" />
          <span className="-ml-4 w-12 h-6 rounded-full bg-white/95" />
          <span className="-ml-3 w-7 h-4 rounded-full bg-white/85" />
        </div>
        <div
          className="absolute -bottom-1 left-0 flex items-end opacity-70"
          style={{ animation: 'headerCloudDrift 38s linear infinite', animationDelay: '-14s' }}
        >
          <span className="w-12 h-5 rounded-full bg-white/85" />
          <span className="-ml-6 w-16 h-7 rounded-full bg-white/95" />
          <span className="-ml-5 w-10 h-5 rounded-full bg-white/85" />
        </div>

        {/* Gentle Animated Rain Streaks */}
        {HEADER_RAIN_DROPS.map((drop, idx) => (
          <span
            key={idx}
            style={{
              left: drop.left,
              height: `${drop.height}px`,
              animation: `headerRainDrop ${drop.dur} linear infinite`,
              animationDelay: drop.delay,
            }}
            className="absolute -top-4 w-[1.5px] rounded-full bg-gradient-to-b from-sky-300/20 via-sky-500/55 to-sky-600/75"
          />
        ))}
      </div>

      {/* DARK MODE SKY: Deep Night Gradient + Twinkling Stars + Moving Shooting Stars */}
      <div className="absolute inset-0 opacity-0 dark:opacity-100 transition-opacity duration-700 bg-gradient-to-r from-[#060b16] via-[#0c172b] to-[#070d1a]">
        {HEADER_STARS.map((star, idx) => (
          <span
            key={idx}
            style={{
              top: star.top,
              left: star.left,
              width: `${star.size}px`,
              height: `${star.size}px`,
              animation: `headerStarTwinkle ${star.dur} ease-in-out infinite`,
              animationDelay: star.delay,
            }}
            className="absolute rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]"
          />
        ))}

        {/* Shooting Star 1 */}
        <span
          style={{ animation: 'headerShootingStar 5.6s linear infinite', animationDelay: '0.6s' }}
          className="absolute top-1 left-[6%] w-20 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-cyan-200 to-white shadow-[0_0_8px_rgba(165,243,252,0.9)] after:content-[''] after:absolute after:right-0 after:top-1/2 after:-translate-y-1/2 after:w-1 after:h-1 after:rounded-full after:bg-white after:shadow-[0_0_8px_2px_rgba(165,243,252,0.95)]"
        />

        {/* Shooting Star 2 */}
        <span
          style={{ animation: 'headerShootingStar 7.2s linear infinite', animationDelay: '3.2s' }}
          className="absolute top-0.5 left-[42%] w-24 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-sky-200 to-white shadow-[0_0_8px_rgba(255,255,255,0.9)] after:content-[''] after:absolute after:right-0 after:top-1/2 after:-translate-y-1/2 after:w-1 after:h-1 after:rounded-full after:bg-white after:shadow-[0_0_8px_2px_rgba(255,255,255,0.95)]"
        />

        {/* Shooting Star 3 */}
        <span
          style={{ animation: 'headerShootingStar 6.4s linear infinite', animationDelay: '5.1s' }}
          className="hidden sm:block absolute top-1.5 left-[68%] w-20 h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-cyan-200 to-white shadow-[0_0_8px_rgba(165,243,252,0.85)] after:content-[''] after:absolute after:right-0 after:top-1/2 after:-translate-y-1/2 after:w-1 after:h-1 after:rounded-full after:bg-white after:shadow-[0_0_8px_2px_rgba(165,243,252,0.95)]"
        />
      </div>
    </div>
  );
};
