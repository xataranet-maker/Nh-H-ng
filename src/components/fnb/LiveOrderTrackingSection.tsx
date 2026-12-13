import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ChefHat,
  CheckCircle2,
  Clock,
  Crosshair,
  Edit3,
  ExternalLink,
  Flame,
  MapPin,
  Navigation,
  PackageCheck,
  Phone,
  PhoneCall,
  Radio,
  Save,
  Search,
  Store,
  Truck,
  User,
  XCircle,
} from 'lucide-react';
import { FnbOrderRecord, FnbStoreLocationConfig } from '../../types';
import {
  buildTelHref,
  getKitchenAcceptanceMeta,
  haversineKm,
  LiveDriverBeacon,
  resolveEffectiveDeliveryStatus,
  sanitizeDialablePhone,
} from '../../lib/liveDeliveryTracking';
import { resolveApiUrl } from '../../lib/apiBase';

interface LiveOrderTrackingSectionProps {
  mode: 'customer' | 'dashboard';
  orders: FnbOrderRecord[];
  storeLocation: FnbStoreLocationConfig;
  globalDriver?: LiveDriverBeacon;
  canUpdateDriverPhone?: boolean;
  canUpdateCustomerPhone?: boolean;
  defaultCustomerLat?: number;
  defaultCustomerLng?: number;
  onUpdateOrderPhones?: (
    orderId: string,
    payload: {
      customerPhone?: string;
      deliveryDriverPhone?: string;
      deliveryDriverName?: string;
    }
  ) => void;
  onUpdateOrderCoords?: (
    orderId: string,
    coords: { customerLat: number; customerLng: number }
  ) => void;
  onOpenDeliveryTab?: () => void;
  onOpenKitchenTab?: () => void;
}

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidLatLng(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    typeof lng === 'number' &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
}

interface LiveOrderMapCanvasProps {
  storeLat: number;
  storeLng: number;
  storeName: string;
  storeAddress: string;
  customerLat?: number;
  customerLng?: number;
  customerName: string;
  customerAddress?: string;
  driverLat?: number;
  driverLng?: number;
  driverName?: string;
  driverUpdatedAt?: string;
  orderId: string;
}

