import React from 'react';

interface BrandLogoBadgeProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BrandLogoBadge: React.FC<BrandLogoBadgeProps> = ({
  size = 'md',
  className = '',
}) => {
  const dimensionClasses =
    size === 'sm'
      ? 'w-8 h-9'
      : size === 'lg'
      ? 'w-16 h-20'
      : 'w-10 h-12';

  return (
    <div className={`relative inline-flex items-center select-none shrink-0 ${className}`}>
      <div
        className={`relative ${dimensionClasses} rounded-xl bg-[#3a1b0a] border border-amber-400/80 shadow-[0_0_20px_rgba(245,158,11,0.4)] overflow-hidden flex items-center justify-center p-0.5`}
      >
        <img
          src="/assets/aistudio/image_887ec9b5.png"
          alt="Lá &amp; Cafe Logo"
          className="w-full h-full object-contain filter drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]"
        />
      </div>
    </div>
  );
};
