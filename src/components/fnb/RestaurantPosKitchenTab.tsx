import React, { useMemo, useState } from 'react';
import {
  ChefHat,
  Coffee,
  CreditCard,
  QrCode,
  Banknote,
  CheckCircle2,
  Clock,
  Users,
  Plus,
  XCircle,
  Utensils,
} from 'lucide-react';
import {
  FnbOrderRecord,
  FnbOrderStatus,
  FnbTableRecord,
  FnbTableStatus,
  FnbTableZone,
} from '../../types';

interface RestaurantPosKitchenTabProps {
  tables: FnbTableRecord[];
  orders: FnbOrderRecord[];
  onUpdateTableStatus: (tableId: string, status: FnbTableStatus, guestCount?: number) => void;
  onUpdateOrderStatus: (orderId: string, status: FnbOrderStatus) => void;
  onSettleOrder: (
    orderId: string,
    paymentMethod: 'CASH' | 'VIETQR' | 'CARD',
    discount?: number
  ) => void;
  onOpenMenuForTable: (tableId: string) => void;
}

const TABLE_STATUS_STYLE: Record<
  FnbTableStatus,
  { label: string; cardClass: string; badgeClass: string }
> = {
  AVAILABLE: {
    label: 'Trống',
    cardClass: 'border-slate-800 bg-slate-950/70 hover:border-emerald-500/40',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  OCCUPIED: {
    label: 'Đang phục vụ',
    cardClass: 'border-amber-500/50 bg-amber-950/20 hover:border-amber-400',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  RESERVED: {
    label: 'Đã đặt trước',
    cardClass: 'border-cyan-500/40 bg-cyan-950/15 hover:border-cyan-400',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
  },
  PAYING: {
    label: 'Chờ thanh toán',
    cardClass: 'border-purple-500/50 bg-purple-950/20 hover:border-purple-400',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  },
};

const ORDER_BADGE: Record<FnbOrderStatus, { label: string; className: string }> = {
  PENDING: {
    label: 'Chờ nhận',
    className: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  PREPARING: {
    label: 'Đang làm',
    className: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  },
  READY: {
    label: 'Sẵn sàng',
    className: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  SERVED: {
    label: 'Đã lên bàn',
    className: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  },
  PAID: {
    label: 'Đã thu tiền',
    className: 'bg-slate-800 text-slate-300 border-slate-700',
  },
  CANCELLED: {
    label: 'Đã hủy',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  },
};

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

export const RestaurantPosKitchenTab: React.FC<RestaurantPosKitchenTabProps> = ({
  tables,
  orders,
  onUpdateTableStatus,
  onUpdateOrderStatus,
  onSettleOrder,
  onOpenMenuForTable,
}) => {
  const [zoneFilter, setZoneFilter] = useState<'ALL' | FnbTableZone>('ALL');
  const [selectedTableId, setSelectedTableId] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | FnbOrderStatus | 'ALL'>('ACTIVE');
  const [checkoutOrder, setCheckoutOrder] = useState<FnbOrderRecord | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'VIETQR' | 'CARD'>('VIETQR');
  const [discountAmount, setDiscountAmount] = useState<number>(0);

  const filteredTables = useMemo(() => {
    if (zoneFilter === 'ALL') return tables;
    return tables.filter((t) => t.zone === zoneFilter);
  }, [tables, zoneFilter]);

  const activeOrdersByTable = useMemo(() => {
    const map = new Map<string, FnbOrderRecord[]>();
    orders.forEach((o) => {
      if (o.status === 'PAID' || o.status === 'CANCELLED') return;
      const list = map.get(o.tableId) || [];
      list.push(o);
      map.set(o.tableId, list);
    });
    return map;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      if (selectedTableId !== 'ALL' && ord.tableId !== selectedTableId) return false;
      if (statusFilter === 'ACTIVE') {
        return ord.status !== 'PAID' && ord.status !== 'CANCELLED';
      }
      if (statusFilter !== 'ALL' && ord.status !== statusFilter) return false;
      return true;
    });
  }, [orders, selectedTableId, statusFilter]);

  const metrics = useMemo(() => {
    const occupied = tables.filter((t) => t.status === 'OCCUPIED' || t.status === 'PAYING').length;
    const activeCount = orders.filter((o) => o.status !== 'PAID' && o.status !== 'CANCELLED').length;
    const paidRevenue = orders
      .filter((o) => o.status === 'PAID')
      .reduce((s, o) => s + o.total, 0);
    const pendingRevenue = orders
      .filter((o) => o.status !== 'PAID' && o.status !== 'CANCELLED')
      .reduce((s, o) => s + o.total, 0);
    return { occupied, activeCount, paidRevenue, pendingRevenue };
  }, [tables, orders]);

  const handleConfirmPayment = () => {
    if (!checkoutOrder) return;
    onSettleOrder(checkoutOrder.id, paymentMethod, Math.max(0, discountAmount));
    setCheckoutOrder(null);
    setDiscountAmount(0);
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-6 text-xs">
      {/* Header & Metrics */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
            <ChefHat className="w-5 h-5 text-emerald-400" />
            <span>QUẢN LÝ BÀN, QUẦY BAR &amp; BẾP (POS / KDS)</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Theo dõi sơ đồ bàn, điều phối đơn pha chế trà/cafe &amp; bếp theo thời gian thực và thu ngân thanh toán.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Bàn đang phục vụ</div>
            <div className="text-base font-bold text-amber-300 tabular-nums mt-0.5">
              {metrics.occupied} / {tables.length - 1}
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Đơn bếp / bar chờ</div>
            <div className="text-base font-bold text-cyan-300 tabular-nums mt-0.5">
              {metrics.activeCount} đơn
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Chưa thanh toán</div>
            <div className="text-base font-bold text-purple-300 tabular-nums mt-0.5">
              {formatVnd(metrics.pendingRevenue)}
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Đã thu trong ngày</div>
            <div className="text-base font-bold text-emerald-400 tabular-nums mt-0.5">
              {formatVnd(metrics.paidRevenue)}
            </div>
          </div>
        </div>
      </div>

      {/* Main Layout: Left Table Map (5 cols) | Right KDS & POS Orders (7 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Floor Map */}
        <section className="xl:col-span-5 rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Utensils className="w-4 h-4 text-amber-400" />
              <span>Sơ Đồ Bàn &amp; Khu Vực</span>
            </h2>
            <button
              type="button"
              onClick={() => setSelectedTableId('ALL')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                selectedTableId === 'ALL'
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-950 border border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              Xem tất cả đơn
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'SÂN VƯỜN', 'MÁY LẠNH', 'QUẦY BAR', 'MANG VỀ'] as const).map((zone) => (
              <button
                key={zone}
                type="button"
                onClick={() => setZoneFilter(zone)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                  zoneFilter === zone
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {zone === 'ALL' ? 'Tất cả khu' : zone}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {filteredTables.map((table) => {
              const tableOrders = activeOrdersByTable.get(table.id) || [];
              const tableTotal = tableOrders.reduce((s, o) => s + o.total, 0);
              const style = TABLE_STATUS_STYLE[table.status];
              const isSelected = selectedTableId === table.id;

              return (
                <div
                  key={table.id}
                  onClick={() =>
                    setSelectedTableId((prev) => (prev === table.id ? 'ALL' : table.id))
                  }
                  className={`p-3 rounded-xl border transition-all cursor-pointer space-y-2 ${
                    style.cardClass
                  } ${isSelected ? 'ring-2 ring-cyan-400' : ''}`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <div className="text-xs font-bold text-white">{table.name}</div>
                      <div className="text-[10px] text-slate-400">{table.zone}</div>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${style.badgeClass}`}>
                      {style.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-300">
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Users className="w-3 h-3" />
                      {table.seats > 0 ? `${table.seats} chỗ` : 'Takeaway'}
                    </span>
                    {tableTotal > 0 && (
                      <span className="font-mono font-bold text-amber-300 tabular-nums">
                        {formatVnd(tableTotal)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 pt-1 border-t border-slate-800/70">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenMenuForTable(table.id);
                      }}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-amber-500 hover:text-slate-950 border border-slate-700 text-slate-200 text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Gọi món</span>
                    </button>

                    {table.id !== 'TAKEAWAY' && tableOrders.length === 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateTableStatus(
                            table.id,
                            table.status === 'RESERVED' ? 'AVAILABLE' : 'RESERVED'
                          );
                        }}
                        className="py-1.5 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                        title={table.status === 'RESERVED' ? 'Hủy đặt trước' : 'Đánh dấu đặt trước'}
                      >
                        {table.status === 'RESERVED' ? 'Mở bàn' : 'Đặt'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Kitchen / Bar Display Queue & POS Checkout */}
        <section className="xl:col-span-7 rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Coffee className="w-4 h-4 text-cyan-400" />
              <span>
                Hàng Đợi Quầy Bar &amp; Bếp{' '}
                {selectedTableId !== 'ALL' ? `· ${tables.find((t) => t.id === selectedTableId)?.name}` : ''}
              </span>
            </h2>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'ACTIVE', label: 'Đang xử lý' },
                  { id: 'PENDING', label: 'Chờ nhận' },
                  { id: 'PREPARING', label: 'Đang làm' },
                  { id: 'READY', label: 'Sẵn sàng' },
                  { id: 'PAID', label: 'Đã thu tiền' },
                  { id: 'ALL', label: 'Tất cả' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-cyan-600 border-cyan-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredOrders.length === 0 ? (
              <div className="py-12 text-center text-slate-500">
                Không có đơn hàng nào trong trạng thái đang chọn.
              </div>
            ) : (
              filteredOrders.map((ord) => {
                const badge = ORDER_BADGE[ord.status];
                return (
                  <div
                    key={ord.id}
                    className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono font-bold text-white text-sm">
                          {ord.orderNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300 font-bold text-[11px]">
                          {ord.tableName}
                        </span>
                        {ord.customerName && (
                          <span className="text-slate-300 font-medium">{ord.customerName}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {ord.createdAt}
                        </span>
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badge.className}`}>
                          {badge.label}
                        </span>
                      </div>
                    </div>

                    {/* Items list */}
                    <div className="space-y-1.5">
                      {ord.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-3 py-1 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-cyan-300 font-mono mr-2">
                              {item.quantity}x
                            </span>
                            <span className="font-semibold text-slate-100">{item.name}</span>
                            {(item.size || item.sugar || item.ice) && (
                              <span className="text-[11px] text-slate-400 ml-2">
                                ({[item.size && `Size ${item.size}`, item.sugar && `Đường ${item.sugar}`, item.ice].filter(Boolean).join(' · ')})
                              </span>
                            )}
                            {item.toppings && item.toppings.length > 0 && (
                              <div className="text-[11px] text-amber-300/90 pl-6">
                                + {item.toppings.map((t) => t.name).join(', ')}
                              </div>
                            )}
                            {item.note && (
                              <div className="text-[11px] text-cyan-300/90 italic pl-6">
                                Ghi chú: {item.note}
                              </div>
                            )}
                          </div>
                          <span className="font-mono text-slate-300 tabular-nums shrink-0">
                            {formatVnd(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {ord.note && (
                      <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200">
                        Ghi chú đơn: {ord.note}
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                      <div className="text-xs">
                        <span className="text-slate-400 mr-2">Tổng cộng:</span>
                        <span className="text-sm font-extrabold text-amber-300 tabular-nums">
                          {formatVnd(ord.total)}
                        </span>
                        {ord.paymentMethod && ord.status === 'PAID' && (
                          <span className="ml-2 text-[11px] text-emerald-400 font-semibold">
                            ({ord.paymentMethod})
                          </span>
                        )}
                      </div>

                      {ord.status !== 'PAID' && ord.status !== 'CANCELLED' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ord.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => onUpdateOrderStatus(ord.id, 'PREPARING')}
                              className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold cursor-pointer whitespace-nowrap"
                            >
                              Nhận &amp; Pha / Nấu
                            </button>
                          )}
                          {ord.status === 'PREPARING' && (
                            <button
                              type="button"
                              onClick={() => onUpdateOrderStatus(ord.id, 'READY')}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer whitespace-nowrap"
                            >
                              Hoàn Tất Món
                            </button>
                          )}
                          {ord.status === 'READY' && (
                            <button
                              type="button"
                              onClick={() => onUpdateOrderStatus(ord.id, 'SERVED')}
                              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer whitespace-nowrap"
                            >
                              Đã Lên Bàn
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setCheckoutOrder(ord);
                              setDiscountAmount(0);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Thanh Toán</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(ord.id, 'CANCELLED')}
                            className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 cursor-pointer"
                            title="Hủy đơn"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* POS Checkout Modal */}
      {checkoutOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCheckoutOrder(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-500/40 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold text-white">
                  Thanh Toán · {checkoutOrder.orderNumber}
                </h3>
                <p className="text-xs text-slate-400">
                  {checkoutOrder.tableName} · {checkoutOrder.items.length} dòng món
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOrder(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Hình thức thanh toán
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'VIETQR', label: 'Chuyển khoản QR', icon: QrCode },
                      { id: 'CASH', label: 'Tiền mặt', icon: Banknote },
                      { id: 'CARD', label: 'Thẻ POS', icon: CreditCard },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`p-2.5 rounded-xl border text-center space-y-1 cursor-pointer ${
                          paymentMethod === m.id
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4 mx-auto" />
                        <div className="text-[11px] font-bold">{m.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Giảm giá / Voucher (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Tạm tính</span>
                  <span className="font-mono tabular-nums">{formatVnd(checkoutOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Giảm giá</span>
                  <span className="font-mono tabular-nums text-rose-300">
                    -{formatVnd(discountAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-amber-300 pt-1.5 border-t border-slate-800">
                  <span>Khách cần thanh toán</span>
                  <span className="font-mono tabular-nums">
                    {formatVnd(Math.max(0, checkoutOrder.subtotal - discountAmount))}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCheckoutOrder(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-semibold cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={handleConfirmPayment}
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold cursor-pointer"
              >
                Xác Nhận Thu Tiền
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
