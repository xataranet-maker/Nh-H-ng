import React from 'react';

interface BrandLogoBadgeProps {
  size?: 'sm' | 'md' | 'lg';
  showNumbers?: boolean;
  className?: string;
}

export const BrandLogoBadge: React.FC<BrandLogoBadgeProps> = ({
  size = 'md',
  showNumbers = true,
  className = '',
}) => {
  const dimensionClasses =
    size === 'sm'
      ? 'w-7 h-8 text-[10px]'
      : size === 'lg'
      ? 'w-16 h-20 text-sm'
      : 'w-10 h-12 text-xs';

  return (
    <div className={`relative inline-flex items-center gap-2 select-none shrink-0 ${className}`}>
      {showNumbers && (
        <span className="text-amber-400 font-mono font-black text-[11px] sm:text-xs tracking-tighter drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
          97
        </span>
      )}
      <div
        className={`relative ${dimensionClasses} rounded-xl bg-[#3a1b0a] border border-amber-400/80 shadow-[0_0_20px_rgba(245,158,11,0.4)] overflow-hidden flex items-center justify-center p-0.5`}
      >
        <img
          src="/assets/aistudio/image_887ec9b5.png"
          alt="Lá &amp; Cafe Logo"
          className="w-full h-full object-contain filter drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]"
        />
      </div>
      {showNumbers && (
        <span className="text-amber-400 font-mono font-black text-[11px] sm:text-xs tracking-tighter drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
          79
        </span>
      )}
    </div>
  );
};
