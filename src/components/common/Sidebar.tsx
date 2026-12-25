import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  MotionValue,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import { RibbonTab, Language, UserRole } from '../../types';
import { translations } from '../../data/locales';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  LayoutGrid,
  Settings,
  Home,
  Coffee,
  Users,
  ShieldAlert,
  ShieldCheck,
  Download,
  LogOut,
  PanelLeftOpen,
  Truck,
} from 'lucide-react';

export interface SidebarProps {
  tabs: RibbonTab[];
  activeTabId: string;
  activeItemId: string;
  onTabChange: (id: string) => void;
  onItemClick: (id: string) => void;
  language: Language;
  userRole?: UserRole;
  isOpen: boolean;
  setIsOpen: (v: boolean) => void;
  isCollapsed: boolean;
  setIsCollapsed: (v: boolean) => void;
  onOpenDownload?: () => void;
  onLogout?: () => void;
}

const TAB_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  home: Home,
  fnb_menu: Coffee,
  delivery: Truck,
  hr_admin: Users,
  security: ShieldCheck,
  customers: Users,
  admin: ShieldAlert,
};

const PRESERVE_UPPERCASE_TOKENS = new Set([
  'QR',
  'HC',
  'NS',
  'DS',
  'ĐK',
  'HR',
  'AI',
  'MES',
  'ADMIN',
  'PC',
  'PWA',
]);

function formatMenuLabel(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed === 'HC & NS') return 'HC & NS';
  if (trimmed === 'MENU CHỌN MÓN') return 'Menu Chọn Món';
  if (trimmed === 'HR & ADMIN') return 'HR & Admin';

  const lettersOnly = trimmed.replace(/[^a-zA-ZÀ-ỹ]/g, '');
  const isAllCaps = lettersOnly.length > 0 && lettersOnly === lettersOnly.toUpperCase();
  if (!isAllCaps) return trimmed;

  const words = trimmed.toLowerCase().split(/\s+/);
  return words
    .map((word, index) => {
      const bare = word.replace(/[^a-zA-ZÀ-ỹ]/g, '').toUpperCase();
      if (PRESERVE_UPPERCASE_TOKENS.has(bare)) {
        return word.toUpperCase();
      }
      if (index === 0) {
        return word.charAt(0).toUpperCase() + word.slice(1);
      }
      return word;
    })
    .join(' ');
}

function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

interface MagneticDockButtonProps {
  mouseY: MotionValue<number>;
  isActive?: boolean;
  isHovered?: boolean;
  label: string;
  onClick: () => void;
  onHoverStart: (rect: DOMRect) => void;
  onHoverEnd: () => void;
  children: React.ReactNode;
  accentClass?: string;
}

