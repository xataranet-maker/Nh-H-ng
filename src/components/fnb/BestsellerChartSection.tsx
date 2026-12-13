import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Coffee,
  Image as ImageIcon,
  Layers,
  TrendingUp,
  ArrowUpRight,
} from 'lucide-react';
import {
  FnbOrderRecord,
  MenuCategoryRecord,
  MenuItemRecord,
} from '../../types';
import {
  DEFAULT_MENU_CATEGORIES,
  INITIAL_MENU_ITEMS,
  isMenuItemSoldOut,
  resolveCategoryLabel,
  sanitizeMenuImageUrl,
} from '../../data/fnbData';

interface BestsellerChartSectionProps {
  menuItems: MenuItemRecord[];
  menuCategories?: MenuCategoryRecord[];
  fnbOrders: FnbOrderRecord[];
  onNavigate?: (id: string) => void;
}

interface DishSalesDatum {
  id: string;
  code: string;
  name: string;
  category: string;
  categoryLabel: string;
  price: number;
  unitsSold: number;
  revenue: number;
  stockQuantity?: number;
  isSoldOut: boolean;
  imageUrl?: string;
}

const SERIES_COLORS = [
  '#f59e0b', // Amber
  '#06b6d4', // Cyan
  '#10b981', // Emerald
  '#3b82f6', // Blue
  '#ec4899', // Rose-pink
  '#8b5cf6', // Violet
  '#14b8a6', // Teal
  '#f97316', // Orange
];