const LiveOrderMapCanvas: React.FC<LiveOrderMapCanvasProps> = ({
  storeLat,
  storeLng,
  storeName,
  storeAddress,
  customerLat,
  customerLng,
  customerName,
  customerAddress,
  driverLat,
  driverLng,
  driverName,
  driverUpdatedAt,
  orderId,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const lastFittedOrderRef = useRef<string>('');
  const [centerTrigger, setCenterTrigger] = useState(0);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [storeLat || 21.0285, storeLng || 105.8542],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const points: Array<[number, number]> = [];

    if (isValidLatLng(storeLat, storeLng)) {
      const storePos: [number, number] = [storeLat, storeLng];
      points.push(storePos);

      const storeIcon = L.divIcon({
        className: 'quynhtea-live-pin',
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        html: `<div style="width:34px;height:34px;border-radius:9999px;background:linear-gradient(135deg,#f59e0b,#d97706);border:2.5px solid #ffffff;box-shadow:0 4px 14px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;color:#0f172a;font-weight:900;font-size:10px;font-family:sans-serif;">CH</div>`,
      });
      L.marker(storePos, { icon: storeIcon })
        .addTo(group)
        .bindPopup(
          `<div style="font-size:12px;line-height:1.4"><strong>${escapeHtml(
            storeName
          )}</strong><br/>${escapeHtml(storeAddress)}</div>`
        );
    }

    const hasCust =
      typeof customerLat === 'number' &&
      Number.isFinite(customerLat) &&
      customerLat >= -90 &&
      customerLat <= 90 &&
      typeof customerLng === 'number' &&
      Number.isFinite(customerLng) &&
      customerLng >= -180 &&
      customerLng <= 180;
    const hasDriver =
      typeof driverLat === 'number' &&
      Number.isFinite(driverLat) &&
      driverLat >= -90 &&
      driverLat <= 90 &&
      typeof driverLng === 'number' &&
      Number.isFinite(driverLng) &&
      driverLng >= -180 &&
      driverLng <= 180;

    if (hasCust && customerLat !== undefined && customerLng !== undefined) {
      const custPos: [number, number] = [customerLat, customerLng];
      points.push(custPos);

      const custIcon = L.divIcon({
        className: 'quynhtea-live-pin',
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        html: `<div style="width:34px;height:34px;border-radius:9999px;background:linear-gradient(135deg,#06b6d4,#0284c7);border:2.5px solid #ffffff;box-shadow:0 4px 14px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;color:#ffffff;font-weight:900;font-size:10px;font-family:sans-serif;">KH</div>`,
      });
      L.marker(custPos, { icon: custIcon })
        .addTo(group)
        .bindPopup(
          `<div style="font-size:12px;line-height:1.4"><strong>Điểm giao: ${escapeHtml(
            customerName
          )}</strong><br/>${escapeHtml(customerAddress || 'Vị trí khách hàng')}</div>`
        );
    }

    if (hasDriver && driverLat !== undefined && driverLng !== undefined) {
      const driverPos: [number, number] = [driverLat, driverLng];
      points.push(driverPos);

      const driverIcon = L.divIcon({
        className: 'quynhtea-live-pin',
        iconSize: [44, 44],
        iconAnchor: [22, 22],
        html: `<div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
          <span class="animate-ping" style="position:absolute;inset:2px;border-radius:9999px;background:rgba(16,185,129,0.45);"></span>
          <div style="position:relative;width:36px;height:36px;border-radius:9999px;background:linear-gradient(135deg,#10b981,#059669);border:3px solid #ffffff;box-shadow:0 6px 20px rgba(16,185,129,0.65);display:flex;align-items:center;justify-content:center;color:#ffffff;font-weight:900;font-size:10px;font-family:sans-serif;">TX</div>
        </div>`,
      });

      L.marker(driverPos, { icon: driverIcon, zIndexOffset: 500 })
        .addTo(group)
        .bindPopup(
          `<div style="font-size:12px;line-height:1.4"><strong>Shipper: ${escapeHtml(
            driverName || 'Giao hàng QUỲNH TEA'
          )}</strong><br/>Vị trí trực tiếp${
            driverUpdatedAt ? ` · ${escapeHtml(driverUpdatedAt)}` : ''
          }</div>`
        );
    }

    if (
      hasDriver &&
      hasCust &&
      driverLat !== undefined &&
      driverLng !== undefined &&
      customerLat !== undefined &&
      customerLng !== undefined
    ) {
      L.polyline(
        [
          [driverLat, driverLng],
          [customerLat, customerLng],
        ],
        {
          color: '#34d399',
          weight: 4.5,
          opacity: 0.92,
          dashArray: '8, 6',
        }
      ).addTo(group);
    }

    if (isValidLatLng(storeLat, storeLng) && hasDriver && driverLat !== undefined && driverLng !== undefined) {
      L.polyline(
        [
          [storeLat, storeLng],
          [driverLat, driverLng],
        ],
        {
          color: '#f59e0b',
          weight: 3,
          opacity: 0.65,
          dashArray: '4, 6',
        }
      ).addTo(group);
    } else if (
      isValidLatLng(storeLat, storeLng) &&
      hasCust &&
      customerLat !== undefined &&
      customerLng !== undefined
    ) {
      L.polyline(
        [
          [storeLat, storeLng],
          [customerLat, customerLng],
        ],
        {
          color: '#22d3ee',
          weight: 3.5,
          opacity: 0.8,
          dashArray: '6, 6',
        }
      ).addTo(group);
    }

    const fitKey = `${orderId}-${centerTrigger}-${hasDriver ? '1' : '0'}-${hasCust ? '1' : '0'}`;
    if (points.length >= 2 && lastFittedOrderRef.current !== fitKey) {
      lastFittedOrderRef.current = fitKey;
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    } else if (points.length === 1 && lastFittedOrderRef.current !== fitKey) {
      lastFittedOrderRef.current = fitKey;
      map.setView(points[0], 15);
    }
    map.invalidateSize();
  }, [
    storeLat,
    storeLng,
    storeName,
    storeAddress,
    customerLat,
    customerLng,
    customerName,
    customerAddress,
    driverLat,
    driverLng,
    driverName,
    driverUpdatedAt,
    orderId,
    centerTrigger,
  ]);

  return (
    <div className="relative w-full h-[260px] sm:h-[320px] rounded-2xl overflow-hidden border border-slate-700/80 bg-slate-950">
      <div ref={containerRef} className="w-full h-full z-0" />
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[400] flex flex-wrap items-center gap-1.5">
        <span className="px-2 py-0.5 rounded-md bg-slate-950/90 border border-amber-400/50 text-[10px] font-bold text-amber-300 shadow">
          CH · Cửa hàng
        </span>
        {isValidLatLng(driverLat, driverLng) && (
          <span className="px-2 py-0.5 rounded-md bg-slate-950/90 border border-emerald-400/60 text-[10px] font-bold text-emerald-300 shadow inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            TX · Đang giao trực tiếp
          </span>
        )}
        {isValidLatLng(customerLat, customerLng) && (
          <span className="px-2 py-0.5 rounded-md bg-slate-950/90 border border-cyan-400/50 text-[10px] font-bold text-cyan-300 shadow">
            KH · Điểm nhận
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={() => setCenterTrigger((c) => c + 1)}
        className="absolute top-2.5 right-2.5 z-[400] px-2.5 py-1.5 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-slate-700 text-[11px] font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer shadow"
        title="Căn giữa toàn bộ vị trí trên bản đồ"
      >
        <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
        <span>Căn giữa</span>
      </button>
    </div>
  );
};

export const LiveOrderTrackingSection: React.FC<LiveOrderTrackingSectionProps> = ({
  mode,
  orders,
  storeLocation,
  globalDriver,
  canUpdateDriverPhone = false,
  canUpdateCustomerPhone = false,
  defaultCustomerLat,
  defaultCustomerLng,
  onUpdateOrderPhones,
  onUpdateOrderCoords,
  onOpenDeliveryTab,
  onOpenKitchenTab,
}) => {
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [filterKind, setFilterKind] = useState<'ACTIVE' | 'DELIVERY' | 'ALL'>(
    mode === 'customer' ? 'ALL' : 'ACTIVE'
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Inline phone editing states
  const [editingDriverPhone, setEditingDriverPhone] = useState(false);
  const [driverPhoneDraft, setDriverPhoneDraft] = useState('');
  const [driverNameDraft, setDriverNameDraft] = useState('');
  const [editingCustomerPhone, setEditingCustomerPhone] = useState(false);
  const [customerPhoneDraft, setCustomerPhoneDraft] = useState('');
  const [phoneNotice, setPhoneNotice] = useState<string | null>(null);
  const geocodedAttemptRef = useRef<Set<string>>(new Set());

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      if (filterKind === 'ACTIVE' && (ord.status === 'PAID' || ord.status === 'CANCELLED')) {
        return false;
      }
      if (
        filterKind === 'DELIVERY' &&
        ord.orderType !== 'DELIVERY' &&
        !(ord.customerAddress && ord.customerAddress.trim())
      ) {
        return false;
      }
      if (!q) return true;
      return (
        ord.orderNumber.toLowerCase().includes(q) ||
        (ord.customerName || '').toLowerCase().includes(q) ||
        (ord.customerPhone || '').toLowerCase().includes(q) ||
        (ord.deliveryDriverName || '').toLowerCase().includes(q) ||
        (ord.deliveryDriverPhone || '').toLowerCase().includes(q) ||
        (ord.customerAddress || '').toLowerCase().includes(q)
      );
    });
  }, [orders, filterKind, searchQuery]);

  const selectedOrder = useMemo(() => {
    if (selectedOrderId) {
      const exact = orders.find((o) => o.id === selectedOrderId);
      if (exact) return exact;
    }
    const activeDelivery = filteredOrders.find(
      (o) =>
        o.orderType === 'DELIVERY' &&
        o.status !== 'PAID' &&
        o.status !== 'CANCELLED'
    );
    return activeDelivery || filteredOrders[0] || orders[0] || null;
  }, [selectedOrderId, filteredOrders, orders]);

  useEffect(() => {
    if (!selectedOrder) return;
    setDriverPhoneDraft(selectedOrder.deliveryDriverPhone || globalDriver?.driverPhone || '');
    setDriverNameDraft(selectedOrder.deliveryDriverName || globalDriver?.driverName || '');
    setCustomerPhoneDraft(selectedOrder.customerPhone || '');
    setEditingDriverPhone(false);
    setEditingCustomerPhone(false);
    setPhoneNotice(null);
  }, [selectedOrder?.id]);

  // Auto-resolve missing customer coordinates if order has address
  useEffect(() => {
    if (!selectedOrder || !onUpdateOrderCoords) return;
    if (isValidLatLng(selectedOrder.customerLat, selectedOrder.customerLng)) return;
    const addr = (selectedOrder.customerAddress || '').trim();
    if (!addr || geocodedAttemptRef.current.has(selectedOrder.id)) return;
    geocodedAttemptRef.current.add(selectedOrder.id);

    void fetch(resolveApiUrl('/api/delivery-route'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'GEOCODE', address: addr }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { success?: boolean; point?: { lat: number; lng: number } } | null) => {
        if (data?.success && data.point && isValidLatLng(data.point.lat, data.point.lng)) {
          onUpdateOrderCoords(selectedOrder.id, {
            customerLat: data.point.lat,
            customerLng: data.point.lng,
          });
        }
      })
      .catch(() => null);
  }, [selectedOrder?.id, selectedOrder?.customerAddress, selectedOrder?.customerLat, selectedOrder?.customerLng, onUpdateOrderCoords]);

  const resolvedCustomerCoords = useMemo(() => {
    if (!selectedOrder) return { lat: undefined, lng: undefined };
    if (isValidLatLng(selectedOrder.customerLat, selectedOrder.customerLng)) {
      return { lat: selectedOrder.customerLat, lng: selectedOrder.customerLng };
    }
    if (mode === 'customer' && isValidLatLng(defaultCustomerLat, defaultCustomerLng)) {
      return { lat: defaultCustomerLat, lng: defaultCustomerLng };
    }
    return { lat: undefined, lng: undefined };
  }, [selectedOrder, mode, defaultCustomerLat, defaultCustomerLng]);

  const resolvedDriverTelemetry = useMemo(() => {
    if (!selectedOrder) return null;
    const effDelivery = resolveEffectiveDeliveryStatus(selectedOrder);
    const hasOrderDriverGps = isValidLatLng(
      selectedOrder.deliveryDriverLat,
      selectedOrder.deliveryDriverLng
    );
    const hasGlobalGps = Boolean(
      globalDriver && isValidLatLng(globalDriver.lat, globalDriver.lng)
    );
    const canUseGlobal =
      hasGlobalGps &&
      effDelivery !== 'CANCELLED' &&
      effDelivery !== 'DELIVERED' &&
      (selectedOrder.orderType === 'DELIVERY' || Boolean(selectedOrder.customerAddress));

    if (hasOrderDriverGps && canUseGlobal && globalDriver) {
      const orderTs = selectedOrder.deliveryDriverUpdatedAtMs || 0;
      if (globalDriver.updatedAtMs > orderTs) {
        return {
          lat: globalDriver.lat,
          lng: globalDriver.lng,
          accuracy: globalDriver.accuracy,
          updatedAt: globalDriver.updatedAt,
          driverName: selectedOrder.deliveryDriverName || globalDriver.driverName,
          driverPhone: selectedOrder.deliveryDriverPhone || globalDriver.driverPhone,
        };
      }
    }

    if (hasOrderDriverGps) {
      return {
        lat: selectedOrder.deliveryDriverLat!,
        lng: selectedOrder.deliveryDriverLng!,
        accuracy: selectedOrder.deliveryDriverAccuracy,
        updatedAt: selectedOrder.deliveryDriverUpdatedAt,
        driverName: selectedOrder.deliveryDriverName || globalDriver?.driverName,
        driverPhone: selectedOrder.deliveryDriverPhone || globalDriver?.driverPhone,
      };
    }

    if (canUseGlobal && globalDriver) {
      return {
        lat: globalDriver.lat,
        lng: globalDriver.lng,
        accuracy: globalDriver.accuracy,
        updatedAt: globalDriver.updatedAt,
        driverName: selectedOrder.deliveryDriverName || globalDriver.driverName,
        driverPhone: selectedOrder.deliveryDriverPhone || globalDriver.driverPhone,
      };
    }

    return null;
  }, [selectedOrder, globalDriver]);

  const remainingDistanceKm = useMemo(() => {
    const custLat = resolvedCustomerCoords.lat;
    const custLng = resolvedCustomerCoords.lng;
    if (
      !resolvedDriverTelemetry ||
      !isValidLatLng(custLat, custLng) ||
      typeof custLat !== 'number' ||
      typeof custLng !== 'number'
    ) {
      return null;
    }
    return Number(
      haversineKm(
        resolvedDriverTelemetry.lat,
        resolvedDriverTelemetry.lng,
        custLat,
        custLng
      ).toFixed(2)
    );
  }, [resolvedDriverTelemetry, resolvedCustomerCoords]);

  const showNotice = (msg: string) => {
    setPhoneNotice(msg);
    window.setTimeout(() => {
      setPhoneNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const handleSaveDriverPhone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !onUpdateOrderPhones) return;
    const cleanPhone = driverPhoneDraft.trim();
    if (cleanPhone && !sanitizeDialablePhone(cleanPhone)) {
      showNotice('Số điện thoại giao hàng chưa hợp lệ (cần ít nhất 6 chữ số).');
      return;
    }
    onUpdateOrderPhones(selectedOrder.id, {
      deliveryDriverPhone: cleanPhone,
      deliveryDriverName: driverNameDraft.trim() || undefined,
    });
    setEditingDriverPhone(false);
    showNotice('Đã cập nhật số điện thoại giao hàng.');
  };

  const handleSaveCustomerPhone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !onUpdateOrderPhones) return;
    const cleanPhone = customerPhoneDraft.trim();
    if (!sanitizeDialablePhone(cleanPhone)) {
      showNotice('Số điện thoại khách chưa hợp lệ (cần ít nhất 6 chữ số).');
      return;
    }
    onUpdateOrderPhones(selectedOrder.id, {
      customerPhone: cleanPhone,
    });
    setEditingCustomerPhone(false);
    showNotice('Đã cập nhật số điện thoại khách hàng.');
  };

  const activeDriverPhone =
    selectedOrder?.deliveryDriverPhone || globalDriver?.driverPhone || storeLocation.phone || '';
  const activeDriverTelHref = buildTelHref(activeDriverPhone);
  const isUsingStoreHotlineFallback =
    !selectedOrder?.deliveryDriverPhone && !globalDriver?.driverPhone && Boolean(storeLocation.phone);

  const activeCustomerPhone = selectedOrder?.customerPhone || '';
  const activeCustomerTelHref = buildTelHref(activeCustomerPhone);

  const kitchenMeta = selectedOrder ? getKitchenAcceptanceMeta(selectedOrder) : null;
  const effectiveDelivery = selectedOrder ? resolveEffectiveDeliveryStatus(selectedOrder) : 'WAIT_CONFIRM';

  const progressSteps = useMemo(() => {
    if (!selectedOrder) return [];
    const st = selectedOrder.status;
    const delSt = resolveEffectiveDeliveryStatus(selectedOrder);
    const kitchenAccepted =
      st === 'PREPARING' ||
      st === 'READY' ||
      st === 'SERVED' ||
      st === 'PAID' ||
      delSt === 'PREPARING' ||
      delSt === 'DELIVERING' ||
      delSt === 'DELIVERED';
    const isDelivering = delSt === 'DELIVERING' || delSt === 'DELIVERED' || st === 'READY';
    const isCompleted = delSt === 'DELIVERED' || st === 'SERVED' || st === 'PAID';
    const isCancelled = st === 'CANCELLED' || delSt === 'CANCELLED';

    return [
      {
        id: 'sent',
        label: 'Đã gửi đơn',
        done: !isCancelled,
        active: !isCancelled && !kitchenAccepted,
      },
      {
        id: 'kitchen',
        label: kitchenAccepted ? 'Bếp đã tiếp nhận' : 'Chờ bếp nhận',
        done: !isCancelled && kitchenAccepted,
        active: !isCancelled && kitchenAccepted && !isDelivering,
      },
      {
        id: 'delivering',
        label:
          selectedOrder.orderType === 'DELIVERY' ? 'Đang giao hàng' : 'Sẵn sàng phục vụ',
        done: !isCancelled && isDelivering,
        active: !isCancelled && isDelivering && !isCompleted,
      },
      {
        id: 'done',
        label: 'Hoàn tất',
        done: !isCancelled && isCompleted,
        active: !isCancelled && isCompleted,
      },
    ];
  }, [selectedOrder]);

  return (
    <section className="rounded-2xl bg-white/95 dark:bg-[#0a1222]/90 shadow-sm backdrop-blur-md border border-cyan-500/35 p-4 sm:p-5 space-y-4 shadow-xl">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800/80">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/25 to-cyan-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
            <Navigation className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight flex flex-wrap items-center gap-2">
              <span>
                {mode === 'customer'
                  ? 'Quản Lý & Theo Dõi Đơn Hàng Trực Tiếp'
                  : 'Theo Dõi Đơn Hàng & Vị Trí Giao Hàng Trực Tiếp'}
              </span>
              {resolvedDriverTelemetry && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  <Radio className="w-3 h-3 animate-pulse" />
                  GPS Trực Tiếp
                </span>
              )}
            </h2>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Xem tiến độ Bếp tiếp nhận, vị trí giao hàng theo thời gian thực trên bản đồ và gọi điện thoại trực tiếp cho Khách hàng / Giao hàng.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'dashboard' && onOpenKitchenTab && (
            <button
              type="button"
              onClick={onOpenKitchenTab}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-400/45 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ChefHat className="w-3.5 h-3.5" />
              <span>Bàn &amp; Bếp</span>
            </button>
          )}
          {mode === 'dashboard' && onOpenDeliveryTab && (
            <button
              type="button"
              onClick={onOpenDeliveryTab}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500 hover:text-slate-950 border border-cyan-400/45 text-sky-800 dark:text-cyan-200 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Mở Tab Giao Đơn</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter + Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {(
            [
              { id: 'ACTIVE', label: 'Đang xử lý' },
              { id: 'DELIVERY', label: 'Đơn giao hàng' },
              { id: 'ALL', label: `Tất cả (${orders.length})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterKind(f.id)}
              className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer transition-colors ${
                filterKind === f.id
                  ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                  : 'bg-slate-50 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm mã đơn, tên, SĐT, địa chỉ..."
            className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 space-y-2 text-xs text-slate-600 dark:text-slate-400">
          <Truck className="w-8 h-8 text-slate-600 mx-auto" />
          <div className="font-semibold text-slate-700 dark:text-slate-300">
            {mode === 'customer'
              ? 'Bạn chưa có đơn hàng nào. Hãy chọn món và gửi đơn để theo dõi trực tiếp tại đây.'
              : 'Chưa có đơn hàng nào phù hợp bộ lọc.'}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Order Selector List */}
          <div className="xl:col-span-4 space-y-2 max-h-[420px] overflow-y-auto custom-scrollbar pr-0.5">
            {filteredOrders.length === 0 ? (
              <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                Không có đơn hàng nào khớp bộ lọc.
              </div>
            ) : (
              filteredOrders.map((ord) => {
                const kMeta = getKitchenAcceptanceMeta(ord);
                const isSelected = selectedOrder?.id === ord.id;
                return (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => setSelectedOrderId(ord.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-cyan-50 dark:bg-cyan-950/40 border-cyan-400/80 shadow-lg'
                        : 'bg-slate-50 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-extrabold text-slate-900 dark:text-white">
                        {ord.orderNumber} · {ord.tableName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${kMeta.badgeClass}`}
                      >
                        {kMeta.shortLabel}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-700 dark:text-slate-300 truncate">
                      {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </div>

                    {ord.customerName && (
                      <div className="text-[11px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                        <span className="truncate inline-flex items-center gap-1">
                          <User className="w-3 h-3 text-amber-400 shrink-0" />
                          {ord.customerName}
                        </span>
                        <span className="font-mono font-bold text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                          {formatVnd(ord.total)}
                        </span>
                      </div>
                    )}

                    {ord.customerAddress && (
                      <div className="text-[10.5px] text-slate-600 dark:text-slate-400 truncate flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-rose-600 dark:text-rose-400 shrink-0" />
                        <span className="truncate">{ord.customerAddress}</span>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Selected Order Details: Kitchen Status + Live Map + Phone Call Controls */}
          {selectedOrder && kitchenMeta && (
            <div className="xl:col-span-8 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 space-y-4">
              {/* Top Kitchen Acceptance Banner + 4-step Progress */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-700 dark:text-amber-300 text-xs font-mono font-extrabold">
                        {selectedOrder.orderNumber}
                      </span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {selectedOrder.tableName}
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                        {selectedOrder.createdAt}
                      </span>
                    </div>
                    <div
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold ${kitchenMeta.badgeClass}`}
                    >
                      {selectedOrder.status === 'CANCELLED' ? (
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                      ) : kitchenMeta.accepted ? (
                        <Flame className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 shrink-0 animate-pulse" />
                      )}
                      <span>{kitchenMeta.label}</span>
                    </div>
                    <p className="text-[11px] text-slate-700 dark:text-slate-300">{kitchenMeta.detail}</p>
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">Tổng hóa đơn</div>
                    <div className="text-lg font-extrabold font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                      {formatVnd(selectedOrder.total)}
                    </div>
                    <div className="text-[10px] text-slate-600 dark:text-slate-400">
                      {selectedOrder.status === 'PAID' ? 'Đã thanh toán' : 'Chưa thanh toán'}
                    </div>
                  </div>
                </div>

                {/* 4-Step Progress Bar */}
                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {progressSteps.map((step, idx) => (
                    <div
                      key={step.id}
                      className={`rounded-xl border px-2 py-1.5 text-center transition-colors ${
                        step.active
                          ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-800 dark:text-emerald-200'
                          : step.done
                          ? 'bg-cyan-500/15 border-cyan-500/45 text-sky-800 dark:text-cyan-200'
                          : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-500'
                      }`}
                    >
                      <div className="text-[10px] font-mono font-bold">
                        {step.done ? '✓' : `${idx + 1}.`}
                      </div>
                      <div className="text-[10.5px] font-bold leading-tight truncate">
                        {step.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Phone Call + Update Controls (Customer & Delivery) */}
              {phoneNotice && (
                <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/45 text-emerald-800 dark:text-emerald-200 text-xs font-semibold">
                  {phoneNotice}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Card 1: Delivery Driver Phone & Direct Call Button */}
                <div className="rounded-xl bg-white dark:bg-slate-900/85 border border-emerald-500/30 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
                        <Truck className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                          Nhân Viên Giao Hàng
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {selectedOrder.deliveryDriverName ||
                            globalDriver?.driverName ||
                            'Đang điều phối giao hàng'}
                        </div>
                      </div>
                    </div>

                    {canUpdateDriverPhone && onUpdateOrderPhones && (
                      <button
                        type="button"
                        onClick={() => setEditingDriverPhone((v) => !v)}
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-[11px] font-bold text-sky-700 dark:text-cyan-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Cập nhật SĐT</span>
                      </button>
                    )}
                  </div>

                  {editingDriverPhone ? (
                    <form onSubmit={handleSaveDriverPhone} className="space-y-2 text-xs">
                      <input
                        type="text"
                        value={driverNameDraft}
                        onChange={(e) => setDriverNameDraft(e.target.value)}
                        placeholder="Tên shipper / tài xế..."
                        className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-400"
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          type="tel"
                          value={driverPhoneDraft}
                          onChange={(e) => setDriverPhoneDraft(e.target.value)}
                          placeholder="Nhập SĐT giao hàng (VD: 09...)"
                          className="flex-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-400"
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Lưu</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="text-xs min-w-0">
                        <div className="font-mono font-bold text-slate-800 dark:text-slate-200 truncate">
                          {activeDriverPhone || 'Chưa có SĐT tài xế'}
                        </div>
                        {isUsingStoreHotlineFallback && (
                          <div className="text-[10px] text-amber-700 dark:text-amber-300">
                            Hotline cửa hàng (chờ shipper nhận SĐT)
                          </div>
                        )}
                      </div>
                      {activeDriverTelHref ? (
                        <a
                          href={activeDriverTelHref}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow shrink-0 transition-colors"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>Gọi Giao Hàng</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (canUpdateDriverPhone) {
                              setEditingDriverPhone(true);
                            } else {
                              showNotice('Đơn chưa có số điện thoại tài xế.');
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Chưa có SĐT</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Card 2: Customer Phone & Direct Call Button */}
                <div className="rounded-xl bg-white dark:bg-slate-900/85 border border-cyan-500/30 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-sky-700 dark:text-cyan-300 shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-sky-700 dark:text-cyan-300 uppercase tracking-wider">
                          Khách Hàng Đặt Đơn
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {selectedOrder.customerName || 'Khách hàng'}
                        </div>
                      </div>
                    </div>

                    {canUpdateCustomerPhone && onUpdateOrderPhones && (
                      <button
                        type="button"
                        onClick={() => setEditingCustomerPhone((v) => !v)}
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-[11px] font-bold text-sky-700 dark:text-cyan-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Cập nhật SĐT</span>
                      </button>
                    )}
                  </div>

                  {editingCustomerPhone ? (
                    <form onSubmit={handleSaveCustomerPhone} className="flex items-center gap-1.5 text-xs">
                      <input
                        type="tel"
                        value={customerPhoneDraft}
                        onChange={(e) => setCustomerPhoneDraft(e.target.value)}
                        placeholder="Nhập SĐT khách hàng..."
                        className="flex-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-cyan-400"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Lưu</span>
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200 truncate">
                        {activeCustomerPhone || 'Chưa có SĐT khách'}
                      </div>
                      {mode === 'dashboard' && activeCustomerTelHref ? (
                        <a
                          href={activeCustomerTelHref}
                          className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow shrink-0 transition-colors"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>Gọi Khách Hàng</span>
                        </a>
                      ) : mode === 'customer' && activeCustomerPhone ? (
                        <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-[11px] font-bold text-sky-800 dark:text-cyan-200 inline-flex items-center gap-1 shrink-0">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          SĐT nhận hàng
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (canUpdateCustomerPhone) {
                              setEditingCustomerPhone(true);
                            } else {
                              showNotice('Đơn chưa có số điện thoại khách hàng.');
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Chưa có SĐT</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Live GPS Telemetry Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 px-3 py-2.5">
                  <div className="text-[10.5px] text-slate-600 dark:text-slate-400 flex items-center gap-1">
                    <Radio className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    <span>Vị trí giao hàng (GPS)</span>
                  </div>
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 mt-0.5 truncate">
                    {resolvedDriverTelemetry
                      ? `Đang cập nhật (${resolvedDriverTelemetry.updatedAt || 'Trực tiếp'})`
                      : effectiveDelivery === 'DELIVERING'
                      ? 'Chờ thiết bị giao đơn bật GPS'
                      : 'Chưa xuất phát giao'}
                  </div>
                  {resolvedDriverTelemetry && (
                    <div className="text-[10px] font-mono text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                      {resolvedDriverTelemetry.lat.toFixed(5)}, {resolvedDriverTelemetry.lng.toFixed(5)}
                      {resolvedDriverTelemetry.accuracy
                        ? ` (±${Math.round(resolvedDriverTelemetry.accuracy)}m)`
                        : ''}
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 px-3 py-2.5">
                  <div className="text-[10.5px] text-slate-600 dark:text-slate-400 flex items-center gap-1">
                    <Truck className="w-3 h-3 text-sky-600 dark:text-cyan-400" />
                    <span>Khoảng cách còn lại</span>
                  </div>
                  <div className="text-sm font-extrabold font-mono text-sky-700 dark:text-cyan-300 mt-0.5 tabular-nums">
                    {remainingDistanceKm !== null
                      ? `${remainingDistanceKm} km`
                      : selectedOrder.deliveryDistanceKm !== undefined
                      ? `${selectedOrder.deliveryDistanceKm} km (từ quán)`
                      : 'Đang định vị...'}
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 px-3 py-2.5">
                  <div className="text-[10.5px] text-slate-600 dark:text-slate-400 flex items-center gap-1">
                    <Store className="w-3 h-3 text-amber-400" />
                    <span>Địa chỉ giao</span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 mt-0.5 line-clamp-2">
                    {selectedOrder.customerAddress || `${selectedOrder.tableName} · Tại quán`}
                  </div>
                </div>
              </div>

              {/* Live Map */}
              <LiveOrderMapCanvas
                storeLat={storeLocation.lat}
                storeLng={storeLocation.lng}
                storeName={storeLocation.storeName}
                storeAddress={storeLocation.address}
                customerLat={resolvedCustomerCoords.lat}
                customerLng={resolvedCustomerCoords.lng}
                customerName={selectedOrder.customerName || 'Khách hàng'}
                customerAddress={selectedOrder.customerAddress}
                driverLat={resolvedDriverTelemetry?.lat}
                driverLng={resolvedDriverTelemetry?.lng}
                driverName={resolvedDriverTelemetry?.driverName}
                driverUpdatedAt={resolvedDriverTelemetry?.updatedAt}
                orderId={selectedOrder.id}
              />

              {/* Ordered Items Summary */}
              <div className="rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-slate-700 dark:text-slate-300">
                  <span className="font-bold text-slate-900 dark:text-white">Món đã đặt: </span>
                  {selectedOrder.items
                    .map((it) => `${it.quantity}x ${it.name}${it.size ? ` (${it.size})` : ''}`)
                    .join(', ')}
                </div>
                {resolvedDriverTelemetry &&
                  isValidLatLng(resolvedCustomerCoords.lat, resolvedCustomerCoords.lng) && (
                    <a
                      href={`https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${encodeURIComponent(
                        `${resolvedDriverTelemetry.lat},${resolvedDriverTelemetry.lng};${resolvedCustomerCoords.lat},${resolvedCustomerCoords.lng}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-sky-700 dark:text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Mở chỉ đường lớn</span>
                    </a>
                  )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
