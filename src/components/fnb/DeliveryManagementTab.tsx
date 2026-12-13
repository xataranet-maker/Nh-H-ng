import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  Navigation,
  Truck,
  Store,
  Phone,
  User,
  Clock,
  Route,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Search,
  Edit3,
  Save,
  ExternalLink,
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  RotateCcw,
  Flag,
  Loader2,
  PackageCheck,
  Receipt,
  QrCode,
  PhoneCall,
  Radio,
  Crosshair,
  ChefHat,
} from 'lucide-react';
import {
  DeliveryRouteResult,
  FnbDeliveryStatus,
  FnbOrderRecord,
  FnbOrderStatus,
  FnbStoreLocationConfig,
} from '../../types';
import { resolveApiUrl } from '../../lib/apiBase';
import { FnbBankConfig, loadFnbBankConfig } from '../../lib/vietQr';
import { FnbPaymentModal } from './FnbPaymentModal';
import {
  buildTelHref,
  getKitchenAcceptanceMeta,
  haversineKm,
  LiveDriverBeacon,
  loadSavedDriverProfile,
  sanitizeDialablePhone,
  saveDriverProfile,
} from '../../lib/liveDeliveryTracking';

interface DeliveryManagementTabProps {
  orders: FnbOrderRecord[];
  storeLocation: FnbStoreLocationConfig;
  isAdmin?: boolean;
  canManageDelivery?: boolean;
  globalDriver?: LiveDriverBeacon;
  onUpdateStoreLocation: (next: FnbStoreLocationConfig) => void;
  onUpdateOrderDeliveryStatus: (
    orderId: string,
    deliveryStatus: FnbDeliveryStatus,
    extra?: { deliveryDriverName?: string; deliveryDriverPhone?: string }
  ) => void;
  onUpdateOrderRouteCache?: (
    orderId: string,
    meta: {
      deliveryDistanceKm: number;
      deliveryDurationMinutes: number;
      deliveryRouteSummary: string;
      customerLat?: number;
      customerLng?: number;
    }
  ) => void;
  onUpdateOrderStatus?: (orderId: string, status: FnbOrderStatus) => void;
  onPublishDriverGps?: (payload: {
    lat: number;
    lng: number;
    accuracy?: number;
    driverName?: string;
    driverPhone?: string;
    orderId?: string;
  }) => void;
  onUpdateOrderPhones?: (
    orderId: string,
    payload: {
      customerPhone?: string;
      deliveryDriverPhone?: string;
      deliveryDriverName?: string;
    }
  ) => void;
  bankConfig?: FnbBankConfig;
  onUpdateBankConfig?: (cfg: FnbBankConfig) => void;
  onSettleOrder?: (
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
  defaultDriverName?: string;
  defaultDriverPhone?: string;
}

const DELIVERY_STATUS_META: Record<
  FnbDeliveryStatus,
  { label: string; badgeClass: string }
> = {
  WAIT_CONFIRM: {
    label: 'Chờ xác nhận',
    badgeClass: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40',
  },
  PREPARING: {
    label: 'Đang chuẩn bị món',
    badgeClass: 'bg-cyan-500/20 text-sky-700 dark:text-cyan-300 border-cyan-500/40',
  },
  DELIVERING: {
    label: 'Đang giao hàng',
    badgeClass: 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/40',
  },
  DELIVERED: {
    label: 'Đã giao thành công',
    badgeClass: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
  },
  CANCELLED: {
    label: 'Đã hủy giao',
    badgeClass: 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40',
  },
};

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

function resolveEffectiveDeliveryStatus(order: FnbOrderRecord): FnbDeliveryStatus {
  if (order.deliveryStatus) return order.deliveryStatus;
  if (order.status === 'CANCELLED') return 'CANCELLED';
  if (order.status === 'SERVED') return 'DELIVERED';
  if (order.status === 'READY') return 'DELIVERING';
  if (order.status === 'PREPARING') return 'PREPARING';
  return 'WAIT_CONFIRM';
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface DeliveryRouteMapProps {
  route: DeliveryRouteResult | null;
  storeName: string;
  customerName: string;
  driverLocation?: {
    lat: number;
    lng: number;
    driverName?: string;
    updatedAt?: string;
  } | null;
}

const DeliveryRouteMap: React.FC<DeliveryRouteMapProps> = ({
  route,
  storeName,
  customerName,
  driverLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const lastFitSignatureRef = useRef<string>('');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [21.0285, 105.8542],
      zoom: 13,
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
    }, 120);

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
    if (!route && !driverLocation) return;

    const bounds = L.latLngBounds([]);

    if (route) {
      const originLatLng: [number, number] = [route.origin.lat, route.origin.lng];
      const destLatLng: [number, number] = [route.destination.lat, route.destination.lng];

      const storeIcon = L.divIcon({
        className: 'quynhtea-map-pin',
        iconSize: [38, 38],
        iconAnchor: [19, 19],
        html: `<div style="width:38px;height:38px;border-radius:9999px;background:linear-gradient(135deg,#f59e0b,#d97706);border:3px solid #ffffff;box-shadow:0 6px 18px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;color:#0f172a;font-weight:900;font-size:11px;font-family:sans-serif;">CH</div>`,
      });

      const customerIcon = L.divIcon({
        className: 'quynhtea-map-pin',
        iconSize: [38, 38],
        iconAnchor: [19, 19],
        html: `<div style="width:38px;height:38px;border-radius:9999px;background:linear-gradient(135deg,#06b6d4,#0284c7);border:3px solid #ffffff;box-shadow:0 6px 18px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;color:#ffffff;font-weight:900;font-size:11px;font-family:sans-serif;">KH</div>`,
      });

      const pathCoords =
        route.geometry && route.geometry.length >= 2
          ? route.geometry
          : [originLatLng, destLatLng];

      // Glow underlay + foreground polyline
      L.polyline(pathCoords, {
        color: '#0284c7',
        weight: 9,
        opacity: 0.28,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);

      const routeLine = L.polyline(pathCoords, {
        color: '#22d3ee',
        weight: 4.5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
        dashArray: route.mode === 'estimated' ? '10, 8' : undefined,
      }).addTo(group);

      const storeMarker = L.marker(originLatLng, { icon: storeIcon }).addTo(group);
      storeMarker.bindPopup(
        `<div style="font-size:12px;line-height:1.4"><strong>${escapeHtml(
          storeName
        )} (Cửa hàng)</strong><br/>${escapeHtml(route.origin.address)}</div>`
      );

      const customerMarker = L.marker(destLatLng, { icon: customerIcon }).addTo(group);
      customerMarker.bindPopup(
        `<div style="font-size:12px;line-height:1.4"><strong>Khách: ${escapeHtml(
          customerName
        )}</strong><br/>${escapeHtml(route.destination.address)}<br/><em>Quãng đường: ${
          route.distanceKm
        } km (~${route.durationMinutes} phút)</em></div>`
      );

      bounds.extend(routeLine.getBounds());
      bounds.extend(originLatLng);
      bounds.extend(destLatLng);
    }

    if (
      driverLocation &&
      Number.isFinite(driverLocation.lat) &&
      Number.isFinite(driverLocation.lng)
    ) {
      const driverLatLng: [number, number] = [driverLocation.lat, driverLocation.lng];
      bounds.extend(driverLatLng);

      const driverIcon = L.divIcon({
        className: 'quynhtea-map-pin',
        iconSize: [44, 44],
        iconAnchor: [22, 22],
        html: `<div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
          <span class="animate-ping" style="position:absolute;inset:2px;border-radius:9999px;background:rgba(16,185,129,0.45);"></span>
          <div style="position:relative;width:36px;height:36px;border-radius:9999px;background:linear-gradient(135deg,#10b981,#059669);border:3px solid #ffffff;box-shadow:0 6px 20px rgba(16,185,129,0.65);display:flex;align-items:center;justify-content:center;color:#ffffff;font-weight:900;font-size:11px;font-family:sans-serif;">TX</div>
        </div>`,
      });

      const driverMarker = L.marker(driverLatLng, {
        icon: driverIcon,
        zIndexOffset: 600,
      }).addTo(group);
      driverMarker.bindPopup(
        `<div style="font-size:12px;line-height:1.4"><strong>Giao hàng: ${escapeHtml(
          driverLocation.driverName || 'Shipper'
        )}</strong><br/>GPS Trực tiếp${
          driverLocation.updatedAt ? ` · ${escapeHtml(driverLocation.updatedAt)}` : ''
        }</div>`
      );

      if (route) {
        L.polyline(
          [driverLatLng, [route.destination.lat, route.destination.lng]],
          {
            color: '#34d399',
            weight: 3.5,
            opacity: 0.9,
            dashArray: '6, 6',
          }
        ).addTo(group);
      }
    }

    const fitSig = route
      ? `${route.origin.lat},${route.origin.lng}|${route.destination.lat},${route.destination.lng}`
      : `drv:${driverLocation?.lat},${driverLocation?.lng}`;
    if (bounds.isValid() && lastFitSignatureRef.current !== fitSig) {
      lastFitSignatureRef.current = fitSig;
      map.fitBounds(bounds, { padding: [46, 46], maxZoom: 16 });
    }
    map.invalidateSize();
  }, [route, storeName, customerName, driverLocation]);