const formatCompactVnd = (amount: number): string => {
  if (amount >= 1_000_000) {
    const val = (amount / 1_000_000).toFixed(amount % 1_000_000 === 0 ? 0 : 1);
    return `${val}tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${amount}đ`;
};

const formatFullVnd = (amount: number): string =>
  `${Math.round(amount).toLocaleString('vi-VN')}đ`;

export const BestsellerChartSection: React.FC<BestsellerChartSectionProps> = ({
  menuItems,
  menuCategories,
  fnbOrders,
  onNavigate,
}) => {
  const categories =
    menuCategories && menuCategories.length > 0
      ? menuCategories
      : DEFAULT_MENU_CATEGORIES;

  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [metricMode, setMetricMode] = useState<'UNITS' | 'REVENUE'>('UNITS');
  const [chartStyle, setChartStyle] = useState<'COLUMN' | 'RANKING'>('COLUMN');
  const [hoveredDishId, setHoveredDishId] = useState<string | null>(null);
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);

  const catalog = menuItems.length > 0 ? menuItems : INITIAL_MENU_ITEMS;

  // Aggregate live order sales + menu item soldQuantity cleanly
  const allDishStats = useMemo<DishSalesDatum[]>(() => {
    const orderQtyByMenuId = new Map<string, number>();
    const orderRevByMenuId = new Map<string, number>();

    fnbOrders.forEach((order) => {
      if (order.status === 'CANCELLED') return;
      order.items.forEach((line) => {
        if (!line.menuItemId) return;
        const qty = Math.max(0, Number(line.quantity) || 0);
        if (qty === 0) return;
        orderQtyByMenuId.set(
          line.menuItemId,
          (orderQtyByMenuId.get(line.menuItemId) ?? 0) + qty
        );
        orderRevByMenuId.set(
          line.menuItemId,
          (orderRevByMenuId.get(line.menuItemId) ?? 0) + line.unitPrice * qty
        );
      });
    });

    return catalog
      .map((item) => {
        const orderUnits = orderQtyByMenuId.get(item.id) ?? 0;
        const unitsSold = Math.max(item.soldQuantity ?? 0, orderUnits);
        const orderRev = orderRevByMenuId.get(item.id) ?? 0;
        const revenue = Math.max(unitsSold * item.price, orderRev);
        return {
          id: item.id,
          code: item.code,
          name: item.name,
          category: item.category,
          categoryLabel: resolveCategoryLabel(categories, item.category),
          price: item.price,
          unitsSold,
          revenue,
          stockQuantity: item.stockQuantity,
          isSoldOut: isMenuItemSoldOut(item),
          imageUrl: sanitizeMenuImageUrl(item.imageUrl),
        };
      })
      .sort((a, b) =>
        metricMode === 'UNITS'
          ? b.unitsSold - a.unitsSold || b.revenue - a.revenue
          : b.revenue - a.revenue || b.unitsSold - a.unitsSold
      );
  }, [catalog, fnbOrders, categories, metricMode]);

  const filteredDishes = useMemo(() => {
    if (categoryFilter === 'ALL') return allDishStats;
    return allDishStats.filter((d) => d.category === categoryFilter);
  }, [allDishStats, categoryFilter]);

  const chartDishes = useMemo(() => filteredDishes.slice(0, 10), [filteredDishes]);

  const summary = useMemo(() => {
    const totalUnits = filteredDishes.reduce((s, d) => s + d.unitsSold, 0);
    const totalRevenue = filteredDishes.reduce((s, d) => s + d.revenue, 0);
    const topDish = filteredDishes[0] || null;
    const avgUnits =
      chartDishes.length > 0
        ? Math.round(
            (chartDishes.reduce((s, d) => s + d.unitsSold, 0) / chartDishes.length) * 10
          ) / 10
        : 0;
    const avgRevenue =
      chartDishes.length > 0
        ? Math.round(
            chartDishes.reduce((s, d) => s + d.revenue, 0) / chartDishes.length
          )
        : 0;
    return { totalUnits, totalRevenue, topDish, avgUnits, avgRevenue };
  }, [filteredDishes, chartDishes]);

  // Category share breakdown for Donut Chart
  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; units: number; revenue: number; dishCount: number }
    >();
    allDishStats.forEach((d) => {
      const prev = map.get(d.category) || {
        id: d.category,
        name: d.categoryLabel,
        units: 0,
        revenue: 0,
        dishCount: 0,
      };
      prev.units += d.unitsSold;
      prev.revenue += d.revenue;
      prev.dishCount += 1;
      map.set(d.category, prev);
    });
    const list = Array.from(map.values()).sort((a, b) =>
      metricMode === 'UNITS' ? b.units - a.units : b.revenue - a.revenue
    );
    const grandTotal = list.reduce(
      (s, c) => s + (metricMode === 'UNITS' ? c.units : c.revenue),
      0
    );
    return list.map((c, idx) => {
      const value = metricMode === 'UNITS' ? c.units : c.revenue;
      const pct = grandTotal > 0 ? Math.round((value / grandTotal) * 100) : 0;
      return {
        ...c,
        value,
        pct,
        color: SERIES_COLORS[idx % SERIES_COLORS.length],
      };
    });
  }, [allDishStats, metricMode]);

  const activeDish = useMemo(() => {
    if (hoveredDishId) {
      const found = chartDishes.find((d) => d.id === hoveredDishId);
      if (found) return found;
    }
    return chartDishes[0] || null;
  }, [hoveredDishId, chartDishes]);

  // SVG Column Chart geometry
  const svgWidth = 760;
  const svgHeight = 290;
  const padLeft = 52;
  const padRight = 18;
  const padTop = 26;
  const padBottom = 56;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const maxValue = useMemo(() => {
    const rawMax = chartDishes.reduce(
      (max, d) => Math.max(max, metricMode === 'UNITS' ? d.unitsSold : d.revenue),
      0
    );
    if (rawMax <= 0) return metricMode === 'UNITS' ? 10 : 100000;
    return Math.ceil(rawMax * 1.15);
  }, [chartDishes, metricMode]);

  const avgMetricValue = metricMode === 'UNITS' ? summary.avgUnits : summary.avgRevenue;
  const avgLineY =
    maxValue > 0 ? padTop + plotH - (avgMetricValue / maxValue) * plotH : padTop + plotH;

  // Donut Chart geometry
  const donutSize = 152;
  const donutCenter = donutSize / 2;
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;

  const donutSegments = useMemo(() => {
    const total = categoryBreakdown.reduce((s, c) => s + c.value, 0);
    if (total <= 0) return [];
    let offset = 0;
    return categoryBreakdown.map((cat) => {
      const fraction = cat.value / total;
      const strokeLength = Math.max(0, fraction * donutCircumference);
      const seg = {
        ...cat,
        strokeDasharray: `${strokeLength} ${donutCircumference}`,
        strokeDashoffset: -offset,
      };
      offset += strokeLength;
      return seg;
    });
  }, [categoryBreakdown, donutCircumference]);

  const activeCategorySegment = useMemo(() => {
    if (hoveredCatId) {
      return categoryBreakdown.find((c) => c.id === hoveredCatId) || null;
    }
    return null;
  }, [hoveredCatId, categoryBreakdown]);

  return (
    <section className="rounded-2xl bg-white/95 dark:bg-[#0a1222]/90 shadow-sm backdrop-blur-md border border-slate-200 dark:border-slate-800 overflow-hidden">
      {/* Top Header + Controls */}
      <div className="p-3 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3.5 sm:gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1 text-center lg:text-left">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center justify-center lg:justify-start gap-2">
              <BarChart3 className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Biểu Đồ Chỉ Số Bán Chạy Theo Từng Món</span>
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
              <span>
                Tổng bán:{' '}
                <strong className="font-mono tabular-nums text-sky-700 dark:text-cyan-300">
                  {summary.totalUnits.toLocaleString('vi-VN')} phần
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Doanh thu ước tính:{' '}
                <strong className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                  {formatFullVnd(summary.totalRevenue)}
                </strong>
              </span>
              {summary.topDish && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Dẫn đầu:{' '}
                    <strong className="text-emerald-700 dark:text-emerald-300">{summary.topDish.name}</strong>{' '}
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      ({summary.topDish.unitsSold} đã bán)
                    </span>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {/* Metric Switch */}
            <div className="flex items-center justify-center gap-1 p-1 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px]">
              <button
                type="button"
                onClick={() => setMetricMode('UNITS')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center ${
                  metricMode === 'UNITS'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Số lượng bán
              </button>
              <button
                type="button"
                onClick={() => setMetricMode('REVENUE')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center ${
                  metricMode === 'REVENUE'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Doanh thu
              </button>
            </div>

            {/* Chart Style Switch */}
            <div className="flex items-center justify-center gap-1 p-1 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px]">
              <button
                type="button"
                onClick={() => setChartStyle('COLUMN')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center ${
                  chartStyle === 'COLUMN'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Biểu đồ cột
              </button>
              <button
                type="button"
                onClick={() => setChartStyle('RANKING')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center ${
                  chartStyle === 'RANKING'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Thanh ngang
              </button>
            </div>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('fnb_menu_inventory')}
                className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Thực đơn &amp; Kho</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 pb-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg border font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center ${
              categoryFilter === 'ALL'
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-800 dark:text-amber-200'
                : 'bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Tất cả món ({allDishStats.length})
          </button>
          {categories.map((cat) => {
            const count = allDishStats.filter((d) => d.category === cat.id).length;
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1.5 rounded-lg border font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400/60 text-sky-800 dark:text-cyan-200'
                    : 'bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat.name} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Analytics Grid (12 cols: 8 cols Chart + 4 cols Donut & Top 3) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 items-stretch">
        {/* Left: Primary Chart Canvas */}
        <div className="xl:col-span-8 p-3 sm:p-5 flex flex-col justify-between gap-4">
          {chartDishes.length === 0 ? (
            <div className="py-14 text-center space-y-3 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              <Coffee className="w-9 h-9 text-slate-600 mx-auto" />
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Nhóm món này chưa có dữ liệu bán hàng.
              </div>
              <button
                type="button"
                onClick={() => setCategoryFilter('ALL')}
                className="mx-auto px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center cursor-pointer"
              >
                Xem tất cả món
              </button>
            </div>
          ) : chartStyle === 'COLUMN' ? (
            <>
              {/* Active / Hovered Dish Spotlight Strip */}
              {activeDish && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                      {activeDish.imageUrl ? (
                        <img
                          src={activeDish.imageUrl}
                          alt={activeDish.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white text-xs truncate">
                        {activeDish.name}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
                        <span>{activeDish.categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Đơn giá {formatFullVnd(activeDish.price)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            activeDish.isSoldOut
                              ? 'text-rose-600 dark:text-rose-400 font-semibold'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {activeDish.isSoldOut
                            ? 'Đã hết hàng'
                            : typeof activeDish.stockQuantity === 'number'
                            ? `Còn ${activeDish.stockQuantity} phần`
                            : 'Đang phục vụ'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <div className="text-[10px] text-slate-600 dark:text-slate-400">Số lượng đã bán</div>
                      <div className="text-sm font-extrabold font-mono tabular-nums text-sky-700 dark:text-cyan-300">
                        {activeDish.unitsSold.toLocaleString('vi-VN')} phần
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-600 dark:text-slate-400">Doanh thu món</div>
                      <div className="text-sm font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-300">
                        {formatFullVnd(activeDish.revenue)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Modern Responsive SVG Column Chart */}
              <div className="w-full overflow-x-auto custom-scrollbar">
                <svg
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  className="w-full min-w-[540px] h-auto select-none"
                  role="img"
                  aria-label="Biểu đồ cột chỉ số bán chạy theo từng món"
                >
                  <defs>
                    <linearGradient id="barGradTop1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#fbbf24" />
                      <stop offset="100%" stopColor="#d97706" stopOpacity="0.45" />
                    </linearGradient>
                    <linearGradient id="barGradCyan" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22d3ee" />
                      <stop offset="100%" stopColor="#0284c7" stopOpacity="0.4" />
                    </linearGradient>
                    <linearGradient id="barGradEmerald" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#34d399" />
                      <stop offset="100%" stopColor="#059669" stopOpacity="0.4" />
                    </linearGradient>
                    <linearGradient id="barGradHovered" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#fef08a" />
                      <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.7" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Gridlines & Y-Axis Labels */}
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = padTop + plotH * (1 - ratio);
                    const tickVal = Math.round(maxValue * ratio);
                    return (
                      <g key={ratio}>
                        <line
                          x1={padLeft}
                          y1={y}
                          x2={svgWidth - padRight}
                          y2={y}
                          className={ratio === 0 ? 'stroke-slate-300 dark:stroke-slate-700' : 'stroke-slate-200 dark:stroke-slate-800'}
                          strokeWidth={ratio === 0 ? 1.2 : 1}
                          strokeDasharray={ratio === 0 ? undefined : '4 4'}
                        />
                        <text
                          x={padLeft - 8}
                          y={y + 3.5}
                          textAnchor="end"
                          className="fill-slate-500 dark:fill-slate-400"
                          fontSize="10"
                          fontFamily="ui-monospace, SFMono-Regular, monospace"
                        >
                          {metricMode === 'UNITS'
                            ? tickVal
                            : formatCompactVnd(tickVal)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Average Reference Dashed Line */}
                  {avgMetricValue > 0 && (
                    <g>
                      <line
                        x1={padLeft}
                        y1={avgLineY}
                        x2={svgWidth - padRight}
                        y2={avgLineY}
                        stroke="#10b981"
                        strokeOpacity="0.55"
                        strokeWidth={1.25}
                        strokeDasharray="6 4"
                      />
                      <text
                        x={svgWidth - padRight}
                        y={Math.max(padTop + 10, avgLineY - 5)}
                        textAnchor="end"
                        className="fill-emerald-600 dark:fill-emerald-400"
                        fontSize="9.5"
                        fontWeight="600"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        TB:{' '}
                        {metricMode === 'UNITS'
                          ? `${avgMetricValue}`
                          : formatCompactVnd(avgMetricValue)}
                      </text>
                    </g>
                  )}

                  {/* Bars */}
                  {chartDishes.map((dish, idx) => {
                    const slotW = plotW / chartDishes.length;
                    const barW = Math.min(44, Math.max(22, slotW * 0.56));
                    const cx = padLeft + slotW * idx + slotW / 2;
                    const x = cx - barW / 2;
                    const rawVal =
                      metricMode === 'UNITS' ? dish.unitsSold : dish.revenue;
                    const barH =
                      rawVal > 0
                        ? Math.max(6, (rawVal / maxValue) * plotH)
                        : 2;
                    const y = padTop + plotH - barH;

                    const isHovered = activeDish?.id === dish.id;
                    const fillId = isHovered
                      ? 'url(#barGradHovered)'
                      : idx === 0
                      ? 'url(#barGradTop1)'
                      : idx < 3
                      ? 'url(#barGradEmerald)'
                      : 'url(#barGradCyan)';

                    const shortLabel =
                      dish.name.length > 13
                        ? `${dish.name.slice(0, 12)}…`
                        : dish.name;

                    return (
                      <g
                        key={dish.id}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredDishId(dish.id)}
                        onClick={() => setHoveredDishId(dish.id)}
                      >
                        {/* Invisible full-column hover target */}
                        <rect
                          x={padLeft + slotW * idx}
                          y={padTop}
                          width={slotW}
                          height={plotH + padBottom}
                          fill="transparent"
                        />

                        {/* Subtle hover column highlight */}
                        {isHovered && (
                          <rect
                            x={x - 4}
                            y={padTop}
                            width={barW + 8}
                            height={plotH}
                            rx={8}
                            className="fill-slate-900/5 dark:fill-slate-50/5"
                          />
                        )}

                        {/* Bar body */}
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={barH}
                          rx={6}
                          fill={fillId}
                          stroke={isHovered ? '#f59e0b' : 'none'}
                          strokeWidth={isHovered ? 1.2 : 0}
                          style={{ transition: 'opacity 150ms ease' }}
                        />

                        {/* Value label above bar */}
                        <text
                          x={cx}
                          y={Math.max(12, y - 6)}
                          textAnchor="middle"
                          className={isHovered ? 'fill-amber-700 dark:fill-amber-200' : 'fill-slate-800 dark:fill-slate-200'}
                          fontSize="10.5"
                          fontWeight="700"
                          fontFamily="ui-monospace, SFMono-Regular, monospace"
                        >
                          {metricMode === 'UNITS'
                            ? dish.unitsSold
                            : formatCompactVnd(dish.revenue)}
                        </text>

                        {/* Rank + Short name on X-axis */}
                        <text
                          x={cx}
                          y={padTop + plotH + 16}
                          textAnchor="middle"
                          className={idx === 0 ? 'fill-amber-600 dark:fill-amber-400' : 'fill-slate-500 dark:fill-slate-400'}
                          fontSize="9.5"
                          fontWeight="700"
                          fontFamily="ui-monospace, SFMono-Regular, monospace"
                        >
                          #{idx + 1}
                        </text>
                        <text
                          x={cx}
                          y={padTop + plotH + 31}
                          textAnchor="middle"
                          className={isHovered ? 'fill-slate-900 dark:fill-white' : 'fill-slate-700 dark:fill-slate-300'}
                          fontSize="10"
                          fontWeight={isHovered ? '700' : '500'}
                        >
                          {shortLabel}
                        </text>
                        <text
                          x={cx}
                          y={padTop + plotH + 45}
                          textAnchor="middle"
                          className="fill-slate-500 dark:fill-slate-500"
                          fontSize="9"
                          fontFamily="ui-monospace, SFMono-Regular, monospace"
                        >
                          {dish.code}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </>
          ) : (
            /* Horizontal Bar Leaderboard View */
            <div className="space-y-2.5 max-h-[370px] overflow-y-auto custom-scrollbar pr-1">
              {chartDishes.map((dish, idx) => {
                const rawVal =
                  metricMode === 'UNITS' ? dish.unitsSold : dish.revenue;
                const pctOfTop =
                  maxValue > 0 ? Math.min(100, Math.round((rawVal / maxValue) * 100)) : 0;
                const barGradient =
                  idx === 0
                    ? 'from-amber-400 to-amber-500'
                    : idx < 3
                    ? 'from-emerald-400 to-teal-500'
                    : 'from-cyan-400 to-sky-500';

                return (
                  <div
                    key={dish.id}
                    onMouseEnter={() => setHoveredDishId(dish.id)}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/75 border border-slate-200 dark:border-slate-800/90 hover:border-slate-300 dark:hover:border-slate-700 transition-colors space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 text-center font-mono text-[11px] font-bold text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                          {dish.imageUrl ? (
                            <img
                              src={dish.imageUrl}
                              alt={dish.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white text-xs truncate">
                            {dish.name}
                          </div>
                          <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                            {dish.categoryLabel} · {formatFullVnd(dish.price)}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono font-extrabold text-xs tabular-nums text-amber-700 dark:text-amber-300">
                          {metricMode === 'UNITS'
                            ? `${dish.unitsSold} đã bán`
                            : formatFullVnd(dish.revenue)}
                        </div>
                        <div className="text-[10px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {metricMode === 'UNITS'
                            ? formatFullVnd(dish.revenue)
                            : `${dish.unitsSold} phần`}
                        </div>
                      </div>
                    </div>

                    <div className="h-2 rounded-full bg-white dark:bg-slate-900 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${barGradient}`}
                        style={{ width: `${Math.max(3, pctOfTop)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Category Breakdown Donut + Top 3 Spotlight */}
        <div className="xl:col-span-4 border-t xl:border-t-0 xl:border-l border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between gap-5 bg-slate-50 dark:bg-slate-950/35">
          {/* Category Donut */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                <span>Tỷ Trọng Theo Nhóm Món</span>
              </h3>
              <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                {categoryBreakdown.length} nhóm
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative shrink-0" style={{ width: donutSize, height: donutSize }}>
                <svg
                  width={donutSize}
                  height={donutSize}
                  viewBox={`0 0 ${donutSize} ${donutSize}`}
                  className="-rotate-90"
                >
                  <circle
                    cx={donutCenter}
                    cy={donutCenter}
                    r={donutRadius}
                    fill="none"
                    className="stroke-slate-200 dark:stroke-slate-800"
                    strokeWidth={16}
                  />
                  {donutSegments.map((seg) => {
                    const isFocused = hoveredCatId === seg.id;
                    return (
                      <circle
                        key={seg.id}
                        cx={donutCenter}
                        cy={donutCenter}
                        r={donutRadius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isFocused ? 20 : 16}
                        strokeDasharray={seg.strokeDasharray}
                        strokeDashoffset={seg.strokeDashoffset}
                        strokeLinecap="butt"
                        className="cursor-pointer transition-all duration-150"
                        opacity={hoveredCatId && !isFocused ? 0.4 : 1}
                        onMouseEnter={() => setHoveredCatId(seg.id)}
                        onMouseLeave={() => setHoveredCatId(null)}
                        onClick={() =>
                          setCategoryFilter((prev) => (prev === seg.id ? 'ALL' : seg.id))
                        }
                      />
                    );
                  })}
                </svg>

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 truncate max-w-[92px]">
                    {activeCategorySegment
                      ? activeCategorySegment.name
                      : 'Tổng cộng'}
                  </span>
                  <span className="text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {activeCategorySegment
                      ? metricMode === 'UNITS'
                        ? `${activeCategorySegment.units}`
                        : formatCompactVnd(activeCategorySegment.revenue)
                      : metricMode === 'UNITS'
                      ? `${allDishStats.reduce((s, d) => s + d.unitsSold, 0)}`
                      : formatCompactVnd(
                          allDishStats.reduce((s, d) => s + d.revenue, 0)
                        )}
                  </span>
                </div>
              </div>

              <div className="flex-1 min-w-0 space-y-1.5">
                {categoryBreakdown.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onMouseEnter={() => setHoveredCatId(cat.id)}
                    onMouseLeave={() => setHoveredCatId(null)}
                    onClick={() =>
                      setCategoryFilter((prev) => (prev === cat.id ? 'ALL' : cat.id))
                    }
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-left text-[11px] transition-colors cursor-pointer ${
                      categoryFilter === cat.id
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate font-medium">{cat.name}</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                      {cat.pct}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Top 3 Bestsellers List */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Top 3 Món Bán Chạy Nhất</span>
            </h3>
            <div className="space-y-2">
              {allDishStats.slice(0, 3).map((dish, idx) => (
                <div
                  key={dish.id}
                  onMouseEnter={() => {
                    setCategoryFilter('ALL');
                    setHoveredDishId(dish.id);
                  }}
                  className="flex items-center justify-between gap-2.5 py-1.5 border-b border-slate-200 dark:border-slate-800/70 last:border-b-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-md font-mono text-[10px] font-bold flex items-center justify-center shrink-0 ${
                        idx === 0
                          ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                          : idx === 1
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : 'bg-cyan-500/20 text-sky-700 dark:text-cyan-300'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                      {dish.imageUrl ? (
                        <img
                          src={dish.imageUrl}
                          alt={dish.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {dish.name}
                      </div>
                      <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                        {dish.categoryLabel} · {formatFullVnd(dish.revenue)}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-xs tabular-nums text-amber-700 dark:text-amber-300 shrink-0">
                    {dish.unitsSold} bán
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
