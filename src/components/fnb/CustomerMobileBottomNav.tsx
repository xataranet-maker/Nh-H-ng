import React from 'react';
import {
  QrCode,
  Sparkles,
  Coffee,
  CupSoda,
  UtensilsCrossed,
  Croissant,
} from 'lucide-react';

export interface CustomerMobileNavTab {
  id: string;
  label: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

export const DEFAULT_CUSTOMER_MOBILE_TABS: CustomerMobileNavTab[] = [
  { id: 'table_qr', label: 'Quét QR', Icon: QrCode },
  { id: 'ALL', label: 'Tất cả', Icon: Sparkles },
  { id: 'COFFEE', label: 'Cà phê', Icon: Coffee },
  { id: 'TEA', label: 'Trà', Icon: CupSoda },
  { id: 'FOOD', label: 'Món Âu', Icon: UtensilsCrossed },
  { id: 'PASTRY', label: 'Bánh ngọt', Icon: Croissant },
];

interface CustomerMobileBottomNavProps {
  activeTab: string;
  tabs?: CustomerMobileNavTab[];
  onSelectTab: (tabId: string) => void;
  selectedTableName?: string;
}

export const CustomerMobileBottomNav: React.FC<CustomerMobileBottomNavProps> = ({
  activeTab,
  tabs = DEFAULT_CUSTOMER_MOBILE_TABS,
  onSelectTab,
  selectedTableName,
}) => {
  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeTab)
  );
  const activeTabConfig = tabs[activeIndex] || tabs[0];
  const ActiveIcon = activeTabConfig.Icon;

  // Inner grid has px-[28px] (56px total horizontal inset).
  // Ratio across equal columns: (activeIndex + 0.5) / tabs.length
  const ratio = (activeIndex + 0.5) / tabs.length;
  const centerExpr = `calc(28px + (100% - 56px) * ${ratio})`;
  const leftWingWidth = `calc((100% - 56px) * ${ratio} - 8px)`;

  return (
    <div className="fixed bottom-3 inset-x-2.5 z-40 sm:hidden pointer-events-none flex justify-center">
      <div className="relative w-full max-w-[430px] pt-[20px] pointer-events-auto select-none">
        {/* Pill Backdrop with Sliding Center Curved Notch */}
        <div className="relative h-[64px] w-full flex items-stretch drop-shadow-[0_10px_24px_rgba(15,23,42,0.16)] dark:drop-shadow-[0_10px_28px_rgba(0,0,0,0.68)]">
          {/* Left wing smoothly resizes to active tab */}
          <div
            style={{ width: leftWingWidth }}
            className="h-[64px] shrink-0 rounded-l-2xl bg-white/[0.96] dark:bg-[#0d2426]/[0.95] border-y border-l border-slate-200 dark:border-teal-200/[0.28] transition-[width] duration-300 ease-out"
          />

          {/* Curved Notch SVG Bridge (72px wide, moves along with active tab) */}
          <svg
            viewBox="0 0 72 64"
            className="w-[72px] h-[64px] shrink-0 overflow-visible"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M 0,0.5 L 2,0.5 C 10,0.5 8,34 36,34 C 64,34 62,0.5 70,0.5 L 72,0.5 L 72,63.5 L 0,63.5 Z"
              className="fill-white/[0.96] dark:fill-[#0d2426]/[0.95]"
            />
            <path
              d="M 0,0.5 L 2,0.5 C 10,0.5 8,34 36,34 C 64,34 62,0.5 70,0.5 L 72,0.5"
              fill="none"
              className="stroke-slate-200 dark:stroke-teal-200/[0.28]"
              strokeWidth="1"
            />
            <line
              x1="0"
              y1="63.5"
              x2="72"
              y2="63.5"
              className="stroke-slate-200 dark:stroke-teal-200/[0.28]"
              strokeWidth="1"
            />
          </svg>

          {/* Right wing fills remaining width */}
          <div className="flex-1 min-w-[14px] h-[64px] rounded-r-2xl bg-white/[0.96] dark:bg-[#0d2426]/[0.95] border-y border-r border-slate-200 dark:border-teal-200/[0.28] transition-all duration-300 ease-out" />

          {/* Sliding Raised Glowing Circular Button displaying the active tab's icon */}
          <div
            style={{ left: centerExpr }}
            className="absolute -top-[18px] -translate-x-1/2 w-[48px] h-[48px] rounded-full flex items-center justify-center bg-gradient-to-br from-teal-400 via-teal-500 to-emerald-600 border border-white/80 dark:border-teal-200/75 shadow-[0_6px_20px_rgba(20,184,166,0.45)] dark:shadow-[0_0_24px_rgba(45,212,191,0.72)] transition-[left] duration-300 ease-out pointer-events-none z-20"
          >
            <div className="w-[34px] h-[34px] rounded-full border-2 border-white/90 flex items-center justify-center bg-teal-400/20">
              <ActiveIcon className="w-[18px] h-[18px] text-white" strokeWidth={2.2} />
            </div>
          </div>

          {/* Tab Slots matching navigation items */}
          <div
            className="absolute inset-0 grid items-center px-[28px] z-10"
            style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
          >
            {tabs.map((tab) => {
              const Icon = tab.Icon;
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className="flex flex-col items-center justify-end pb-2 h-full cursor-pointer transition-colors"
                >
                  <div
                    className={`mb-1 transition-all duration-200 ${
                      isActive
                        ? 'opacity-0 scale-50 pointer-events-none'
                        : 'opacity-100 scale-100 text-slate-600 dark:text-slate-300/85 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px]" strokeWidth={1.9} />
                  </div>
                  <span
                    className={`text-[9.5px] leading-none tracking-tight whitespace-nowrap truncate max-w-[58px] transition-colors ${
                      isActive
                        ? 'font-extrabold text-teal-700 dark:text-teal-300'
                        : tab.id === 'table_qr' && selectedTableName
                        ? 'font-bold text-emerald-700 dark:text-emerald-300'
                        : 'font-semibold text-slate-700 dark:text-slate-300/85'
                    }`}
                  >
                    {tab.id === 'table_qr' && selectedTableName
                      ? selectedTableName
                      : tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
