import React, { useMemo, useState } from 'react';
import {
  ChefHat,
  Coffee,
  CheckCircle2,
  Clock,
  Users,
  Plus,
  XCircle,
  Utensils,
  Trash2,
  Receipt,
  QrCode,
  Volume2,
  VolumeX,
  UserCog,
  X,
  BellRing,
  Share2,
} from 'lucide-react';
import { useNewOrderAudioAlert } from '../../lib/newOrderAudioAlert';
import {
  FnbOrderRecord,
  FnbOrderStatus,
  FnbStaffCallRecord,
  FnbTableRecord,
  FnbTableStatus,
  FnbTableZone,
  ShareDiscountConfig,
  StaffRecord,
  TableStaffAssignmentMap,
} from '../../types';
import { FnbBankConfig } from '../../lib/vietQr';
import { useSyncedShareDiscountConfig } from '../../lib/shareDiscount';
import { FnbPaymentModal } from './FnbPaymentModal';
import { FnbReceiptModal } from './FnbReceiptModal';
import { TableQrModal } from './TableQrModal';
import {
  AdminAddTableModal,
  AdminAssignTableStaffModal,
  AdminShareDiscountModal,
} from './AdminFnbModals';
import { StaffCallAlertBanner } from './StaffCallAlertBanner';

interface RestaurantPosKitchenTabProps {
  tables: FnbTableRecord[];
  orders: FnbOrderRecord[];
  staffCalls?: FnbStaffCallRecord[];
  staffList?: StaffRecord[];
  isAdmin?: boolean;
  cashierName?: string;
  bankConfig?: FnbBankConfig;
  onUpdateBankConfig?: (cfg: FnbBankConfig) => void;
  shareDiscountConfig?: ShareDiscountConfig;
  onUpdateShareDiscountConfig?: (cfg: ShareDiscountConfig) => void;
  onApplyOrderShareDiscount?: (
    orderId: string,
    nextTotalDiscount: number,
    platform?: string
  ) => void;
  onAddTable?: (table: FnbTableRecord) => void;
  onDeleteTable?: (tableId: string) => void;
  onUpdateTableStaffAssignments?: (updates: TableStaffAssignmentMap) => void;
  onResolveStaffCall?: (callId: string, nextStatus: 'ACKNOWLEDGED' | 'DONE') => void;
  onUpdateTableStatus: (tableId: string, status: FnbTableStatus, guestCount?: number) => void;
  onUpdateOrderStatus: (orderId: string, status: FnbOrderStatus) => void;
  onSettleOrder: (
    orderId: string,
    paymentMethod: 'CASH' | 'VIETQR' | 'CARD',
    discount?: number,
    meta?: {
      cashTendered?: number;
      changeAmount?: number;
      transferRef?: string;
      bankShortName?: string;
      accountNumber?: string;
      cashierName?: string;
    }
  ) => void;
  onOpenMenuForTable: (tableId: string) => void;
}

const TABLE_STATUS_STYLE: Record<
  FnbTableStatus,
  { label: string; cardClass: string; badgeClass: string }
> = {
  AVAILABLE: {
    label: 'Trống · Chờ khách',
    cardClass: 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 hover:border-emerald-500/40',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  OCCUPIED: {
    label: 'Đang phục vụ',
    cardClass: 'border-amber-500/50 bg-amber-50 dark:bg-amber-950/20 hover:border-amber-400',
    badgeClass: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40',
  },
  RESERVED: {
    label: 'Đã đặt trước',
    cardClass: 'border-cyan-500/40 bg-cyan-50 dark:bg-cyan-950/15 hover:border-cyan-400',
    badgeClass: 'bg-cyan-500/15 text-sky-700 dark:text-cyan-300 border-cyan-500/35',
  },
  PAYING: {
    label: 'Chờ thanh toán',
    cardClass: 'border-purple-500/50 bg-purple-50 dark:bg-purple-950/20 hover:border-purple-400',
    badgeClass: 'bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/40',
  },
};