const MagneticDockButton: React.FC<MagneticDockButtonProps> = ({
  mouseY,
  isActive = false,
  isHovered = false,
  label,
  onClick,
  onHoverStart,
  onHoverEnd,
  children,
  accentClass,
}) => {
  const btnRef = useRef<HTMLButtonElement>(null);

  const distance = useTransform(mouseY, (val) => {
    if (!Number.isFinite(val)) return 140;
    const bounds = btnRef.current?.getBoundingClientRect();
    if (!bounds) return 140;
    return val - (bounds.top + bounds.height / 2);
  });

  const rawScale = useTransform(distance, [-95, 0, 95], [1, 1.18, 1]);
  const rawOffsetX = useTransform(distance, [-95, 0, 95], [0, 3, 0]);

  const scale = useSpring(rawScale, { stiffness: 380, damping: 25, mass: 0.22 });
  const x = useSpring(rawOffsetX, { stiffness: 380, damping: 25, mass: 0.22 });

  return (
    <motion.button
      ref={btnRef}
      type="button"
      style={{ scale, x }}
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      onMouseEnter={() => {
        const rect = btnRef.current?.getBoundingClientRect();
        if (rect) onHoverStart(rect);
      }}
      onFocus={() => {
        const rect = btnRef.current?.getBoundingClientRect();
        if (rect) onHoverStart(rect);
      }}
      onMouseLeave={onHoverEnd}
      onBlur={onHoverEnd}
      className={`relative w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 transition-colors duration-150 ${
        isActive
          ? 'text-sky-900 dark:text-white'
          : isHovered
          ? 'text-slate-900 dark:text-white'
          : accentClass || 'text-slate-600 hover:text-slate-900 dark:text-slate-300/80 dark:hover:text-white'
      }`}
      title={label}
      aria-label={label}
    >
      {isHovered && !isActive && (
        <motion.span
          layoutId="dockHoverGlass"
          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
          className="absolute inset-0 rounded-xl bg-slate-200/80 dark:bg-white/[0.1] border border-slate-300/80 dark:border-white/[0.15]"
          aria-hidden="true"
        />
      )}

      {isActive && (
        <motion.span
          layoutId="dockActiveGlass"
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          className="absolute inset-0 rounded-xl bg-gradient-to-br from-sky-100 via-sky-200/75 to-amber-100/70 dark:from-white/[0.2] dark:via-amber-300/[0.14] dark:to-cyan-400/[0.1] border border-sky-300 dark:border-white/[0.28] shadow-sm dark:shadow-[0_4px_16px_rgba(245,158,11,0.2),inset_0_1px_0_rgba(255,255,255,0.32)]"
          aria-hidden="true"
        />
      )}

      <span className="relative z-10 flex items-center justify-center">{children}</span>
    </motion.button>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  tabs,
  activeTabId,
  activeItemId,
  onTabChange,
  onItemClick,
  language,
  userRole,
  isOpen,
  setIsOpen,
  isCollapsed,
  setIsCollapsed,
  onOpenDownload,
  onLogout,
}) => {
  const [expandedTabId, setExpandedTabId] = useState<string | null>(activeTabId || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredDockId, setHoveredDockId] = useState<string | null>(null);
  const [hoveredExpandedTabId, setHoveredExpandedTabId] = useState<string | null>(null);
  const [hoveredLeafId, setHoveredLeafId] = useState<string | null>(null);
  const [flyoutState, setFlyoutState] = useState<{
    tab: RibbonTab;
    top: number;
    left: number;
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const closeFlyoutTimerRef = useRef<number | null>(null);

  // Smooth cursor coordinates (zero React re-renders during mouse movement)
  const rawPointerX = useMotionValue<number>(-999);
  const rawPointerY = useMotionValue<number>(-999);
  const cursorClientY = useMotionValue<number>(Infinity);

  const smoothPointerX = useSpring(rawPointerX, { stiffness: 300, damping: 32, mass: 0.4 });
  const smoothPointerY = useSpring(rawPointerY, { stiffness: 300, damping: 32, mass: 0.4 });
  const spotlightBackground = useMotionTemplate`radial-gradient(240px circle at ${smoothPointerX}px ${smoothPointerY}px, rgba(255, 255, 255, 0.12), rgba(251, 191, 36, 0.06) 36%, transparent 72%)`;

  useEffect(() => {
    if (activeTabId) {
      setExpandedTabId(activeTabId);
    }
  }, [activeTabId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;
      if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setIsCollapsed(!isCollapsed);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCollapsed, setIsCollapsed]);

  useEffect(() => {
    return () => {
      if (closeFlyoutTimerRef.current) {
        window.clearTimeout(closeFlyoutTimerRef.current);
      }
    };
  }, []);

  const tr = translations[language] || translations.vi;
  const normalizedQuery = normalizeSearchText(searchQuery);
  const isSearching = normalizedQuery.length > 0;

  const filteredTabs = useMemo(() => {
    if (!isSearching) return tabs;
    return tabs
      .map((tab) => {
        const rawTabLabel = tr[tab.label] || tab.label;
        const tabMatches = normalizeSearchText(rawTabLabel).includes(normalizedQuery);
        const matchedGroups = tab.groups
          .map((grp) => {
            const rawGrpLabel = tr[grp.label] || grp.label;
            const grpMatches = normalizeSearchText(rawGrpLabel).includes(normalizedQuery);
            const matchedItems = grp.items.filter((item) => {
              const rawItemLabel = tr[item.label] || item.label;
              return (
                tabMatches ||
                grpMatches ||
                normalizeSearchText(rawItemLabel).includes(normalizedQuery)
              );
            });
            return { ...grp, items: matchedItems };
          })
          .filter((grp) => grp.items.length > 0);

        if (matchedGroups.length === 0) return null;
        return { ...tab, groups: matchedGroups };
      })
      .filter((t): t is RibbonTab => t !== null);
  }, [tabs, tr, isSearching, normalizedQuery]);

  const cancelFlyoutClose = useCallback(() => {
    if (closeFlyoutTimerRef.current) {
      window.clearTimeout(closeFlyoutTimerRef.current);
      closeFlyoutTimerRef.current = null;
    }
  }, []);

  const scheduleFlyoutClose = useCallback(() => {
    cancelFlyoutClose();
    closeFlyoutTimerRef.current = window.setTimeout(() => {
      setFlyoutState(null);
      setHoveredDockId(null);
    }, 150);
  }, [cancelFlyoutClose]);

  const openFlyoutForTab = useCallback(
    (tab: RibbonTab, rect: DOMRect) => {
      cancelFlyoutClose();
      setHoveredDockId(tab.id);
      const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800;
      const estimatedItemCount = tab.groups.reduce((s, g) => s + g.items.length, 0);
      const estimatedHeight = Math.min(460, 74 + estimatedItemCount * 42 + tab.groups.length * 22);
      const clampedTop = Math.max(
        66,
        Math.min(rect.top - 8, viewportH - estimatedHeight - 16)
      );
      setFlyoutState({
        tab,
        top: clampedTop,
        left: rect.right + 12,
      });
    },
    [cancelFlyoutClose]
  );

  const handleToggleTabDropdown = (tab: RibbonTab) => {
    if (isCollapsed && !isOpen) {
      const firstItem = tab.groups[0]?.items[0];
      if (firstItem) {
        onTabChange(tab.id);
        onItemClick(firstItem.id);
        setExpandedTabId(tab.id);
        setFlyoutState(null);
      } else {
        setIsCollapsed(false);
        setExpandedTabId(tab.id);
      }
      return;
    }
    setExpandedTabId((prev) => (prev === tab.id ? null : tab.id));
  };

  // Auto-hide / collapse sidebar cleanly when selecting a leaf destination
  const handleSelectItem = (tabId: string, itemId: string) => {
    onTabChange(tabId);
    onItemClick(itemId);
    setExpandedTabId(tabId);
    setFlyoutState(null);
    setHoveredDockId(null);
    if (isSearching) {
      setSearchQuery('');
    }
    setIsOpen(false);
    setIsCollapsed(true);
  };

  const handleCollapsedSearchClick = () => {
    setFlyoutState(null);
    setIsCollapsed(false);
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 220);
  };

  const handleSidebarMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = asideRef.current?.getBoundingClientRect();
    if (rect) {
      rawPointerX.set(e.clientX - rect.left);
      rawPointerY.set(e.clientY - rect.top);
    }
    cursorClientY.set(e.clientY);
  };

  const handleSidebarMouseLeave = () => {
    rawPointerX.set(-999);
    rawPointerY.set(-999);
    cursorClientY.set(Infinity);
    setHoveredExpandedTabId(null);
    setHoveredLeafId(null);
    scheduleFlyoutClose();
  };

  const effectiveCollapsed = isCollapsed && !isOpen;

  return (
    <MotionConfig reducedMotion="user">
      {/* Mobile drawer backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm md:hidden"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Outer Floating Glass Shell Container */}
      <div
        className={`fixed inset-y-0 left-0 z-50 md:relative md:inset-auto md:z-30 flex h-full shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:py-3 md:pl-2.5 ${
          effectiveCollapsed ? 'md:items-center' : 'md:items-stretch'
        } ${
          isOpen
            ? 'translate-x-0 pointer-events-auto'
            : '-translate-x-full pointer-events-none md:pointer-events-auto md:translate-x-0'
        }`}
      >
        <aside
          ref={asideRef}
          onMouseMove={handleSidebarMouseMove}
          onMouseLeave={handleSidebarMouseLeave}
          className={`relative flex flex-col overflow-hidden select-none safe-area-top safe-area-bottom transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none bg-white/95 dark:bg-[#0b1220]/90 backdrop-blur-2xl border-r md:border border-slate-200/90 dark:border-white/[0.13] shadow-[0_12px_36px_rgba(15,23,42,0.1)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.16)] ${
            effectiveCollapsed
              ? 'h-full md:h-auto md:max-h-full w-[252px] md:w-[54px] md:rounded-[26px]'
              : 'h-full w-[252px] md:w-[244px] md:rounded-[24px]'
          }`}
        >
          {/* Cursor-following glass radial spotlight (GPU-composited) */}
          <motion.div
            className="pointer-events-none absolute inset-0 z-0 opacity-0 dark:opacity-90"
            style={{ background: spotlightBackground }}
            aria-hidden="true"
          />

          {/* Top glass rim specular glaze */}
          <div
            className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/50 dark:via-white/30 to-transparent z-10"
            aria-hidden="true"
          />

          {/* Header: Brand + Collapse / Expand toggle */}
          <div
            className={`relative z-10 flex items-center shrink-0 border-b border-slate-200 dark:border-white/[0.08] transition-all duration-300 ${
              effectiveCollapsed ? 'h-12 justify-center px-1.5' : 'h-14 justify-between px-3.5'
            }`}
          >
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                setFlyoutState(null);
                setIsCollapsed(!effectiveCollapsed);
              }}
              className="group flex items-center gap-2.5 min-w-0 cursor-pointer focus:outline-none"
              title={effectiveCollapsed ? 'Mở bảng tiện ích (phím M)' : 'Thu gọn thành thanh dock (phím M)'}
            >
              <img
                src="/app-logo.png"
                alt="QUỲNH TEA · Bistro, Tea & Cafe"
                className={`${effectiveCollapsed ? 'w-8 h-8' : 'w-9 h-9'} object-contain shrink-0 drop-shadow-[0_2px_10px_rgba(0,0,0,0.25)] transition-transform group-hover:scale-105`}
              />
              {!effectiveCollapsed && (
                <div className="text-left min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white text-[13px] tracking-tight whitespace-nowrap truncate">
                    QUỲNH TEA
                  </div>
                  <div className="text-[10px] text-amber-600 dark:text-amber-300/80 font-medium whitespace-nowrap truncate">
                    Bistro · Tea · Cafe
                  </div>
                </div>
              )}
            </motion.button>

            {/* Desktop collapse button */}
            {!effectiveCollapsed && (
              <motion.button
                type="button"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => setIsCollapsed(true)}
                className="hidden md:flex w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.07] dark:hover:bg-white/[0.14] border border-slate-200 dark:border-white/[0.14] text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white items-center justify-center cursor-pointer shrink-0 transition-colors"
                title="Thu gọn menu (phím M)"
                aria-label="Thu gọn menu"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </motion.button>
            )}

            {/* Mobile close button */}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="md:hidden w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-slate-200 dark:border-white/[0.14] text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Đóng menu"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Search & Quick Expand Trigger */}
          <div
            className={`relative z-10 shrink-0 ${
              effectiveCollapsed
                ? 'px-1.5 pt-1.5 pb-1 flex flex-col items-center gap-1'
                : 'px-3 pt-3 pb-1.5'
            }`}
          >
            {effectiveCollapsed ? (
              <>
                <MagneticDockButton
                  mouseY={cursorClientY}
                  isHovered={hoveredDockId === '__expand'}
                  label="Mở bảng tiện ích (phím M)"
                  accentClass="bg-gradient-to-br from-sky-600 to-teal-600 text-white shadow-[0_2px_10px_rgba(2,132,199,0.35)] border border-sky-300/60 dark:border-cyan-300/40"
                  onClick={() => {
                    setFlyoutState(null);
                    setIsCollapsed(false);
                  }}
                  onHoverStart={() => {
                    cancelFlyoutClose();
                    setFlyoutState(null);
                    setHoveredDockId('__expand');
                  }}
                  onHoverEnd={() => setHoveredDockId((p) => (p === '__expand' ? null : p))}
                >
                  <PanelLeftOpen
                    className={`w-4 h-4 transition-colors ${
                      hoveredDockId === '__expand'
                        ? 'text-sky-700 dark:text-cyan-300'
                        : 'text-white'
                    }`}
                  />
                </MagneticDockButton>

                <MagneticDockButton
                  mouseY={cursorClientY}
                  isHovered={hoveredDockId === '__search'}
                  label="Tìm kiếm chức năng"
                  onClick={handleCollapsedSearchClick}
                  onHoverStart={() => {
                    cancelFlyoutClose();
                    setFlyoutState(null);
                    setHoveredDockId('__search');
                  }}
                  onHoverEnd={() => setHoveredDockId((p) => (p === '__search' ? null : p))}
                >
                  <Search className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                </MagneticDockButton>

                <div className="w-5 h-px bg-slate-200 dark:bg-white/[0.1] my-0.5" aria-hidden="true" />
              </>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-black/30 border border-slate-200 dark:border-white/[0.1] focus-within:border-sky-400 dark:focus-within:border-amber-300/45 focus-within:bg-white dark:focus-within:bg-black/45 transition-all duration-200">
                <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm chức năng..."
                  className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none min-w-0"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer shrink-0"
                    aria-label="Xóa tìm kiếm"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Section Heading (Expanded mode) */}
          {!effectiveCollapsed && (
            <div className="relative z-10 px-4 pt-1 pb-1 text-[10.5px] font-semibold text-slate-500 dark:text-slate-400/80 shrink-0 flex items-center justify-between">
              <span>Tiện ích & điều hướng</span>
              <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">M</span>
            </div>
          )}

          {/* Scrollable Navigation Rail / Accordion */}
          <LayoutGroup id="sidebar-motion-group">
            <nav
              className={`relative z-10 overflow-y-auto no-scrollbar ${
                effectiveCollapsed
                  ? 'px-1.5 py-1 flex flex-col items-center gap-1'
                  : 'flex-1 px-2.5 py-1.5 space-y-1'
              }`}
            >
              {effectiveCollapsed ? (
                /* COMPACT FLOATING GLASS MAGNETIC RAIL (MATCHING VIDEO) */
                tabs.map((tab) => {
                  const Icon = TAB_ICONS[tab.id] || LayoutGrid;
                  const isTabActive = tab.id === activeTabId;
                  const tabLabel = formatMenuLabel(tr[tab.label] || tab.label);

                  return (
                    <MagneticDockButton
                      key={tab.id}
                      mouseY={cursorClientY}
                      isActive={isTabActive}
                      isHovered={hoveredDockId === tab.id}
                      label={tabLabel}
                      onClick={() => handleToggleTabDropdown(tab)}
                      onHoverStart={(rect) => openFlyoutForTab(tab, rect)}
                      onHoverEnd={scheduleFlyoutClose}
                    >
                      <Icon
                        className={`w-[17px] h-[17px] transition-colors ${
                          isTabActive ? 'text-sky-700 dark:text-amber-300' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      />
                    </MagneticDockButton>
                  );
                })
              ) : filteredTabs.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Không tìm thấy chức năng phù hợp.
                </div>
              ) : (
                /* EXPANDED GLASS FLOATING ACCORDION MENU */
                filteredTabs.map((tab) => {
                  const Icon = TAB_ICONS[tab.id] || LayoutGrid;
                  const isTabActive = tab.id === activeTabId;
                  const isDropdownOpen = isSearching || expandedTabId === tab.id;
                  const tabLabel = formatMenuLabel(tr[tab.label] || tab.label);
                  const hasMultipleGroups = tab.groups.length > 1;
                  const highlightParentRow = isTabActive && !isDropdownOpen;

                  return (
                    <div key={tab.id} className="space-y-0.5">
                      <motion.button
                        type="button"
                        whileHover={{ x: 2 }}
                        whileTap={{ scale: 0.985 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                        onMouseEnter={() => setHoveredExpandedTabId(tab.id)}
                        onMouseLeave={() =>
                          setHoveredExpandedTabId((p) => (p === tab.id ? null : p))
                        }
                        onClick={() => handleToggleTabDropdown(tab)}
                        className={`relative w-full min-h-[42px] flex items-center justify-between px-3 py-2 rounded-2xl text-[13px] font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                          highlightParentRow
                            ? 'text-sky-950 dark:text-white font-semibold'
                            : isDropdownOpen
                            ? 'text-slate-900 dark:text-white bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.09]'
                            : isTabActive
                            ? 'text-sky-700 dark:text-amber-200'
                            : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                        }`}
                        aria-expanded={isDropdownOpen}
                      >
                        {hoveredExpandedTabId === tab.id && !highlightParentRow && (
                          <motion.span
                            layoutId="expandedTabHoverGlass"
                            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                            className="absolute inset-0 rounded-2xl bg-slate-100/90 dark:bg-white/[0.07] border border-slate-200 dark:border-white/[0.1]"
                            aria-hidden="true"
                          />
                        )}

                        {highlightParentRow && (
                          <motion.span
                            layoutId="expandedTabActiveGlass"
                            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                            className="absolute inset-0 rounded-2xl bg-gradient-to-r from-sky-100 via-sky-50 to-transparent dark:from-white/[0.16] dark:via-amber-400/[0.12] dark:to-transparent border border-sky-300 dark:border-white/[0.2] shadow-xs dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]"
                            aria-hidden="true"
                          />
                        )}

                        <span className="relative z-10 flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                              isTabActive || isDropdownOpen
                                ? 'bg-sky-100 text-sky-700 border border-sky-200 dark:bg-white/[0.12] dark:text-amber-300 dark:border-white/[0.16]'
                                : 'bg-slate-100 text-slate-600 dark:bg-white/[0.04] dark:text-slate-300'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className="truncate whitespace-nowrap">{tabLabel}</span>
                        </span>

                        <ChevronDown
                          className={`relative z-10 w-3.5 h-3.5 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            isDropdownOpen ? 'rotate-180 text-sky-600 dark:text-amber-300' : 'text-slate-400'
                          }`}
                        />
                      </motion.button>

                      {/* Smooth Accordion Dropdown per Tab */}
                      <AnimatePresence initial={false}>
                        {isDropdownOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{
                              height: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                              opacity: { duration: 0.18 },
                            }}
                            className="overflow-hidden"
                          >
                            <div className="relative pl-4 pr-0.5 py-1 space-y-1">
                              <span
                                className="absolute left-[22px] top-1.5 bottom-1.5 w-px bg-slate-200 dark:bg-white/[0.1]"
                                aria-hidden="true"
                              />
                              {tab.groups.map((group) => (
                                <div key={group.id} className="space-y-0.5">
                                  {hasMultipleGroups && (
                                    <div className="pl-5 pr-2 pt-1.5 pb-0.5 text-[10.5px] font-semibold text-slate-500 dark:text-slate-400/80 whitespace-nowrap truncate">
                                      {formatMenuLabel(tr[group.label] || group.label)}
                                    </div>
                                  )}
                                  {group.items.map((item) => {
                                    const ItemIcon = item.icon || Settings;
                                    const isItemActive = item.id === activeItemId && isTabActive;
                                    const itemLabel = formatMenuLabel(tr[item.label] || item.label);

                                    return (
                                      <motion.button
                                        key={item.id}
                                        type="button"
                                        whileHover={{ x: 4 }}
                                        whileTap={{ scale: 0.98 }}
                                        transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                                        onMouseEnter={() => setHoveredLeafId(item.id)}
                                        onMouseLeave={() =>
                                          setHoveredLeafId((p) => (p === item.id ? null : p))
                                        }
                                        onClick={() => handleSelectItem(tab.id, item.id)}
                                        className={`relative w-full min-h-[38px] flex items-center gap-2.5 pl-5 pr-2.5 py-1.5 rounded-xl text-[12.5px] cursor-pointer text-left focus:outline-none ${
                                          isItemActive
                                            ? 'text-sky-950 dark:text-white font-semibold'
                                            : 'text-slate-700 hover:text-slate-950 dark:text-slate-300/85 dark:hover:text-white font-medium'
                                        }`}
                                        title={itemLabel}
                                      >
                                        {hoveredLeafId === item.id && !isItemActive && (
                                          <motion.span
                                            layoutId="expandedLeafHoverGlass"
                                            transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                                            className="absolute inset-0 rounded-xl bg-slate-100 dark:bg-white/[0.07] border border-slate-200 dark:border-white/[0.09]"
                                            aria-hidden="true"
                                          />
                                        )}

                                        {isItemActive && (
                                          <motion.span
                                            layoutId="expandedLeafActiveGlass"
                                            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                                            className="absolute inset-0 rounded-xl bg-gradient-to-r from-sky-100 via-sky-50 to-transparent dark:from-white/[0.16] dark:via-amber-300/[0.11] dark:to-transparent border border-sky-300 dark:border-white/[0.2] shadow-xs dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]"
                                            aria-hidden="true"
                                          />
                                        )}

                                        {isItemActive && (
                                          <motion.span
                                            layoutId="expandedLeafPip"
                                            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                                            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-sky-600 dark:bg-amber-300 shadow-[0_0_8px_rgba(2,132,199,0.5)] dark:shadow-[0_0_10px_rgba(251,191,36,0.85)]"
                                            aria-hidden="true"
                                          />
                                        )}

                                        <ItemIcon
                                          className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                                            isItemActive
                                              ? 'text-sky-700 dark:text-amber-300'
                                              : item.color || 'text-slate-500 dark:text-slate-400'
                                          }`}
                                        />
                                        <span className="relative z-10 truncate whitespace-nowrap">
                                          {itemLabel}
                                        </span>
                                      </motion.button>
                                    );
                                  })}
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })
              )}
            </nav>
          </LayoutGroup>

          {/* Bottom Utility Dock Actions */}
          {(onOpenDownload || (onLogout && userRole !== 'qrcode')) && (
            <div
              className={`relative z-10 border-t border-slate-200 dark:border-white/[0.08] shrink-0 bg-slate-50/90 dark:bg-black/20 ${
                effectiveCollapsed
                  ? 'p-1.5 flex flex-col items-center gap-1'
                  : 'p-2.5 space-y-1'
              }`}
            >
              {effectiveCollapsed ? (
                <>
                  {onOpenDownload && (
                    <MagneticDockButton
                      mouseY={cursorClientY}
                      isHovered={hoveredDockId === '__download'}
                      label="Tải ứng dụng (Windows / Android / Apple)"
                      onClick={() => {
                        setIsOpen(false);
                        setIsCollapsed(true);
                        onOpenDownload();
                      }}
                      onHoverStart={() => {
                        cancelFlyoutClose();
                        setFlyoutState(null);
                        setHoveredDockId('__download');
                      }}
                      onHoverEnd={() => setHoveredDockId((p) => (p === '__download' ? null : p))}
                    >
                      <Download className="w-4 h-4 text-sky-600 dark:text-cyan-300" />
                    </MagneticDockButton>
                  )}

                  {onLogout && userRole !== 'qrcode' && (
                    <MagneticDockButton
                      mouseY={cursorClientY}
                      isHovered={hoveredDockId === '__logout'}
                      label="Đăng xuất"
                      onClick={onLogout}
                      onHoverStart={() => {
                        cancelFlyoutClose();
                        setFlyoutState(null);
                        setHoveredDockId('__logout');
                      }}
                      onHoverEnd={() => setHoveredDockId((p) => (p === '__logout' ? null : p))}
                    >
                      <LogOut className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    </MagneticDockButton>
                  )}
                </>
              ) : (
                <>
                  {onOpenDownload && (
                    <motion.button
                      type="button"
                      whileHover={{ x: 3 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        setIsOpen(false);
                        setIsCollapsed(true);
                        onOpenDownload();
                      }}
                      className="w-full min-h-[38px] flex items-center gap-3 px-3 rounded-xl text-xs font-medium text-slate-700 hover:text-slate-950 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:text-white dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
                      title="Tải ứng dụng (Windows / Android / Apple)"
                    >
                      <Download className="w-4 h-4 text-sky-600 dark:text-cyan-300 shrink-0" />
                      <span className="truncate whitespace-nowrap">Tải ứng dụng</span>
                    </motion.button>
                  )}

                  {onLogout && userRole !== 'qrcode' && (
                    <motion.button
                      type="button"
                      whileHover={{ x: 3 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={onLogout}
                      className="w-full min-h-[38px] flex items-center gap-3 px-3 rounded-xl text-xs font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-slate-300 dark:hover:text-rose-200 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                      title="Đăng xuất"
                    >
                      <LogOut className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
                      <span className="truncate whitespace-nowrap">Đăng xuất</span>
                    </motion.button>
                  )}
                </>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Floating Frosted Glass Submenu Flyout when hovering Compact Dock */}
      <AnimatePresence>
        {effectiveCollapsed && flyoutState && (
          <motion.div
            key={flyoutState.tab.id}
            initial={{ opacity: 0, x: -10, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            style={{
              top: flyoutState.top,
              left: flyoutState.left,
            }}
            onMouseEnter={cancelFlyoutClose}
            onMouseLeave={scheduleFlyoutClose}
            className="hidden md:flex fixed z-[60] w-56 max-h-[75dvh] flex-col rounded-2xl bg-white/95 dark:bg-[#0d1628]/92 backdrop-blur-2xl border border-slate-200 dark:border-white/[0.15] shadow-[0_20px_54px_rgba(15,23,42,0.18)] dark:shadow-[0_20px_54px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.2)] overflow-hidden"
          >
            {/* Header of Flyout */}
            <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-slate-50 dark:bg-white/[0.03]">
              <div className="flex items-center gap-2 min-w-0">
                {(() => {
                  const TabIcon = TAB_ICONS[flyoutState.tab.id] || LayoutGrid;
                  return <TabIcon className="w-3.5 h-3.5 text-sky-600 dark:text-amber-300 shrink-0" />;
                })()}
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {formatMenuLabel(tr[flyoutState.tab.label] || flyoutState.tab.label)}
                </span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </div>

            {/* Flyout Items */}
            <div className="p-1.5 overflow-y-auto custom-scrollbar space-y-1.5">
              {flyoutState.tab.groups.map((group) => (
                <div key={group.id} className="space-y-0.5">
                  {flyoutState.tab.groups.length > 1 && (
                    <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400/80 truncate">
                      {formatMenuLabel(tr[group.label] || group.label)}
                    </div>
                  )}
                  {group.items.map((item) => {
                    const ItemIcon = item.icon || Settings;
                    const isItemActive =
                      item.id === activeItemId && flyoutState.tab.id === activeTabId;
                    const itemLabel = formatMenuLabel(tr[item.label] || item.label);

                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        whileHover={{ x: 4 }}
                        whileTap={{ scale: 0.98 }}
                        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                        onClick={() => handleSelectItem(flyoutState.tab.id, item.id)}
                        className={`w-full min-h-[38px] px-2.5 py-1.5 rounded-xl flex items-center gap-2.5 text-xs text-left cursor-pointer transition-colors ${
                          isItemActive
                            ? 'bg-sky-50 dark:bg-gradient-to-r dark:from-white/[0.16] dark:to-amber-400/[0.1] border border-sky-200 dark:border-white/[0.2] text-sky-950 dark:text-white font-semibold'
                            : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-200/85 dark:hover:text-white dark:hover:bg-white/[0.08] font-medium'
                        }`}
                      >
                        <ItemIcon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isItemActive ? 'text-sky-700 dark:text-amber-300' : item.color || 'text-slate-500 dark:text-slate-400'
                          }`}
                        />
                        <span className="truncate whitespace-nowrap">{itemLabel}</span>
                      </motion.button>
                    );
                  })}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
};
