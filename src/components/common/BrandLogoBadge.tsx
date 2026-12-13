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
      ? 'w-9 h-9'
      : size === 'lg'
      ? 'w-20 h-20'
      : 'w-11 h-11';

  return (
    <div className={`relative inline-flex items-center select-none shrink-0 ${className}`}>
      <div
        className={`relative ${dimensionClasses} rounded-xl bg-white dark:bg-slate-900/60 border border-amber-400/40 shadow-[0_0_20px_rgba(245,158,11,0.28)] overflow-hidden flex items-center justify-center p-0.5`}
      >
        <img
          src="/app-logo.png"
          alt="QUỲNH · TEA&CAFE Logo"
          className="w-full h-full object-contain filter drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]"
        />
      </div>
    </div>
  );
};