const ORDER_BADGE: Record<FnbOrderStatus, { label: string; className: string }> = {
  PENDING: {
    label: 'Chờ nhận',
    className: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40',
  },
  PREPARING: {
    label: 'Đang làm',
    className: 'bg-cyan-500/20 text-sky-700 dark:text-cyan-300 border-cyan-500/40',
  },
  READY: {
    label: 'Sẵn sàng',
    className: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
  },
  SERVED: {
    label: 'Đã lên bàn',
    className: 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/40',
  },
  PAID: {
    label: 'Đã thu tiền',
    className: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
  },
  CANCELLED: {
    label: 'Đã hủy',
    className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35',
  },
};

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

export const RestaurantPosKitchenTab: React.FC<RestaurantPosKitchenTabProps> = ({
  tables,
  orders,
  staffCalls = [],
  staffList = [],
  isAdmin = false,
  cashierName,
  bankConfig,
  onUpdateBankConfig,
  shareDiscountConfig,
  onUpdateShareDiscountConfig,
  onApplyOrderShareDiscount,
  onAddTable,
  onDeleteTable,
  onUpdateTableStaffAssignments,
  onResolveStaffCall,
  onUpdateTableStatus,
  onUpdateOrderStatus,
  onSettleOrder,
  onOpenMenuForTable,
}) => {
  const activeShareConfig = useSyncedShareDiscountConfig(shareDiscountConfig);
  const [zoneFilter, setZoneFilter] = useState<'ALL' | FnbTableZone>('ALL');
  const [selectedTableId, setSelectedTableId] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | FnbOrderStatus | 'ALL'>('ACTIVE');
  const [checkoutOrder, setCheckoutOrder] = useState<FnbOrderRecord | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<FnbOrderRecord | null>(null);
  const [qrModalTable, setQrModalTable] = useState<FnbTableRecord | null>(null);
  const [showAddTableModal, setShowAddTableModal] = useState(false);
  const [showAssignStaffModal, setShowAssignStaffModal] = useState(false);
  const [showShareDiscountModal, setShowShareDiscountModal] = useState(false);
  const [editingStaffTableId, setEditingStaffTableId] = useState<string | null>(null);

  const {
    pendingOrders: pendingNewOrders,
    unacknowledgedCount,
    isSpeaking,
    audioNeedsInteraction,
    isOrderAcknowledged,
    confirmAndMuteAll,
    confirmAndMuteOrder,
    replayAnnouncement,
  } = useNewOrderAudioAlert(orders, true);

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

  const handleConfirmPayment = (
    method: 'CASH' | 'VIETQR',
    discount: number,
    meta?: {
      cashTendered?: number;
      changeAmount?: number;
      transferRef?: string;
      bankShortName?: string;
      accountNumber?: string;
      cashierName?: string;
    }
  ) => {
    if (!checkoutOrder) return;
    onSettleOrder(checkoutOrder.id, method, Math.max(0, discount), {
      ...meta,
      cashierName: meta?.cashierName || cashierName,
    });
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-6 text-xs">
      {/* Header & Metrics */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ChefHat className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>QUẢN LÝ BÀN, QUẦY BAR &amp; BẾP (POS / KDS)</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Theo dõi sơ đồ bàn, điều phối đơn pha chế trà/cafe &amp; bếp theo thời gian thực và thu ngân thanh toán.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] text-slate-600 dark:text-slate-400 uppercase">Bàn đang phục vụ</div>
            <div className="text-base font-bold text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
              {metrics.occupied} / {tables.length - 1}
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] text-slate-600 dark:text-slate-400 uppercase">Đơn bếp / bar chờ</div>
            <div className="text-base font-bold text-sky-700 dark:text-cyan-300 tabular-nums mt-0.5">
              {metrics.activeCount} đơn
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] text-slate-600 dark:text-slate-400 uppercase">Chưa thanh toán</div>
            <div className="text-base font-bold text-purple-700 dark:text-purple-300 tabular-nums mt-0.5">
              {formatVnd(metrics.pendingRevenue)}
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] text-slate-600 dark:text-slate-400 uppercase">Đã thu trong ngày</div>
            <div className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
              {formatVnd(metrics.paidRevenue)}
            </div>
          </div>
        </div>
      </div>

      {/* Prominent Real-time Table Staff Call Alert Banner */}
      <StaffCallAlertBanner
        staffCalls={staffCalls}
        contextLabel="BẾP & QUẦY BAR"
        onResolveCall={onResolveStaffCall}
      />

      {/* Prominent Real-time New Pending Orders Alert Banner */}
      {pendingNewOrders.length > 0 && (
        <div
          className={`rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 p-1 shadow-2xl ${
            unacknowledgedCount > 0 ? 'animate-pulse' : ''
          }`}
        >
          <div className="bg-slate-50 dark:bg-slate-950 rounded-[15px] p-4 text-slate-900 dark:text-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap border-b border-amber-500/30 pb-2">
              <div className="flex items-center gap-2">
                <div
                  className={`w-3 h-3 rounded-full ${
                    unacknowledgedCount > 0 ? 'bg-rose-500 animate-ping' : 'bg-emerald-400'
                  }`}
                />
                <h3 className="text-sm font-extrabold text-amber-700 dark:text-amber-300 uppercase tracking-wider flex items-center gap-2">
                  <ChefHat className="w-4 h-4 text-amber-400" />
                  <span>
                    CÓ {pendingNewOrders.length} ĐƠN HÀNG MỚI CHỜ XỬ LÝ (BẾP &amp; QUẢN LÝ)
                  </span>
                </h3>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {unacknowledgedCount > 0 ? (
                  <button
                    type="button"
                    onClick={confirmAndMuteAll}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-950/50 cursor-pointer whitespace-nowrap active:scale-95 transition-all"
                  >
                    <VolumeX className="w-4 h-4 shrink-0" />
                    <span>Xác nhận &amp; Tắt âm thanh</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2.5 py-1 rounded-full border border-emerald-500/35">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Đã xác nhận tắt âm thanh</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={replayAnnouncement}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                    isSpeaking
                      ? 'bg-cyan-500/20 border-cyan-400 text-sky-800 dark:text-cyan-200'
                      : 'bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border-slate-300 dark:border-slate-700 text-amber-800 dark:text-amber-200'
                  }`}
                  title="Phát lại giọng đọc nội dung đơn mới"
                >
                  <Volume2 className={`w-3.5 h-3.5 ${isSpeaking ? 'animate-bounce text-sky-700 dark:text-cyan-300' : ''}`} />
                  <span>
                    {audioNeedsInteraction
                      ? 'Nhấn để bật loa đọc đơn'
                      : isSpeaking
                      ? 'Đang đọc đơn...'
                      : 'Đọc lại đơn'}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {pendingNewOrders.map((ord) => {
                const isAck = isOrderAcknowledged(ord.id);
                return (
                  <div
                    key={ord.id}
                    className={`p-3 rounded-xl bg-white dark:bg-slate-900 border-2 shadow-lg space-y-2 text-xs flex flex-col justify-between ${
                      isAck ? 'border-slate-300 dark:border-slate-700' : 'border-amber-500/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-xs">
                          {ord.tableName}
                        </span>
                        <div className="text-[11px] font-mono text-slate-700 dark:text-slate-300 mt-1">
                          {ord.orderNumber} · {ord.createdAt}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-amber-700 dark:text-amber-300 text-sm">
                        {formatVnd(ord.total)}
                      </span>
                    </div>

                    <div className="space-y-1 py-1 border-t border-slate-200 dark:border-slate-800">
                      {ord.items.map((item) => (
                        <div key={item.id} className="flex justify-between gap-2 text-slate-800 dark:text-slate-200">
                          <span className="font-bold text-sky-700 dark:text-cyan-300">
                            {item.quantity}x {item.name} {item.size ? `(${item.size})` : ''}
                          </span>
                          <span className="font-mono text-slate-600 dark:text-slate-400">
                            {formatVnd(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      ))}
                      {ord.note && (
                        <div className="text-[11px] text-amber-700 dark:text-amber-300 italic">
                          Ghi chú: {ord.note}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          confirmAndMuteOrder(ord.id);
                          onUpdateOrderStatus(ord.id, 'PREPARING');
                        }}
                        className="flex-1 py-1.5 px-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shadow"
                      >
                        <ChefHat className="w-3.5 h-3.5" />
                        <span>Nhận &amp; Pha/Nấu</span>
                      </button>
                      {!isAck && (
                        <button
                          type="button"
                          onClick={() => confirmAndMuteOrder(ord.id)}
                          className="py-1.5 px-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-800 dark:text-emerald-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          title="Xác nhận đã nghe đơn này và tắt chuông"
                        >
                          <VolumeX className="w-3.5 h-3.5" />
                          <span>Tắt âm</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setReceiptOrder(ord)}
                        className="py-1.5 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap border border-slate-300 dark:border-slate-700"
                      >
                        <Receipt className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                        <span>Hóa đơn</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Main Layout: Left Table Map (5 cols) | Right KDS & POS Orders (7 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Floor Map */}
        <section className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Utensils className="w-4 h-4 text-amber-400" />
              <span>Sơ Đồ Bàn &amp; Khu Vực</span>
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {isAdmin && onAddTable && (
                <button
                  type="button"
                  onClick={() => setShowAddTableModal(true)}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm Bàn</span>
                </button>
              )}
              {isAdmin && onUpdateTableStaffAssignments && (
                <button
                  type="button"
                  onClick={() => setShowAssignStaffModal(true)}
                  className="px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500 hover:text-white border border-indigo-400/50 text-indigo-800 dark:text-indigo-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  title="Cấu hình nhân viên phụ trách theo bàn"
                >
                  <UserCog className="w-3.5 h-3.5" />
                  <span>Phân Công NV</span>
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowShareDiscountModal(true)}
                  className="px-2.5 py-1 rounded-lg bg-pink-500/20 hover:bg-pink-500 hover:text-slate-950 border border-pink-400/50 text-pink-800 dark:text-pink-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  title="Cấu hình giảm giá hóa đơn khi khách chia sẻ lên Mạng Xã Hội"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>
                    Chia Sẻ Giảm Giá (
                    {activeShareConfig.enabled && activeShareConfig.discountPerShare > 0
                      ? `-${(activeShareConfig.discountPerShare / 1000).toLocaleString('vi-VN')}k`
                      : 'Tắt'}
                    )
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedTableId('ALL')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  selectedTableId === 'ALL'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Xem tất cả đơn
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'SÂN VƯỜN', 'MÁY LẠNH', 'QUẦY BAR', 'MANG VỀ'] as const).map((zone) => (
              <button
                key={zone}
                type="button"
                onClick={() => setZoneFilter(zone)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                  zoneFilter === zone
                    ? 'bg-amber-500/20 border-amber-400 text-amber-800 dark:text-amber-200'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {zone === 'ALL' ? 'Tất cả khu' : zone}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3 gap-2.5">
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
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 overflow-hidden min-w-0 ${
                    style.cardClass
                  } ${isSelected ? 'ring-2 ring-cyan-400' : ''}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-1.5 min-w-0">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{table.name}</div>
                        <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">{table.zone}</div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold whitespace-nowrap ${style.badgeClass}`}>
                          {style.label}
                        </span>
                        {(() => {
                          const activeCall = staffCalls.find(
                            (c) => c.tableId === table.id && c.status === 'PENDING'
                          );
                          return activeCall ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onResolveStaffCall?.(activeCall.id, 'DONE');
                              }}
                              className="px-1.5 py-0.5 rounded-full bg-cyan-400 text-slate-950 text-[9px] font-black inline-flex items-center gap-1 animate-pulse cursor-pointer"
                              title="Xác nhận đã ra phục vụ bàn này"
                            >
                              <BellRing className="w-2.5 h-2.5" />
                              <span>Đang gọi NV</span>
                            </button>
                          ) : null;
                        })()}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-300 gap-1">
                      <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 shrink-0">
                        <Users className="w-3 h-3" />
                        {table.seats > 0 ? `${table.seats} chỗ` : 'Takeaway'}
                      </span>
                      {tableTotal > 0 && (
                        <span className="font-mono font-bold text-amber-700 dark:text-amber-300 tabular-nums truncate">
                          {formatVnd(tableTotal)}
                        </span>
                      )}
                    </div>

                    {(() => {
                      const matchedStaff = table.assignedStaffId
                        ? staffList.find((s) => s.employeeId === table.assignedStaffId)
                        : undefined;
                      const staffLabel = matchedStaff?.fullName || table.assignedStaffName;
                      return (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-1.5 text-[10.5px]">
                            <span
                              className={`truncate ${
                                staffLabel ? 'text-sky-700 dark:text-cyan-300 font-semibold' : 'text-slate-500'
                              }`}
                            >
                              {staffLabel
                                ? `Phụ trách: ${staffLabel}${
                                    matchedStaff ? ` (${matchedStaff.employeeId})` : ''
                                  }`
                                : 'Chưa phân công NV'}
                            </span>
                            {isAdmin && onUpdateTableStaffAssignments && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingStaffTableId((prev) =>
                                    prev === table.id ? null : table.id
                                  );
                                }}
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                                  editingStaffTableId === table.id
                                    ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                                    : 'bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border-slate-300 dark:border-slate-700 text-sky-700 dark:text-cyan-300'
                                }`}
                                title="Đổi nhân viên phụ trách bàn này"
                              >
                                <UserCog className="w-3 h-3" />
                                <span>{staffLabel ? 'Đổi NV' : 'Gán NV'}</span>
                              </button>
                            )}
                          </div>

                          {isAdmin &&
                            onUpdateTableStaffAssignments &&
                            editingStaffTableId === table.id && (
                              <div
                                className="flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <select
                                  value={table.assignedStaffId || ''}
                                  onChange={(e) => {
                                    const pickedId = e.target.value;
                                    const picked = staffList.find(
                                      (s) => s.employeeId === pickedId
                                    );
                                    onUpdateTableStaffAssignments({
                                      [table.id]: picked
                                        ? {
                                            staffId: picked.employeeId,
                                            staffName: picked.fullName,
                                          }
                                        : null,
                                    });
                                    setEditingStaffTableId(null);
                                  }}
                                  className="flex-1 min-w-0 rounded-lg bg-white dark:bg-slate-900 border border-cyan-500/50 px-2 py-1 text-[10.5px] text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400 cursor-pointer"
                                >
                                  <option value="">-- Chưa phân công --</option>
                                  {staffList.map((s) => (
                                    <option key={s.employeeId} value={s.employeeId}>
                                      {s.fullName} ({s.employeeId})
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => setEditingStaffTableId(null)}
                                  className="p-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                                  title="Đóng"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-200 dark:border-slate-800/70">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenMenuForTable(table.id);
                      }}
                      className="flex-1 min-w-[66px] py-1.5 px-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-amber-500 hover:text-slate-950 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3 shrink-0" />
                      <span>Gọi món</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const latestOrd = tableOrders[0] || {
                          id: `ord-mock-${table.id}`,
                          orderNumber: 'HD-00',
                          tableId: table.id,
                          tableName: table.name,
                          items: [],
                          subtotal: 0,
                          discount: 0,
                          total: 0,
                          status: 'PENDING',
                          createdAt: new Date().toLocaleString('vi-VN'),
                        };
                        setReceiptOrder(latestOrd);
                      }}
                      className="flex-1 min-w-[66px] py-1.5 px-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-cyan-600 hover:text-white border border-slate-300 dark:border-slate-700 text-sky-700 dark:text-cyan-300 text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      title="Xem Hóa Đơn Bàn"
                    >
                      <Receipt className="w-3 h-3 shrink-0" />
                      <span>Hóa đơn</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setQrModalTable(table);
                      }}
                      className="flex-1 min-w-[66px] py-1.5 px-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-cyan-500 hover:text-slate-950 border border-slate-300 dark:border-slate-700 text-sky-800 dark:text-cyan-200 text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      title="In Mã QR Bàn (Vui lòng quét mã để chọn món)"
                    >
                      <QrCode className="w-3 h-3 shrink-0" />
                      <span>In QR</span>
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
                        className="py-1.5 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        title={table.status === 'RESERVED' ? 'Hủy đặt trước' : 'Đánh dấu đặt trước'}
                      >
                        {table.status === 'RESERVED' ? 'Mở bàn' : 'Đặt'}
                      </button>
                    )}

                    {isAdmin && onDeleteTable && table.createdByAdmin && tableOrders.length === 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteTable(table.id);
                        }}
                        className="p-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-slate-200 dark:border-slate-800 hover:border-rose-500/40 text-slate-600 dark:text-slate-400 hover:text-rose-300 cursor-pointer shrink-0"
                        title="Xóa bàn do Admin tạo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Kitchen / Bar Display Queue & POS Checkout */}
        <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Coffee className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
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
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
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
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800/80">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono font-bold text-slate-900 dark:text-white text-sm">
                          {ord.orderNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-amber-700 dark:text-amber-300 font-bold text-[11px]">
                          {ord.tableName}
                        </span>
                        {(() => {
                          const tbl = tables.find((t) => t.id === ord.tableId);
                          const staffName = ord.assignedStaffName || tbl?.assignedStaffName;
                          return staffName ? (
                            <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/35 text-sky-800 dark:text-cyan-200 font-semibold text-[10.5px]">
                              NV: {staffName}
                            </span>
                          ) : null;
                        })()}
                        {ord.customerName && (
                          <span className="text-slate-700 dark:text-slate-300 font-medium">{ord.customerName}</span>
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
                            <span className="font-bold text-sky-700 dark:text-cyan-300 font-mono mr-2">
                              {item.quantity}x
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">{item.name}</span>
                            {(item.size || item.sugar || item.ice) && (
                              <span className="text-[11px] text-slate-600 dark:text-slate-400 ml-2">
                                ({[item.size && `Size ${item.size}`, item.sugar && `Đường ${item.sugar}`, item.ice].filter(Boolean).join(' · ')})
                              </span>
                            )}
                            {item.toppings && item.toppings.length > 0 && (
                              <div className="text-[11px] text-amber-300/90 pl-6">
                                + Topping:{' '}
                                {item.toppings
                                  .map((t) =>
                                    t.price > 0 ? `${t.name} (+${formatVnd(t.price)})` : t.name
                                  )
                                  .join(', ')}
                              </div>
                            )}
                            {item.note && (
                              <div className="text-[11px] text-cyan-300/90 italic pl-6">
                                Ghi chú: {item.note}
                              </div>
                            )}
                          </div>
                          <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                            {formatVnd(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {ord.note && (
                      <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-800 dark:text-amber-200">
                        Ghi chú đơn: {ord.note}
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/80">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="text-xs">
                          <span className="text-slate-600 dark:text-slate-400 mr-2">Tổng cộng:</span>
                          <span className="text-sm font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
                            {formatVnd(ord.total)}
                          </span>
                          {ord.discount > 0 && (
                            <span className="ml-2 text-[11px] text-pink-700 dark:text-pink-300 font-semibold">
                              (Đã giảm -{formatVnd(ord.discount)}
                              {ord.shareCount ? ` · ${ord.shareCount}x MXH` : ''})
                            </span>
                          )}
                          {ord.paymentMethod && ord.status === 'PAID' && (
                            <span className="ml-2 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                              ({ord.paymentMethod})
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setReceiptOrder(ord)}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-cyan-600 hover:text-white border border-slate-300 dark:border-slate-700 text-sky-700 dark:text-cyan-300 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>{ord.status === 'PAID' ? 'Xem Hóa Đơn Lưu' : 'Hóa Đơn'}</span>
                        </button>
                      </div>

                    {ord.status === 'PAID' && (
                      <div className="w-full pt-2 mt-1 border-t border-slate-200 dark:border-slate-800/70 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 font-bold">
                          Đã nhận đủ · Đã lưu đầy đủ
                        </span>
                        {typeof ord.cashTendered === 'number' && (
                          <span>
                            Khách đưa: <strong className="font-mono text-slate-900 dark:text-white">{formatVnd(ord.cashTendered)}</strong>
                          </span>
                        )}
                        {typeof ord.changeAmount === 'number' && (
                          <span>
                            Tiền thừa: <strong className="font-mono text-emerald-700 dark:text-emerald-300">{formatVnd(ord.changeAmount)}</strong>
                          </span>
                        )}
                        {ord.cashierName && (
                          <span>
                            Thu ngân: <strong className="text-sky-800 dark:text-cyan-200">{ord.cashierName}</strong>
                          </span>
                        )}
                        {ord.transferRef && (
                          <span>
                            Mã GD: <strong className="font-mono text-sky-700 dark:text-cyan-300">{ord.transferRef}</strong>
                          </span>
                        )}
                        {ord.paidAt && (
                          <span className="text-slate-600 dark:text-slate-400">Giờ TT: {ord.paidAt}</span>
                        )}
                      </div>
                    )}

                      {ord.status !== 'PAID' && ord.status !== 'CANCELLED' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {ord.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => {
                                confirmAndMuteOrder(ord.id);
                                onUpdateOrderStatus(ord.id, 'PREPARING');
                              }}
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
                            }}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Thanh Toán</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(ord.id, 'CANCELLED')}
                            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-rose-100 dark:hover:bg-rose-950/60 border border-slate-200 dark:border-slate-800 hover:border-rose-500/40 text-slate-600 dark:text-slate-400 hover:text-rose-300 cursor-pointer"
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

      {/* POS Checkout Modal with Cash & Bank Transfer VietQR */}
      {checkoutOrder && (
        <FnbPaymentModal
          isOpen={Boolean(checkoutOrder)}
          title={`Thanh Toán · ${checkoutOrder.orderNumber}`}
          subtitle={`${checkoutOrder.tableName}${
            checkoutOrder.assignedStaffName ||
            tables.find((t) => t.id === checkoutOrder.tableId)?.assignedStaffName
              ? ` · NV: ${
                  checkoutOrder.assignedStaffName ||
                  tables.find((t) => t.id === checkoutOrder.tableId)?.assignedStaffName
                }`
              : ''
          }${checkoutOrder.customerName ? ` · ${checkoutOrder.customerName}` : ''}`}
          invoiceNumber={checkoutOrder.orderNumber}
          tableName={checkoutOrder.tableName}
          customerName={checkoutOrder.customerName}
          customerPhone={checkoutOrder.customerPhone}
          cashierName={cashierName}
          items={checkoutOrder.items}
          subtotal={checkoutOrder.subtotal}
          initialDiscount={checkoutOrder.discount || 0}
          transferMemo={`TT ${checkoutOrder.orderNumber} ${checkoutOrder.tableName}`}
          initialMethod="VIETQR"
          bankConfig={bankConfig}
          onUpdateBankConfig={onUpdateBankConfig}
          shareDiscountConfig={activeShareConfig}
          onShareDiscountApplied={(_, nextTotalDiscount, platform) => {
            onApplyOrderShareDiscount?.(checkoutOrder.id, nextTotalDiscount, platform);
            setCheckoutOrder((prev) =>
              prev
                ? {
                    ...prev,
                    discount: nextTotalDiscount,
                    total: Math.max(0, prev.subtotal - nextTotalDiscount),
                  }
                : null
            );
          }}
          canEditBank={isAdmin}
          onClose={() => setCheckoutOrder(null)}
          onConfirmPayment={(method, discount, meta) => handleConfirmPayment(method, discount, meta)}
        />
      )}

      {receiptOrder && (
        <FnbReceiptModal
          isOpen={Boolean(receiptOrder)}
          invoiceNumber={receiptOrder.orderNumber}
          tableName={receiptOrder.tableName}
          customerName={receiptOrder.customerName}
          customerPhone={receiptOrder.customerPhone}
          cashierName={receiptOrder.cashierName || cashierName}
          items={receiptOrder.items}
          subtotal={receiptOrder.subtotal}
          discount={receiptOrder.discount}
          initialCashTendered={receiptOrder.cashTendered}
          isPaid={receiptOrder.status === 'PAID'}
          paidAt={receiptOrder.paidAt || receiptOrder.createdAt}
          paidMethod={receiptOrder.paymentMethod}
          transferRef={receiptOrder.transferRef}
          bankConfig={{
            ...(bankConfig || {
              bankBin: '970422',
              bankShortName: 'MB Bank',
              accountNumber: '0904123456',
              accountName: 'LA VA CA PHE BISTRO',
            }),
            bankShortName: receiptOrder.bankShortName || bankConfig?.bankShortName || 'MB Bank',
            accountNumber: receiptOrder.accountNumber || bankConfig?.accountNumber || '0904123456',
          }}
          shareDiscountConfig={activeShareConfig}
          onApplyShareDiscount={(_, nextTotalDiscount, platform) => {
            onApplyOrderShareDiscount?.(receiptOrder.id, nextTotalDiscount, platform);
            setReceiptOrder((prev) =>
              prev
                ? {
                    ...prev,
                    discount: nextTotalDiscount,
                    total: Math.max(0, prev.subtotal - nextTotalDiscount),
                  }
                : null
            );
          }}
          onConfirmPaidReceipt={
            receiptOrder.status !== 'PAID'
              ? (meta) => {
                  const appliedDiscount = meta.discount ?? (receiptOrder.discount || 0);
                  const net = Math.max(0, receiptOrder.subtotal - appliedDiscount);
                  onSettleOrder(receiptOrder.id, meta.paymentMethod, appliedDiscount, {
                    cashTendered: meta.cashTendered,
                    changeAmount: meta.changeAmount,
                    transferRef: meta.transferRef,
                    bankShortName: bankConfig?.bankShortName,
                    accountNumber: bankConfig?.accountNumber,
                    cashierName,
                  });
                  setReceiptOrder((prev) =>
                    prev
                      ? {
                          ...prev,
                          status: 'PAID',
                          discount: appliedDiscount,
                          total: net,
                          paymentMethod: meta.paymentMethod,
                          cashTendered: meta.cashTendered,
                          changeAmount: meta.changeAmount,
                          transferRef: meta.transferRef,
                          cashierName,
                          paidAt: new Date().toLocaleString('vi-VN'),
                        }
                      : null
                  );
                }
              : undefined
          }
          onClose={() => setReceiptOrder(null)}
        />
      )}

      {qrModalTable && (
        <TableQrModal
          isOpen={Boolean(qrModalTable)}
          table={qrModalTable}
          onClose={() => setQrModalTable(null)}
        />
      )}

      {isAdmin && onAddTable && (
        <AdminAddTableModal
          isOpen={showAddTableModal}
          existingCount={tables.length}
          staffList={staffList}
          onClose={() => setShowAddTableModal(false)}
          onSave={onAddTable}
        />
      )}

      {isAdmin && onUpdateTableStaffAssignments && (
        <AdminAssignTableStaffModal
          isOpen={showAssignStaffModal}
          posTables={tables}
          staffList={staffList}
          defaultTab="POS"
          onClose={() => setShowAssignStaffModal(false)}
          onSaveAssignments={onUpdateTableStaffAssignments}
        />
      )}

      {isAdmin && (
        <AdminShareDiscountModal
          isOpen={showShareDiscountModal}
          config={activeShareConfig}
          onClose={() => setShowShareDiscountModal(false)}
          onSave={(cfg) => onUpdateShareDiscountConfig?.(cfg)}
        />
      )}
    </div>
  );
};