  return (
    <div className="relative w-full h-[360px] sm:h-[430px] rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950">
      <div ref={containerRef} className="w-full h-full z-0" />
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-2">
        <span className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-950/90 border border-amber-400/50 text-[11px] font-bold text-amber-700 dark:text-amber-300 shadow">
          CH · Cửa hàng
        </span>
        {driverLocation && (
          <span className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-950/90 border border-emerald-400/60 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 shadow inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            TX · Vị trí tài xế
          </span>
        )}
        <span className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-950/90 border border-cyan-400/50 text-[11px] font-bold text-sky-700 dark:text-cyan-300 shadow">
          KH · Địa chỉ khách
        </span>
      </div>
    </div>
  );
};

export const DeliveryManagementTab: React.FC<DeliveryManagementTabProps> = ({
  orders,
  storeLocation,
  isAdmin = false,
  canManageDelivery = true,
  globalDriver,
  onUpdateStoreLocation,
  onUpdateOrderDeliveryStatus,
  onUpdateOrderRouteCache,
  onUpdateOrderStatus,
  onPublishDriverGps,
  onUpdateOrderPhones,
  bankConfig,
  onUpdateBankConfig,
  onSettleOrder,
  defaultDriverName = '',
  defaultDriverPhone = '',
}) => {
  const activeBankConfig = bankConfig || loadFnbBankConfig();
  const savedProfile = useMemo(() => loadSavedDriverProfile(), []);
  const [statusFilter, setStatusFilter] = useState<'ALL' | FnbDeliveryStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [invoiceModalOrderId, setInvoiceModalOrderId] = useState<string | null>(null);
  const [driverInput, setDriverInput] = useState(
    savedProfile.driverName || defaultDriverName
  );
  const [driverPhoneInput, setDriverPhoneInput] = useState(
    savedProfile.driverPhone || defaultDriverPhone
  );
  const [editingCustomerPhone, setEditingCustomerPhone] = useState(false);
  const [customerPhoneDraft, setCustomerPhoneDraft] = useState('');
  const [phoneFeedback, setPhoneFeedback] = useState<string | null>(null);

  // Real-time GPS tracking state
  const [isLiveGpsEnabled, setIsLiveGpsEnabled] = useState<boolean>(canManageDelivery);
  const [localDriverGps, setLocalDriverGps] = useState<{
    lat: number;
    lng: number;
    accuracy?: number;
    updatedAt: string;
    updatedAtMs: number;
  } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isPinningOnce, setIsPinningOnce] = useState(false);

  // Store address editor
  const [editingStore, setEditingStore] = useState(false);
  const [storeNameDraft, setStoreNameDraft] = useState(storeLocation.storeName);
  const [storeAddressDraft, setStoreAddressDraft] = useState(storeLocation.address);
  const [storePhoneDraft, setStorePhoneDraft] = useState(storeLocation.phone);
  const [isSavingStore, setIsSavingStore] = useState(false);

  // Route state cache by key (storeAddress|customerAddress)
  const [routeCache, setRouteCache] = useState<Record<string, DeliveryRouteResult>>({});
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    setStoreNameDraft(storeLocation.storeName);
    setStoreAddressDraft(storeLocation.address);
    setStorePhoneDraft(storeLocation.phone);
  }, [storeLocation]);

  const deliveryOrders = useMemo(() => {
    return orders.filter(
      (o) => o.orderType === 'DELIVERY' || Boolean(o.customerAddress && o.customerAddress.trim())
    );
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deliveryOrders.filter((ord) => {
      const eff = resolveEffectiveDeliveryStatus(ord);
      if (statusFilter !== 'ALL' && eff !== statusFilter) return false;
      if (!q) return true;
      return (
        ord.orderNumber.toLowerCase().includes(q) ||
        (ord.customerName || '').toLowerCase().includes(q) ||
        (ord.customerPhone || '').toLowerCase().includes(q) ||
        (ord.customerAddress || '').toLowerCase().includes(q)
      );
    });
  }, [deliveryOrders, statusFilter, searchQuery]);

  const selectedOrder = useMemo(() => {
    if (selectedOrderId) {
      const found = deliveryOrders.find((o) => o.id === selectedOrderId);
      if (found) return found;
    }
    return filteredOrders[0] || deliveryOrders[0] || null;
  }, [selectedOrderId, deliveryOrders, filteredOrders]);

  useEffect(() => {
    if (selectedOrder) {
      setDriverInput(
        selectedOrder.deliveryDriverName || savedProfile.driverName || defaultDriverName || ''
      );
      setDriverPhoneInput(
        selectedOrder.deliveryDriverPhone ||
          savedProfile.driverPhone ||
          defaultDriverPhone ||
          ''
      );
      setCustomerPhoneDraft(selectedOrder.customerPhone || '');
      setEditingCustomerPhone(false);
    }
  }, [selectedOrder?.id, defaultDriverName, defaultDriverPhone, savedProfile.driverName, savedProfile.driverPhone]);

  const publishGpsFix = (lat: number, lng: number, accuracy?: number) => {
    const nowMs = Date.now();
    const nowStr = new Date(nowMs).toLocaleTimeString('vi-VN', { hour12: false });
    setLocalDriverGps({
      lat,
      lng,
      accuracy,
      updatedAt: nowStr,
      updatedAtMs: nowMs,
    });
    setGpsError(null);
    onPublishDriverGps?.({
      lat,
      lng,
      accuracy,
      driverName: driverInput.trim() || defaultDriverName || undefined,
      driverPhone: driverPhoneInput.trim() || defaultDriverPhone || undefined,
      orderId: selectedOrder?.id,
    });
  };

  useEffect(() => {
    if (!canManageDelivery || !isLiveGpsEnabled) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Trình duyệt không hỗ trợ GPS thời gian thực.');
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        publishGpsFix(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy
        );
      },
      (err) => {
        if (err.code === 1) {
          setGpsError('Chưa cấp quyền vị trí GPS. Hãy bật quyền vị trí trên thiết bị hoặc nhấn "Dùng vị trí quán".');
        } else {
          setGpsError('Đang dò tín hiệu GPS... Hãy thử lại ngoài trời hoặc dùng nút "Cập nhật vị trí ngay".');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 12000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [canManageDelivery, isLiveGpsEnabled, selectedOrder?.id, driverInput, driverPhoneInput]);

  const handleCaptureGpsOnce = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Thiết bị không hỗ trợ định vị GPS.');
      return;
    }
    setIsPinningOnce(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsPinningOnce(false);
        publishGpsFix(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
      },
      () => {
        setIsPinningOnce(false);
        setGpsError('Không lấy được GPS hiện tại. Có thể dùng vị trí cửa hàng để thử.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const invoiceOrder = useMemo(
    () => (invoiceModalOrderId ? deliveryOrders.find((o) => o.id === invoiceModalOrderId) || null : null),
    [invoiceModalOrderId, deliveryOrders]
  );

  const routeKey = selectedOrder
    ? `${storeLocation.address}|${storeLocation.lat},${storeLocation.lng}|${selectedOrder.customerAddress || ''}`
    : '';
  const activeRoute = routeKey ? routeCache[routeKey] || null : null;

  const fetchRouteForOrder = async (order: FnbOrderRecord, forceRefresh = false) => {
    const custAddr = (order.customerAddress || '').trim();
    if (!custAddr) {
      setRouteError('Đơn hàng này chưa có địa chỉ giao hàng.');
      return;
    }
    const key = `${storeLocation.address}|${storeLocation.lat},${storeLocation.lng}|${custAddr}`;
    if (!forceRefresh && routeCache[key]) {
      setRouteError(null);
      return;
    }

    setIsLoadingRoute(true);
    setRouteError(null);
    try {
      const res = await fetch(resolveApiUrl('/api/delivery-route'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ROUTE',
          storeAddress: storeLocation.address,
          storeLat: storeLocation.lat,
          storeLng: storeLocation.lng,
          customerAddress: custAddr,
          customerLat: order.customerLat,
          customerLng: order.customerLng,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        route?: DeliveryRouteResult;
        error?: string;
      };
      if (!res.ok || !json.success || !json.route) {
        setRouteError(json.error || 'Không thể tải tuyến đường giao hàng.');
        return;
      }
      const resolved = json.route;
      setRouteCache((prev) => ({ ...prev, [key]: resolved }));
      onUpdateOrderRouteCache?.(order.id, {
        deliveryDistanceKm: resolved.distanceKm,
        deliveryDurationMinutes: resolved.durationMinutes,
        deliveryRouteSummary: resolved.roadSummary,
        customerLat: resolved.destination.lat,
        customerLng: resolved.destination.lng,
      });
    } catch {
      setRouteError('Không thể kết nối máy chủ định tuyến bản đồ.');
    } finally {
      setIsLoadingRoute(false);
    }
  };

  useEffect(() => {
    if (selectedOrder) {
      void fetchRouteForOrder(selectedOrder, false);
    }
  }, [selectedOrder?.id, selectedOrder?.customerAddress, storeLocation.address, storeLocation.lat, storeLocation.lng]);

  const handleSaveStoreLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAddr = storeAddressDraft.trim();
    if (!cleanAddr) return;
    setIsSavingStore(true);
    let nextLat = storeLocation.lat;
    let nextLng = storeLocation.lng;
    try {
      const res = await fetch(resolveApiUrl('/api/delivery-route'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'GEOCODE', address: cleanAddr }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          success?: boolean;
          point?: { lat: number; lng: number };
        };
        if (data.success && data.point) {
          nextLat = data.point.lat;
          nextLng = data.point.lng;
        }
      }
    } catch {
      // keep existing coords if offline
    } finally {
      setIsSavingStore(false);
    }

    onUpdateStoreLocation({
      storeName: storeNameDraft.trim() || storeLocation.storeName,
      address: cleanAddr,
      phone: storePhoneDraft.trim() || storeLocation.phone,
      lat: nextLat,
      lng: nextLng,
    });
    setRouteCache({});
    setEditingStore(false);
  };

  const metrics = useMemo(() => {
    let wait = 0;
    let delivering = 0;
    let delivered = 0;
    deliveryOrders.forEach((o) => {
      const st = resolveEffectiveDeliveryStatus(o);
      if (st === 'WAIT_CONFIRM' || st === 'PREPARING') wait += 1;
      else if (st === 'DELIVERING') delivering += 1;
      else if (st === 'DELIVERED') delivered += 1;
    });
    return {
      total: deliveryOrders.length,
      wait,
      delivering,
      delivered,
    };
  }, [deliveryOrders]);

  const renderStepIcon = (maneuverType: string, modifier?: string) => {
    if (maneuverType === 'arrive') return <Flag className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />;
    if (maneuverType === 'depart') return <Store className="w-3.5 h-3.5 text-amber-400" />;
    if (modifier === 'uturn') return <RotateCcw className="w-3.5 h-3.5 text-sky-700 dark:text-cyan-300" />;
    if (modifier && modifier.includes('left')) {
      return <CornerUpLeft className="w-3.5 h-3.5 text-sky-700 dark:text-cyan-300" />;
    }
    if (modifier && modifier.includes('right')) {
      return <CornerUpRight className="w-3.5 h-3.5 text-sky-700 dark:text-cyan-300" />;
    }
    return <ArrowUp className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300" />;
  };

  const osmDirectionsUrl = activeRoute
    ? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${encodeURIComponent(
        `${activeRoute.origin.lat},${activeRoute.origin.lng};${activeRoute.destination.lat},${activeRoute.destination.lng}`
      )}`
    : null;

  return (
    <div className="max-w-[1460px] mx-auto px-4 sm:px-6 py-5 space-y-5 text-slate-900 dark:text-slate-100">
      {/* Header + Store Origin Banner */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-sky-700 dark:text-cyan-300 shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Quản Lý Giao Đơn &amp; Bản Đồ Lộ Trình
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Tự động lập bản đồ từ cửa hàng đến địa chỉ khách hàng đăng ký, tính số km và tuyến đường chi tiết.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
            <Store className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="text-xs min-w-0">
              <div className="font-bold text-amber-700 dark:text-amber-300 truncate">{storeLocation.storeName}</div>
              <div className="text-[11px] text-slate-700 dark:text-slate-300 truncate max-w-[360px]">
                Xuất phát: {storeLocation.address}
              </div>
            </div>
            {canManageDelivery && (
              <button
                type="button"
                onClick={() => setEditingStore((v) => !v)}
                className="ml-2 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Edit3 className="w-3 h-3 text-sky-600 dark:text-cyan-400" />
                <span>Đổi địa chỉ quán</span>
              </button>
            )}
          </div>
        </div>

        {editingStore && (
          <form
            onSubmit={handleSaveStoreLocation}
            className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs"
          >
            <div>
              <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Tên cửa hàng</label>
              <input
                type="text"
                value={storeNameDraft}
                onChange={(e) => setStoreNameDraft(e.target.value)}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                Địa chỉ cửa hàng (Điểm xuất phát trên Map) *
              </label>
              <input
                type="text"
                value={storeAddressDraft}
                onChange={(e) => setStoreAddressDraft(e.target.value)}
                placeholder="VD: 1 Tràng Tiền, Hoàn Kiếm, Hà Nội"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
                required
              />
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">SĐT Quán</label>
                <input
                  type="text"
                  value={storePhoneDraft}
                  onChange={(e) => setStorePhoneDraft(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <button
                type="submit"
                disabled={isSavingStore}
                className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {isSavingStore ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Lưu</span>
              </button>
            </div>
          </form>
        )}

        {/* Live GPS Broadcast Bar */}
        {canManageDelivery && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-emerald-500/35 p-3 sm:px-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                isLiveGpsEnabled && localDriverGps
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}>
                <Radio className={`w-4 h-4 ${isLiveGpsEnabled ? 'animate-pulse' : ''}`} />
              </div>
              <div className="text-xs min-w-0 space-y-0.5">
                <div className="font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                  <span>Phát Vị Trí Giao Hàng Thời Gian Thực (GPS)</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    localDriverGps
                      ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 border-amber-400/45 text-amber-700 dark:text-amber-300'
                  }`}>
                    {localDriverGps
                      ? `Đang phát · ${localDriverGps.updatedAt}`
                      : isLiveGpsEnabled
                      ? 'Đang dò GPS...'
                      : 'Đang tạm tắt'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono truncate">
                  {localDriverGps
                    ? `Tọa độ TX: ${localDriverGps.lat.toFixed(5)}, ${localDriverGps.lng.toFixed(5)}${
                        localDriverGps.accuracy ? ` (±${Math.round(localDriverGps.accuracy)}m)` : ''
                      } · Đồng bộ tự động sang Trang Chủ & Khách Hàng`
                    : gpsError || 'Khi bật GPS, khách hàng và Trang chủ sẽ thấy vị trí tài xế di chuyển trực tiếp trên bản đồ.'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsLiveGpsEnabled((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold border cursor-pointer transition-colors ${
                  isLiveGpsEnabled
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 hover:bg-emerald-400'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {isLiveGpsEnabled ? 'Đang Bật GPS Trực Tiếp' : 'Bật GPS Trực Tiếp'}
              </button>
              <button
                type="button"
                onClick={handleCaptureGpsOnce}
                disabled={isPinningOnce}
                className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/45 text-sky-800 dark:text-cyan-200 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Crosshair className={`w-3.5 h-3.5 ${isPinningOnce ? 'animate-spin' : ''}`} />
                <span>Cập nhật vị trí ngay</span>
              </button>
              <button
                type="button"
                onClick={() => publishGpsFix(storeLocation.lat, storeLocation.lng, 25)}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-semibold cursor-pointer"
                title="Đặt vị trí xuất phát tại cửa hàng nếu thiết bị không có GPS"
              >
                Dùng vị trí quán
              </button>
            </div>
          </div>
        )}

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 px-4 py-3">
            <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">Tổng đơn giao hàng</div>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">{metrics.total}</div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-amber-500/25 px-4 py-3">
            <div className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">Chờ xác nhận / Pha chế</div>
            <div className="text-xl font-extrabold text-amber-700 dark:text-amber-300 mt-0.5 tabular-nums">{metrics.wait}</div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-indigo-500/25 px-4 py-3">
            <div className="text-[11px] text-indigo-700 dark:text-indigo-300 font-medium">Đang giao trên đường</div>
            <div className="text-xl font-extrabold text-indigo-700 dark:text-indigo-300 mt-0.5 tabular-nums">{metrics.delivering}</div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-emerald-500/25 px-4 py-3">
            <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">Đã giao thành công</div>
            <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">{metrics.delivered}</div>
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Orders List (Left) + Map & Route Details (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Column: Delivery Order List */}
        <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="relative flex items-center bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2">
              <Search className="w-4 h-4 text-slate-500 mr-2 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm mã đơn, tên khách, SĐT, địa chỉ..."
                className="w-full bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {(
                [
                  { id: 'ALL', label: 'Tất cả' },
                  { id: 'WAIT_CONFIRM', label: 'Chờ xác nhận' },
                  { id: 'PREPARING', label: 'Chuẩn bị' },
                  { id: 'DELIVERING', label: 'Đang giao' },
                  { id: 'DELIVERED', label: 'Đã giao' },
                  { id: 'CANCELLED', label: 'Đã hủy' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                    statusFilter === f.id
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 space-y-2.5 max-h-[680px] overflow-y-auto custom-scrollbar">
            {filteredOrders.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <Truck className="w-9 h-9 text-slate-600 mx-auto" />
                <p>Chưa có đơn giao hàng nào phù hợp bộ lọc.</p>
                <p className="text-[11px] text-slate-500">
                  Khách hàng đăng ký tài khoản &amp; đặt giao hàng ở tab Menu Chọn Món sẽ tự động xuất hiện tại đây.
                </p>
              </div>
            ) : (
              filteredOrders.map((ord) => {
                const effStatus = resolveEffectiveDeliveryStatus(ord);
                const badge = DELIVERY_STATUS_META[effStatus];
                const isSelected = selectedOrder?.id === ord.id;
                const ordKey = `${storeLocation.address}|${storeLocation.lat},${storeLocation.lng}|${ord.customerAddress || ''}`;
                const cachedRoute = routeCache[ordKey];
                const kmValue = cachedRoute?.distanceKm ?? ord.deliveryDistanceKm;
                const minValue = cachedRoute?.durationMinutes ?? ord.deliveryDurationMinutes;

                return (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => {
                      setSelectedOrderId(ord.id);
                      setInvoiceModalOrderId(ord.id);
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                      isSelected
                        ? 'bg-cyan-50 dark:bg-cyan-950/35 border-cyan-400/75 shadow-lg shadow-cyan-950/30'
                        : 'bg-slate-50 dark:bg-slate-950/75 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-mono font-extrabold text-slate-900 dark:text-white">
                          {ord.orderNumber}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${
                            ord.status === 'PAID'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
                          }`}
                        >
                          {ord.status === 'PAID' ? 'Đã thanh toán' : 'Chưa thu tiền'}
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badge.badgeClass}`}>
                        {badge.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="font-bold text-amber-800 dark:text-amber-200 inline-flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-amber-400" />
                        {ord.customerName || 'Khách hàng'}
                      </span>
                      {ord.customerPhone && (
                        <span className="text-slate-700 dark:text-slate-300 font-mono text-[11px] inline-flex items-center gap-1">
                          <Phone className="w-3 h-3 text-sky-600 dark:text-cyan-400" />
                          {ord.customerPhone}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-700 dark:text-slate-300 flex items-start gap-1.5 leading-snug">
                      <MapPin className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <span>{ord.customerAddress || 'Chưa có địa chỉ'}</span>
                    </div>

                    <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                      {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </div>

                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        {kmValue !== undefined ? (
                          <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35 text-sky-800 dark:text-cyan-200 font-mono font-bold">
                            {kmValue} km{minValue ? ` · ~${minValue}p` : ''}
                          </span>
                        ) : (
                          <span className="text-slate-500">Nhấn xem hóa đơn &amp; QR</span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
                        <QrCode className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                        <span>{formatVnd(ord.total)}</span>
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Interactive Map + Distance & Street-by-Street Path */}
        <div className="xl:col-span-7 space-y-4">
          {!selectedOrder ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-12 text-center space-y-2">
              <Navigation className="w-10 h-10 text-slate-600 mx-auto" />
              <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Chọn một đơn giao hàng bên trái để xem bản đồ tuyến đường
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
              {/* Top Route Headline */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-700 dark:text-amber-300 text-xs font-mono font-extrabold">
                      {selectedOrder.orderNumber}
                    </span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {selectedOrder.customerName || 'Khách hàng'} · {selectedOrder.customerPhone || 'Chưa có SĐT'}
                    </span>
                    {(() => {
                      const kMeta = getKitchenAcceptanceMeta(selectedOrder);
                      return (
                        <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1 ${kMeta.badgeClass}`}>
                          <ChefHat className="w-3 h-3" />
                          <span>{kMeta.shortLabel}</span>
                        </span>
                      );
                    })()}
                  </div>
                  <div className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                    <span>
                      Từ <strong className="text-amber-700 dark:text-amber-300">{storeLocation.address}</strong> →{' '}
                      <strong className="text-sky-700 dark:text-cyan-300">{selectedOrder.customerAddress}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(() => {
                    const custTel = buildTelHref(selectedOrder.customerPhone);
                    return custTel ? (
                      <a
                        href={custTel}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>Gọi Khách Hàng</span>
                      </a>
                    ) : null;
                  })()}
                  <button
                    type="button"
                    onClick={() => setInvoiceModalOrderId(selectedOrder.id)}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-cyan-500 hover:from-amber-400 hover:to-cyan-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Hóa Đơn &amp; QR Thanh Toán</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void fetchRouteForOrder(selectedOrder, true)}
                    disabled={isLoadingRoute}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 ${isLoadingRoute ? 'animate-spin' : ''}`} />
                    <span>Tính lại đường</span>
                  </button>
                  {osmDirectionsUrl && (
                    <a
                      href={osmDirectionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-xs font-bold text-sky-800 dark:text-cyan-200 inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Mở Map lớn</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Direct Call & Phone Update Bar (Customer <-> Delivery) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl bg-slate-50 dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800 p-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-sky-700 dark:text-cyan-300 inline-flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" />
                      <span>SĐT Khách Hàng: {selectedOrder.customerPhone || 'Chưa có'}</span>
                    </span>
                    {onUpdateOrderPhones && (
                      <button
                        type="button"
                        onClick={() => setEditingCustomerPhone((v) => !v)}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-[11px] font-bold text-sky-700 dark:text-cyan-300 cursor-pointer"
                      >
                        {editingCustomerPhone ? 'Đóng' : 'Cập nhật SĐT khách'}
                      </button>
                    )}
                  </div>
                  {editingCustomerPhone ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="tel"
                        value={customerPhoneDraft}
                        onChange={(e) => setCustomerPhoneDraft(e.target.value)}
                        placeholder="Nhập SĐT khách hàng..."
                        className="flex-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-cyan-400"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!sanitizeDialablePhone(customerPhoneDraft)) {
                            setPhoneFeedback('SĐT khách chưa hợp lệ.');
                            return;
                          }
                          onUpdateOrderPhones?.(selectedOrder.id, {
                            customerPhone: customerPhoneDraft.trim(),
                          });
                          setEditingCustomerPhone(false);
                          setPhoneFeedback('Đã cập nhật SĐT khách hàng.');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                      >
                        Lưu
                      </button>
                    </div>
                  ) : (
                    (() => {
                      const custHref = buildTelHref(selectedOrder.customerPhone);
                      return custHref ? (
                        <a
                          href={custHref}
                          className="w-full py-1.5 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow transition-colors"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>Gọi Khách Hàng ({selectedOrder.customerPhone})</span>
                        </a>
                      ) : (
                        <div className="text-[11px] text-amber-700 dark:text-amber-300">
                          Hãy nhấn &ldquo;Cập nhật SĐT khách&rdquo; để gọi thoại nhanh.
                        </div>
                      );
                    })()
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5" />
                      <span>
                        SĐT Giao Hàng:{' '}
                        {selectedOrder.deliveryDriverPhone || driverPhoneInput || 'Chưa cập nhật'}
                      </span>
                    </span>
                    {(() => {
                      const drvHref = buildTelHref(
                        selectedOrder.deliveryDriverPhone || driverPhoneInput
                      );
                      return drvHref ? (
                        <a
                          href={drvHref}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1 shadow"
                        >
                          <PhoneCall className="w-3 h-3" />
                          <span>Gọi Giao Hàng</span>
                        </a>
                      ) : null;
                    })()}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="tel"
                      value={driverPhoneInput}
                      onChange={(e) => setDriverPhoneInput(e.target.value)}
                      placeholder="Nhập SĐT tài xế giao hàng..."
                      className="flex-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (driverPhoneInput.trim() && !sanitizeDialablePhone(driverPhoneInput)) {
                          setPhoneFeedback('SĐT giao hàng chưa hợp lệ.');
                          return;
                        }
                        saveDriverProfile({
                          driverName: driverInput.trim(),
                          driverPhone: driverPhoneInput.trim(),
                        });
                        onUpdateOrderPhones?.(selectedOrder.id, {
                          deliveryDriverName: driverInput.trim() || undefined,
                          deliveryDriverPhone: driverPhoneInput.trim(),
                        });
                        setPhoneFeedback('Đã lưu SĐT giao hàng và đồng bộ cho khách.');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Cập nhật SĐT</span>
                    </button>
                  </div>
                  {phoneFeedback && (
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">{phoneFeedback}</div>
                  )}
                </div>
              </div>

              {/* Distance & Road Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-cyan-500/35 px-4 py-3">
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                    <Route className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                    <span>Tổng số km giao hàng</span>
                  </div>
                  <div className="text-xl font-extrabold text-sky-700 dark:text-cyan-300 mt-0.5 tabular-nums">
                    {isLoadingRoute
                      ? 'Đang tính...'
                      : activeRoute
                      ? `${activeRoute.distanceKm} km`
                      : selectedOrder.deliveryDistanceKm !== undefined
                      ? `${selectedOrder.deliveryDistanceKm} km`
                      : '---'}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-amber-500/35 px-4 py-3">
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    <span>Thời gian dự kiến</span>
                  </div>
                  <div className="text-xl font-extrabold text-amber-700 dark:text-amber-300 mt-0.5 tabular-nums">
                    {isLoadingRoute
                      ? '...'
                      : activeRoute
                      ? `${activeRoute.durationMinutes} phút`
                      : selectedOrder.deliveryDurationMinutes !== undefined
                      ? `${selectedOrder.deliveryDurationMinutes} phút`
                      : '---'}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 px-4 py-3">
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">Tuyến đường chính</div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1 line-clamp-2 leading-snug">
                    {activeRoute?.roadSummary || selectedOrder.deliveryRouteSummary || 'Đang xác định tuyến đường...'}
                  </div>
                </div>
              </div>

              {routeError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-500/40 text-rose-800 dark:text-rose-200 text-xs">
                  {routeError}
                </div>
              )}

              {activeRoute?.note && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-[11px]">
                  {activeRoute.note}
                </div>
              )}

              {/* Interactive Map */}
              {(() => {
                const liveDriverPos =
                  localDriverGps ||
                  (typeof selectedOrder.deliveryDriverLat === 'number' &&
                  typeof selectedOrder.deliveryDriverLng === 'number'
                    ? {
                        lat: selectedOrder.deliveryDriverLat,
                        lng: selectedOrder.deliveryDriverLng,
                        driverName:
                          selectedOrder.deliveryDriverName || globalDriver?.driverName,
                        updatedAt: selectedOrder.deliveryDriverUpdatedAt,
                      }
                    : globalDriver
                    ? {
                        lat: globalDriver.lat,
                        lng: globalDriver.lng,
                        driverName:
                          selectedOrder.deliveryDriverName || globalDriver.driverName,
                        updatedAt: globalDriver.updatedAt,
                      }
                    : null);
                const liveRemainingKm =
                  liveDriverPos && activeRoute
                    ? Number(
                        haversineKm(
                          liveDriverPos.lat,
                          liveDriverPos.lng,
                          activeRoute.destination.lat,
                          activeRoute.destination.lng
                        ).toFixed(2)
                      )
                    : null;

                return (
                  <>
                    {liveRemainingKm !== null && (
                      <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/35 text-xs text-emerald-800 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Radio className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-pulse" />
                          <span>
                            Tài xế đang cách điểm giao{' '}
                            <strong className="text-slate-900 dark:text-white font-mono">{liveRemainingKm} km</strong>
                          </span>
                        </span>
                        {liveDriverPos?.updatedAt && (
                          <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                            Cập nhật GPS: {liveDriverPos.updatedAt}
                          </span>
                        )}
                      </div>
                    )}
                    <DeliveryRouteMap
                      route={activeRoute}
                      storeName={storeLocation.storeName}
                      customerName={selectedOrder.customerName || 'Khách hàng'}
                      driverLocation={
                        liveDriverPos
                          ? {
                              lat: liveDriverPos.lat,
                              lng: liveDriverPos.lng,
                              driverName:
                                driverInput.trim() ||
                                selectedOrder.deliveryDriverName ||
                                globalDriver?.driverName,
                              updatedAt: liveDriverPos.updatedAt,
                            }
                          : null
                      }
                    />
                  </>
                );
              })()}

              {/* Turn-by-turn Street Instructions */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-700 dark:text-cyan-300 flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Lộ trình đi theo đường nào ({activeRoute?.steps.length || 0} chặng)</span>
                  </h3>
                  {activeRoute && (
                    <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                      {activeRoute.mode === 'osrm-live' ? 'Đường bộ thực tế' : 'Ước lượng khoảng cách'}
                    </span>
                  )}
                </div>

                {activeRoute && activeRoute.steps.length > 0 ? (
                  <ol className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                    {activeRoute.steps.map((step, idx) => (
                      <li
                        key={`${idx}-${step.streetName}`}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800/80 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="shrink-0">
                            {renderStepIcon(step.maneuverType, step.maneuverModifier)}
                          </span>
                          <span className="text-slate-800 dark:text-slate-200 leading-snug">{step.instruction}</span>
                        </div>
                        <span className="text-[11px] font-mono text-sky-700 dark:text-cyan-300 shrink-0 tabular-nums">
                          {step.distanceMeters >= 1000
                            ? `${(step.distanceMeters / 1000).toFixed(2)} km`
                            : `${step.distanceMeters} m`}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <div className="text-xs text-slate-500 py-3">
                    {isLoadingRoute ? 'Đang tải hướng dẫn từng tuyến đường...' : 'Chưa có dữ liệu từng chặng.'}
                  </div>
                )}
              </div>

              {/* Order Items + Dispatch Actions */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Chi tiết đơn ({selectedOrder.items.reduce((s, i) => s + i.quantity, 0)} món)
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                        selectedOrder.status === 'PAID'
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-400/40'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400/40'
                      }`}
                    >
                      {selectedOrder.status === 'PAID'
                        ? `Đã thanh toán (${
                            selectedOrder.paymentMethod === 'VIETQR'
                              ? 'VietQR'
                              : selectedOrder.paymentMethod === 'CASH'
                              ? 'Tiền mặt'
                              : 'Đã thu'
                          })`
                        : 'Chờ khách thanh toán'}
                    </span>
                  </div>
                  <span className="font-extrabold text-amber-700 dark:text-amber-300 text-sm tabular-nums">
                    Tổng thu: {formatVnd(selectedOrder.total)}
                  </span>
                </div>

                <div className="space-y-1 text-xs">
                  {selectedOrder.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2 text-slate-700 dark:text-slate-300"
                    >
                      <div className="min-w-0">
                        <div>
                          <strong className="text-slate-900 dark:text-white">{item.quantity}x</strong> {item.name}
                          {item.size ? ` (${item.size})` : ''}
                        </div>
                        {item.toppings && item.toppings.length > 0 && (
                          <div className="text-[10px] text-amber-300/90 font-mono">
                            + Topping:{' '}
                            {item.toppings
                              .map((t) =>
                                t.price > 0 ? `${t.name} (+${formatVnd(t.price)})` : t.name
                              )
                              .join(', ')}
                          </div>
                        )}
                      </div>
                      <span className="font-mono text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                        {formatVnd(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                  {selectedOrder.note && (
                    <div className="text-[11px] text-sky-700 dark:text-cyan-300 italic pt-1">
                      Ghi chú khách: {selectedOrder.note}
                    </div>
                  )}
                </div>

                {canManageDelivery && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={driverInput}
                        onChange={(e) => setDriverInput(e.target.value)}
                        placeholder="Tên nhân viên giao hàng / Shipper..."
                        className="flex-1 min-w-[180px] rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                      />
                      <button
                        type="button"
                        onClick={() => setInvoiceModalOrderId(selectedOrder.id)}
                        className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>
                          {selectedOrder.status === 'PAID'
                            ? 'Xem Hóa Đơn'
                            : 'Hóa Đơn & QR Thanh Toán'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          saveDriverProfile({
                            driverName: driverInput.trim(),
                            driverPhone: driverPhoneInput.trim(),
                          });
                          onUpdateOrderDeliveryStatus(
                            selectedOrder.id,
                            'PREPARING',
                            {
                              deliveryDriverName: driverInput.trim() || undefined,
                              deliveryDriverPhone: driverPhoneInput.trim() || undefined,
                            }
                          );
                        }}
                        className="px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-sky-800 dark:text-cyan-200 text-xs font-bold cursor-pointer"
                      >
                        Đang chuẩn bị
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          saveDriverProfile({
                            driverName: driverInput.trim(),
                            driverPhone: driverPhoneInput.trim(),
                          });
                          onUpdateOrderDeliveryStatus(
                            selectedOrder.id,
                            'DELIVERING',
                            {
                              deliveryDriverName: driverInput.trim() || undefined,
                              deliveryDriverPhone: driverPhoneInput.trim() || undefined,
                            }
                          );
                          if (!localDriverGps) {
                            handleCaptureGpsOnce();
                          }
                        }}
                        className="px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Xuất phát giao đơn</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          saveDriverProfile({
                            driverName: driverInput.trim(),
                            driverPhone: driverPhoneInput.trim(),
                          });
                          onUpdateOrderDeliveryStatus(selectedOrder.id, 'DELIVERED', {
                            deliveryDriverName: driverInput.trim() || defaultDriverName || undefined,
                            deliveryDriverPhone: driverPhoneInput.trim() || undefined,
                          });
                          onUpdateOrderStatus?.(selectedOrder.id, 'PAID');
                        }}
                        className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <PackageCheck className="w-3.5 h-3.5" />
                        <span>Xác Nhận Giao Thành Công</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateOrderDeliveryStatus(selectedOrder.id, 'CANCELLED');
                          onUpdateOrderStatus?.(selectedOrder.id, 'CANCELLED');
                        }}
                        className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Hủy đơn</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Delivery Order Invoice + VietQR Payment + Confirm Delivery Modal */}
      {invoiceOrder && (
        <FnbPaymentModal
          isOpen={Boolean(invoiceOrder)}
          title={`Hóa Đơn Giao Đơn · ${invoiceOrder.orderNumber}`}
          subtitle={`${invoiceOrder.customerName || 'Khách hàng'} · ${
            invoiceOrder.customerPhone || ''
          } · ${invoiceOrder.customerAddress || ''}`}
          invoiceNumber={invoiceOrder.orderNumber}
          tableName={invoiceOrder.tableName}
          customerName={invoiceOrder.customerName}
          customerPhone={invoiceOrder.customerPhone}
          cashierName={driverInput.trim() || defaultDriverName}
          items={invoiceOrder.items}
          subtotal={invoiceOrder.subtotal}
          transferMemo={`GD ${invoiceOrder.orderNumber} ${invoiceOrder.customerName || ''}`}
          initialMethod="VIETQR"
          bankConfig={activeBankConfig}
          onUpdateBankConfig={onUpdateBankConfig}
          canEditBank={isAdmin}
          deliveryMode={true}
          alreadyPaid={invoiceOrder.status === 'PAID'}
          paidMethod={invoiceOrder.paymentMethod}
          paidAt={invoiceOrder.paidAt}
          initialCashTendered={invoiceOrder.cashTendered}
          isDelivered={resolveEffectiveDeliveryStatus(invoiceOrder) === 'DELIVERED'}
          onConfirmDeliverySuccess={() => {
            onUpdateOrderDeliveryStatus(invoiceOrder.id, 'DELIVERED', {
              deliveryDriverName: driverInput.trim() || defaultDriverName || undefined,
            });
          }}
          onClose={() => setInvoiceModalOrderId(null)}
          onConfirmPayment={(method, discount, meta) => {
            if (onSettleOrder) {
              onSettleOrder(invoiceOrder.id, method, discount, {
                cashTendered: meta?.cashTendered,
                changeAmount: meta?.changeAmount,
                transferRef: meta?.transferRef,
                bankShortName: meta?.bankShortName || activeBankConfig.bankShortName,
                accountNumber: meta?.accountNumber || activeBankConfig.accountNumber,
                cashierName: meta?.cashierName || driverInput.trim() || defaultDriverName,
              });
            } else {
              onUpdateOrderStatus?.(invoiceOrder.id, 'PAID');
            }
          }}
        />
      )}
    </div>
  );
};
