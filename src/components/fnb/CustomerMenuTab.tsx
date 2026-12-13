import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Coffee,
  CupSoda,
  UtensilsCrossed,
  Croissant,
  Search,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  X,
  Check,
  CheckCircle2,
  Clock,
  Sparkles,
  LogIn,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Receipt,
  MapPin,
  AlertTriangle,
  Truck,
  UserPlus,
  UserCheck,
  LogOut,
  FolderPlus,
  Tag,
  QrCode,
  Camera,
  BellRing,
  Share2,
  Gift,
  Navigation,
  Edit3,
  Loader2,
} from 'lucide-react';
import {
  FnbOrderItem,
  FnbOrderRecord,
  FnbOrderStatus,
  FnbStaffCallRecord,
  FnbStoreLocationConfig,
  FnbTableRecord,
  MenuCategory,
  MenuCategoryRecord,
  MenuItemRecord,
  ShareDiscountConfig,
  UserAccount,
} from '../../types';
import {
  DEFAULT_MENU_CATEGORIES,
  FNB_HERO_IMAGE,
  TOPPING_OPTIONS,
  isMenuItemNew,
  isMenuItemSoldOut,
  sanitizeMenuImageUrl,
} from '../../data/fnbData';
import { AdminAddMenuItemModal, AdminManageCategoriesModal } from './AdminFnbModals';
import { CustomerAuthModal } from './CustomerAuthModal';
import { CustomerProfileModal } from './CustomerProfileModal';
import { CustomerTableQrScannerModal } from './CustomerTableQrScannerModal';
import { CustomerMobileBottomNav, CustomerMobileNavTab } from './CustomerMobileBottomNav';
import { FlyingCartItemData, FlyingCartItemOverlay } from './FlyingCartItemOverlay';
import { resolveApiUrl } from '../../lib/apiBase';
import { ThemeWeatherTogglePill } from '../common/ThemeWeatherTogglePill';
import { HeaderSkyBackdrop } from '../common/HeaderSkyBackdrop';
import {
  buildSocialShareUrl,
  getShareableMenuUrl,
  useSyncedShareDiscountConfig,
} from '../../lib/shareDiscount';
import { LiveOrderTrackingSection } from './LiveOrderTrackingSection';
import { LiveDriverBeacon } from '../../lib/liveDeliveryTracking';
import {
  loadStoreLocationConfig,
  normalizePhoneUsername,
} from '../../lib/storeLocation';

interface CustomerMenuTabProps {
  menuItems: MenuItemRecord[];
  menuCategories?: MenuCategoryRecord[];
  tables: FnbTableRecord[];
  orders: FnbOrderRecord[];
  selectedTableId: string;
  onSelectTableId: (tableId: string) => void;
  onSubmitOrder: (payload: {
    tableId: string;
    orderType?: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
    customerName?: string;
    customerPhone?: string;
    customerAddress?: string;
    customerLat?: number;
    customerLng?: number;
    customerUsername?: string;
    note?: string;
    items: FnbOrderItem[];
    discount?: number;
    shareCount?: number;
    sharePlatforms?: string[];
  }) => FnbOrderRecord;
  isGuestMode?: boolean;
  isAdmin?: boolean;
  currentUser?: UserAccount | null;
  shareDiscountConfig?: ShareDiscountConfig;
  onRegisterCustomer?: (payload: {
    fullName: string;
    phone: string;
    address: string;
    password: string;
    lat?: number;
    lng?: number;
  }) => Promise<{ ok: boolean; error?: string; user?: UserAccount }>;
  onCustomerLogin?: (
    phone: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; user?: UserAccount }>;
  onUpdateCustomerProfile?: (payload: {
    fullName: string;
    phone: string;
    address: string;
    lat?: number;
    lng?: number;
    locationNote?: string;
  }) => Promise<{ ok: boolean; error?: string; user?: UserAccount }>;
  onCustomerLogout?: () => void;
  onAddMenuItem?: (item: MenuItemRecord) => void;
  onAddMenuCategory?: (category: MenuCategoryRecord) => void;
  onDeleteMenuCategory?: (categoryId: string) => void;
  onBackToLogin?: () => void;
  staffCalls?: FnbStaffCallRecord[];
  onCallStaff?: (payload: {
    tableId: string;
    customerName?: string;
    note?: string;
  }) => FnbStaffCallRecord | void;
  storeLocation?: FnbStoreLocationConfig;
  globalDriver?: LiveDriverBeacon;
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
}

const getCategoryIcon = (categoryId: string, supportsDrink?: boolean): React.ComponentType<{ className?: string }> => {
  if (categoryId === 'ALL') return Sparkles;
  if (categoryId === 'COFFEE') return Coffee;
  if (categoryId === 'TEA') return CupSoda;
  if (categoryId === 'FOOD') return UtensilsCrossed;
  if (categoryId === 'PASTRY') return Croissant;
  return supportsDrink ? CupSoda : Tag;
};

const ORDER_STATUS_LABEL: Record<FnbOrderStatus, { text: string; className: string }> = {
  PENDING: {
    text: 'Chờ bếp/bar nhận',
    className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  PREPARING: {
    text: 'Đang pha chế / nấu',
    className: 'bg-cyan-500/15 text-sky-700 dark:text-cyan-300 border-cyan-500/30',
  },
  READY: {
    text: 'Sẵn sàng phục vụ',
    className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  SERVED: {
    text: 'Đã lên món',
    className: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  },
  PAID: {
    text: 'Đã thanh toán',
    className: 'bg-slate-200 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border-slate-600/40',
  },
  CANCELLED: {
    text: 'Đã hủy',
    className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  },
};

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

export const CustomerMenuTab: React.FC<CustomerMenuTabProps> = ({
  menuItems,
  menuCategories,
  tables,
  orders,
  selectedTableId,
  onSelectTableId,
  onSubmitOrder,
  isGuestMode = false,
  isAdmin = false,
  currentUser = null,
  shareDiscountConfig: externalShareDiscountConfig,
  onRegisterCustomer,
  onCustomerLogin,
  onUpdateCustomerProfile,
  onCustomerLogout,
  onAddMenuItem,
  onAddMenuCategory,
  onDeleteMenuCategory,
  onBackToLogin,
  staffCalls = [],
  onCallStaff,
  storeLocation,
  globalDriver,
  onUpdateOrderPhones,
  onUpdateOrderCoords,
}) => {
  const isCustomerAccount = currentUser?.role === 'customer';
  const resolvedStoreLocation = useMemo(
    () => storeLocation || loadStoreLocationConfig(),
    [storeLocation]
  );
  const shareConfig = useSyncedShareDiscountConfig(externalShareDiscountConfig);
  const categories =
    menuCategories && menuCategories.length > 0 ? menuCategories : DEFAULT_MENU_CATEGORIES;
  const categoryTabs = useMemo(
    () => [
      { id: 'ALL' as const, label: 'Tất Cả', icon: Sparkles },
      ...categories.map((cat) => ({
        id: cat.id,
        label: cat.name,
        icon: getCategoryIcon(cat.id, cat.supportsDrinkOptions),
      })),
    ],
    [categories]
  );

  const [activeCategory, setActiveCategory] = useState<'ALL' | MenuCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlySignature, setOnlySignature] = useState(false);
  const [showAddMenuModal, setShowAddMenuModal] = useState(false);
  const [showManageCategoriesModal, setShowManageCategoriesModal] = useState(false);
  const [customerModalMode, setCustomerModalMode] = useState<'register' | 'login' | null>(null);
  const [showCustomerProfileModal, setShowCustomerProfileModal] = useState(false);
  const [isLocatingCartGps, setIsLocatingCartGps] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [promoSlideIndex, setPromoSlideIndex] = useState(0);
  const [promoPaused, setPromoPaused] = useState(false);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const hasUrlTableParam = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get('table')?.trim());
    } catch {
      return false;
    }
  }, []);

  const [hasScannedTable, setHasScannedTable] = useState<boolean>(() => hasUrlTableParam);
  const [activeMobileTab, setActiveMobileTab] = useState<string>(() =>
    hasUrlTableParam ? 'ALL' : 'table_qr'
  );
  // Auto open camera scanner as initial state when customer enters without a table
  const [showMobileTableQrScanner, setShowMobileTableQrScanner] = useState<boolean>(
    () => !hasUrlTableParam && !isAdmin
  );
  const [scannedTableToast, setScannedTableToast] = useState<{ name: string; zone: string } | null>(
    null
  );

  const customerMobileTabs: CustomerMobileNavTab[] = useMemo(() => {
    return [
      { id: 'table_qr', label: 'Quét QR', Icon: QrCode },
      { id: 'ALL', label: 'Tất cả', Icon: Sparkles },
      { id: 'COFFEE', label: 'Cà phê', Icon: Coffee },
      { id: 'TEA', label: 'Trà', Icon: CupSoda },
      { id: 'FOOD', label: 'Món Âu', Icon: UtensilsCrossed },
      { id: 'PASTRY', label: 'Bánh ngọt', Icon: Croissant },
    ];
  }, []);

  const handleTableScannedSuccess = (table: FnbTableRecord) => {
    onSelectTableId(table.id);
    setServiceMode('DINE_IN');
    setHasScannedTable(true);
    setActiveMobileTab('ALL');
    setActiveCategory('ALL');
    setShowMobileTableQrScanner(false);
    try {
      localStorage.setItem('customer_saved_table_id', table.id);
      const url = new URL(window.location.href);
      url.searchParams.set('menu', '1');
      url.searchParams.set('table', table.id);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
    setScannedTableToast({ name: table.name, zone: table.zone });
    window.setTimeout(() => setScannedTableToast(null), 5000);
  };

  const [serviceMode, setServiceMode] = useState<'DINE_IN' | 'TAKEAWAY' | 'DELIVERY'>(() => {
    if (isCustomerAccount || selectedTableId === 'DELIVERY') return 'DELIVERY';
    if (selectedTableId === 'TAKEAWAY') return 'TAKEAWAY';
    return 'DINE_IN';
  });

  // Cart state
  const [cart, setCart] = useState<FnbOrderItem[]>([]);
  const [customerName, setCustomerName] = useState(() =>
    isCustomerAccount ? currentUser?.fullName || '' : ''
  );
  const [customerPhone, setCustomerPhone] = useState(() =>
    isCustomerAccount ? currentUser?.phone || currentUser?.username || '' : ''
  );
  const [customerAddress, setCustomerAddress] = useState(() =>
    isCustomerAccount ? currentUser?.address || '' : ''
  );
  const [customerLat, setCustomerLat] = useState<number | undefined>(() =>
    isCustomerAccount ? currentUser?.lat : undefined
  );
  const [customerLng, setCustomerLng] = useState<number | undefined>(() =>
    isCustomerAccount ? currentUser?.lng : undefined
  );
  const [orderNote, setOrderNote] = useState('');
  const [cartError, setCartError] = useState<string | null>(null);
  const [showMobileCart, setShowMobileCart] = useState(false);
  const [lastSubmittedOrder, setLastSubmittedOrder] = useState<FnbOrderRecord | null>(null);
  const [showOrderTracker, setShowOrderTracker] = useState<boolean>(() => isCustomerAccount);
  useEffect(() => {
    if (isCustomerAccount) {
      setShowOrderTracker(true);
    }
  }, [isCustomerAccount]);
  const [shareCount, setShareCount] = useState(0);
  const [sharedPlatforms, setSharedPlatforms] = useState<string[]>([]);
  const [shareDiscountToast, setShareDiscountToast] = useState<string | null>(null);
  const [soldOutAlert, setSoldOutAlert] = useState<{ itemName: string; message: string } | null>(
    null
  );
  const soldOutTimerRef = React.useRef<number | null>(null);

  // Add-to-cart flying animation & card confirmation feedback state
  const [flyingItems, setFlyingItems] = useState<FlyingCartItemData[]>([]);
  const [justAddedMap, setJustAddedMap] = useState<Record<string, boolean>>({});
  const [cartBumping, setCartBumping] = useState(false);
  const cardImageRefs = React.useRef<Map<string, HTMLDivElement>>(new Map());
  const mobileCartTargetRef = React.useRef<HTMLButtonElement | null>(null);
  const desktopCartTargetRef = React.useRef<HTMLDivElement | null>(null);
  const justAddedTimersRef = React.useRef<Record<string, number>>({});
  const cartBumpTimerRef = React.useRef<number | null>(null);

  // Item customization modal state
  const [customizingItem, setCustomizingItem] = useState<MenuItemRecord | null>(null);
  const [customSize, setCustomSize] = useState<'S' | 'M' | 'L'>('M');
  const [customSugar, setCustomSugar] = useState('70%');
  const [customIce, setCustomIce] = useState('Đá vừa');
  const [customToppings, setCustomToppings] = useState<Array<{ name: string; price: number }>>([]);
  const [customNote, setCustomNote] = useState('');
  const [customQty, setCustomQty] = useState(1);

  const triggerSoldOutNotice = (itemName: string, customMessage?: string) => {
    if (soldOutTimerRef.current) {
      window.clearTimeout(soldOutTimerRef.current);
    }
    setSoldOutAlert({
      itemName,
      message: customMessage || 'Món hiện tại đã bán hết, vui lòng chọn món khác!',
    });
    soldOutTimerRef.current = window.setTimeout(() => {
      setSoldOutAlert(null);
      soldOutTimerRef.current = null;
    }, 4500);
  };

  React.useEffect(() => {
    return () => {
      if (soldOutTimerRef.current) {
        window.clearTimeout(soldOutTimerRef.current);
      }
      Object.values(justAddedTimersRef.current).forEach((t) => window.clearTimeout(t));
      if (cartBumpTimerRef.current) {
        window.clearTimeout(cartBumpTimerRef.current);
      }
    };
  }, []);

  const triggerAddToCartMotion = React.useCallback((item: MenuItemRecord) => {
    // 1. Flash card & morph button to ✓ Đã thêm
    setJustAddedMap((prev) => ({ ...prev, [item.id]: true }));
    if (justAddedTimersRef.current[item.id]) {
      window.clearTimeout(justAddedTimersRef.current[item.id]);
    }
    justAddedTimersRef.current[item.id] = window.setTimeout(() => {
      setJustAddedMap((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      delete justAddedTimersRef.current[item.id];
    }, 1500);

    // 2. Measure start card image rect & target visible cart badge center
    const sourceEl = cardImageRefs.current.get(item.id);
    if (!sourceEl || typeof window === 'undefined') return;
    const sRect = sourceEl.getBoundingClientRect();
    if (sRect.width <= 0 || sRect.height <= 0) return;

    let targetPoint = {
      x: window.innerWidth - 76,
      y: window.innerHeight - 122,
    };

    const desktopTarget = desktopCartTargetRef.current;
    const mobileTarget = mobileCartTargetRef.current;
    if (desktopTarget) {
      const dRect = desktopTarget.getBoundingClientRect();
      if (dRect.width > 0 && dRect.height > 0) {
        targetPoint = {
          x: dRect.left + dRect.width / 2,
          y: dRect.top + dRect.height / 2,
        };
      }
    }
    if (
      mobileTarget &&
      (!desktopTarget || desktopTarget.getBoundingClientRect().width === 0)
    ) {
      const mRect = mobileTarget.getBoundingClientRect();
      if (mRect.width > 0 && mRect.height > 0) {
        targetPoint = {
          x: mRect.left + 32,
          y: mRect.top + mRect.height / 2,
        };
      }
    }

    const flyId = `fly-${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setFlyingItems((prev) => [
      ...prev,
      {
        id: flyId,
        imageUrl: item.imageUrl,
        name: item.name,
        category: item.category,
        startRect: {
          left: sRect.left,
          top: sRect.top,
          width: sRect.width,
          height: sRect.height,
        },
        targetPoint,
      },
    ]);
  }, []);

  const handleFlyingItemComplete = React.useCallback((flyId: string) => {
    setFlyingItems((prev) => prev.filter((f) => f.id !== flyId));
    setCartBumping(true);
    if (cartBumpTimerRef.current) {
      window.clearTimeout(cartBumpTimerRef.current);
    }
    cartBumpTimerRef.current = window.setTimeout(() => {
      setCartBumping(false);
      cartBumpTimerRef.current = null;
    }, 360);
  }, []);

  React.useEffect(() => {
    if (isCustomerAccount && currentUser) {
      setCustomerName(currentUser.fullName || '');
      setCustomerPhone(currentUser.phone || currentUser.username || '');
      setCustomerAddress(currentUser.address || '');
      setCustomerLat(currentUser.lat);
      setCustomerLng(currentUser.lng);
      setServiceMode('DELIVERY');
      if (selectedTableId !== 'DELIVERY') {
        onSelectTableId('DELIVERY');
      }
    }
  }, [
    isCustomerAccount,
    currentUser?.username,
    currentUser?.fullName,
    currentUser?.phone,
    currentUser?.address,
    currentUser?.lat,
    currentUser?.lng,
  ]);

  React.useEffect(() => {
    if (selectedTableId === 'DELIVERY') {
      setServiceMode('DELIVERY');
    } else if (selectedTableId === 'TAKEAWAY') {
      setServiceMode('TAKEAWAY');
    } else if (!isCustomerAccount) {
      setServiceMode('DINE_IN');
    }
  }, [selectedTableId, isCustomerAccount]);

  const handleServiceModeChange = (nextMode: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY') => {
    setServiceMode(nextMode);
    setCartError(null);
    if (nextMode === 'DELIVERY') {
      onSelectTableId('DELIVERY');
    } else if (nextMode === 'TAKEAWAY') {
      onSelectTableId('TAKEAWAY');
    } else {
      const firstPhysicalTable =
        tables.find((t) => t.id !== 'DELIVERY' && t.id !== 'TAKEAWAY')?.id || 'B01';
      onSelectTableId(firstPhysicalTable);
    }
  };

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) || tables[0],
    [tables, selectedTableId]
  );

  const [staffCallToast, setStaffCallToast] = useState<{
    tableName: string;
    staffName?: string;
    isError?: boolean;
    message?: string;
  } | null>(null);
  const [callCooldownUntil, setCallCooldownUntil] = useState<number>(0);

  const activeCallForSelectedTable = useMemo(
    () =>
      selectedTable
        ? staffCalls.find((c) => c.tableId === selectedTable.id && c.status === 'PENDING')
        : undefined,
    [staffCalls, selectedTable]
  );

  const handleCallStaffClick = () => {
    if (!onCallStaff) return;
    const nowMs = Date.now();
    if (nowMs < callCooldownUntil) return;

    if (!selectedTable || selectedTable.id === 'DELIVERY' || selectedTable.id === 'TAKEAWAY') {
      setStaffCallToast({
        tableName: 'Chưa chọn bàn',
        isError: true,
        message: 'Vui lòng chọn hoặc quét mã QR bàn ngồi trước khi gọi nhân viên phục vụ!',
      });
      window.setTimeout(() => setStaffCallToast(null), 4000);
      if (typeof window !== 'undefined' && window.innerWidth < 640) {
        setShowMobileTableQrScanner(true);
      }
      return;
    }

    const created = onCallStaff({
      tableId: selectedTable.id,
      customerName: customerName.trim() || currentUser?.fullName || undefined,
    });
    const staffName =
      (created && created.assignedStaffName) || selectedTable.assignedStaffName;

    setCallCooldownUntil(nowMs + 3000);
    setStaffCallToast({
      tableName: selectedTable.name,
      staffName,
      message: staffName
        ? `Đã báo nhân viên ${staffName} ra phục vụ ${selectedTable.name}.`
        : `Đã gửi thông báo gọi nhân viên đến Trang chủ & Bếp cho ${selectedTable.name}.`,
    });
    window.setTimeout(() => setStaffCallToast(null), 5000);
  };

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (activeCategory !== 'ALL' && item.category !== activeCategory) return false;
      if (onlySignature && !item.isSignature) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.nameEn || '').toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [menuItems, activeCategory, onlySignature, searchQuery]);

  const promoItems = useMemo(() => {
    const available = menuItems.filter((item) => !isMenuItemSoldOut(item));
    const sorted = [...available].sort((a, b) => {
      const aNew = isMenuItemNew(a, nowMs) ? 1 : 0;
      const bNew = isMenuItemNew(b, nowMs) ? 1 : 0;
      if (aNew !== bNew) return bNew - aNew;
      const aSig = a.isSignature ? 1 : 0;
      const bSig = b.isSignature ? 1 : 0;
      if (aSig !== bSig) return bSig - aSig;
      return 0;
    });
    return sorted.slice(0, 8);
  }, [menuItems, nowMs]);

  useEffect(() => {
    if (promoItems.length <= 1 || promoPaused) return;
    const timer = window.setInterval(() => {
      setPromoSlideIndex((prev) => (prev + 1) % promoItems.length);
    }, 4800);
    return () => window.clearInterval(timer);
  }, [promoItems.length, promoPaused]);

  const safePromoIndex = promoItems.length > 0 ? promoSlideIndex % promoItems.length : 0;
  const activePromoItem = promoItems[safePromoIndex] || null;
  const activePromoIsNew = activePromoItem ? isMenuItemNew(activePromoItem, nowMs) : false;

  const customerAccountOrders = useMemo(() => {
    if (!isCustomerAccount || !currentUser) return [] as FnbOrderRecord[];
    const userLower = currentUser.username.trim().toLowerCase();
    const userPhoneNorm = normalizePhoneUsername(currentUser.phone || currentUser.username);
    return orders.filter((o) => {
      if (o.customerUsername && o.customerUsername.trim().toLowerCase() === userLower) {
        return true;
      }
      if (o.customerPhone && userPhoneNorm) {
        const ordPhoneNorm = normalizePhoneUsername(o.customerPhone);
        if (ordPhoneNorm && ordPhoneNorm === userPhoneNorm) {
          return true;
        }
      }
      return false;
    });
  }, [orders, isCustomerAccount, currentUser]);

  const activeTableOrders = useMemo(
    () =>
      orders.filter((o) => {
        if (o.status === 'PAID' || o.status === 'CANCELLED') return false;
        if (isCustomerAccount && currentUser) {
          const userLower = currentUser.username.trim().toLowerCase();
          const userPhoneNorm = normalizePhoneUsername(currentUser.phone || currentUser.username);
          return (
            o.customerUsername?.trim().toLowerCase() === userLower ||
            (Boolean(o.customerPhone) &&
              Boolean(userPhoneNorm) &&
              normalizePhoneUsername(o.customerPhone || '') === userPhoneNorm)
          );
        }
        return o.tableId === (selectedTable?.id || selectedTableId);
      }),
    [orders, selectedTable, selectedTableId, isCustomerAccount, currentUser]
  );

  const trackingOrdersForDisplay = useMemo(() => {
    if (isCustomerAccount && customerAccountOrders.length > 0) {
      return customerAccountOrders;
    }
    if (lastSubmittedOrder && !activeTableOrders.some((o) => o.id === lastSubmittedOrder.id)) {
      return [lastSubmittedOrder, ...activeTableOrders];
    }
    return activeTableOrders;
  }, [isCustomerAccount, customerAccountOrders, lastSubmittedOrder, activeTableOrders]);

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
    [cart]
  );

  const shareMenuUrl = useMemo(
    () => getShareableMenuUrl(selectedTable?.id || selectedTableId),
    [selectedTable?.id, selectedTableId]
  );
  const shareMessageText =
    shareConfig.shareMessage ||
    'Đồ uống ngon & không gian cực chill tại QUỲNH TEA! Đặt món ngay để nhận ưu đãi giảm giá trực tiếp vào hóa đơn.';
  const isSharePromoActive = shareConfig.enabled && shareConfig.discountPerShare > 0;
  const maxSharesLimit = shareConfig.maxSharesPerOrder;
  const remainingShareSlots =
    maxSharesLimit > 0 ? Math.max(0, maxSharesLimit - shareCount) : null;
  const canApplyMoreShareDiscount =
    isSharePromoActive && (maxSharesLimit === 0 || shareCount < maxSharesLimit);

  const cartShareDiscount = useMemo(() => {
    if (!isSharePromoActive || shareCount <= 0) return 0;
    const rawDiscount = shareCount * shareConfig.discountPerShare;
    return cartSubtotal > 0 ? Math.min(cartSubtotal, rawDiscount) : rawDiscount;
  }, [isSharePromoActive, shareCount, shareConfig.discountPerShare, cartSubtotal]);

  const cartNetTotal = useMemo(
    () => Math.max(0, cartSubtotal - Math.min(cartSubtotal, cartShareDiscount)),
    [cartSubtotal, cartShareDiscount]
  );

  const handleSocialShareAction = (platformLabel: string) => {
    if (!isSharePromoActive) return;
    if (maxSharesLimit > 0 && shareCount >= maxSharesLimit) {
      setShareDiscountToast(
        `Đơn này đã đạt tối đa ${maxSharesLimit} lần chia sẻ giảm giá (-${formatVnd(
          maxSharesLimit * shareConfig.discountPerShare
        )}).`
      );
      window.setTimeout(() => setShareDiscountToast(null), 4000);
      return;
    }
    const nextCount = shareCount + 1;
    setShareCount(nextCount);
    setSharedPlatforms((prev) => [...prev, platformLabel]);
    setShareDiscountToast(
      `Đã chia sẻ lên ${platformLabel} · Giảm thêm -${formatVnd(
        shareConfig.discountPerShare
      )} (Tổng giảm đơn: -${formatVnd(nextCount * shareConfig.discountPerShare)})`
    );
    window.setTimeout(() => setShareDiscountToast(null), 4500);
  };

  const handleNativeOrCopyShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'QUỲNH TEA · Bistro, Tea & Cafe',
          text: shareMessageText,
          url: shareMenuUrl,
        });
        handleSocialShareAction('App MXH');
        return;
      } catch {
        // user cancelled or unsupported -> fallback copy link
      }
    }
    try {
      await navigator.clipboard?.writeText(`${shareMessageText} ${shareMenuUrl}`);
    } catch {
      // ignore clipboard errors
    }
    handleSocialShareAction('Sao chép Link');
  };

  const getCartQtyForMenu = (menuItemId: string) =>
    cart.filter((c) => c.menuItemId === menuItemId).reduce((sum, c) => sum + c.quantity, 0);

  const getAvailableToAdd = (item: MenuItemRecord): number => {
    if (isMenuItemSoldOut(item)) return 0;
    if (typeof item.stockQuantity !== 'number') return Infinity;
    return Math.max(0, item.stockQuantity - getCartQtyForMenu(item.id));
  };

  const openCustomizeModal = (item: MenuItemRecord) => {
    if (isMenuItemSoldOut(item)) {
      triggerSoldOutNotice(item.name);
      return;
    }
    const availableLeft = getAvailableToAdd(item);
    if (availableLeft <= 0) {
      triggerSoldOutNotice(
        item.name,
        `Món "${item.name}" hiện tại đã bán hết số lượng còn lại (tối đa ${item.stockQuantity} phần), vui lòng chọn món khác!`
      );
      return;
    }
    setCustomizingItem(item);
    setCustomSize('M');
    setCustomSugar('70%');
    setCustomIce('Đá vừa');
    setCustomToppings([]);
    setCustomNote('');
    setCustomQty(1);
  };

  const quickAddItem = (item: MenuItemRecord) => {
    if (isMenuItemSoldOut(item)) {
      triggerSoldOutNotice(item.name);
      return;
    }
    const availableLeft = getAvailableToAdd(item);
    if (availableLeft <= 0) {
      triggerSoldOutNotice(
        item.name,
        `Món "${item.name}" hiện tại đã bán hết số lượng còn lại (tối đa ${item.stockQuantity} phần), vui lòng chọn món khác!`
      );
      return;
    }
    if (item.supportsDrinkOptions) {
      openCustomizeModal(item);
      return;
    }
    const newEntry: FnbOrderItem = {
      id: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      menuItemId: item.id,
      name: item.name,
      category: item.category,
      unitPrice: item.price,
      quantity: 1,
    };
    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (c) => c.menuItemId === item.id && !c.note && !c.size && (!c.toppings || c.toppings.length === 0)
      );
      if (existingIdx >= 0) {
        return prev.map((c, idx) =>
          idx === existingIdx ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, newEntry];
    });
    triggerAddToCartMotion(item);
  };

  const toggleTopping = (topping: { name: string; price: number }) => {
    setCustomToppings((prev) =>
      prev.some((t) => t.name === topping.name)
        ? prev.filter((t) => t.name !== topping.name)
        : [...prev, topping]
    );
  };

  const getCustomUnitPrice = (): number => {
    if (!customizingItem) return 0;
    const base =
      customizingItem.sizePrices?.[customSize] ?? customizingItem.price;
    const toppingTotal = customToppings.reduce((s, t) => s + t.price, 0);
    return base + toppingTotal;
  };

  const handleConfirmCustomize = () => {
    if (!customizingItem) return;
    const availableLeft = getAvailableToAdd(customizingItem);
    if (availableLeft <= 0) {
      setCustomizingItem(null);
      triggerSoldOutNotice(customizingItem.name);
      return;
    }
    const safeQty = Math.min(customQty, availableLeft);
    if (safeQty <= 0) {
      triggerSoldOutNotice(customizingItem.name);
      return;
    }
    const unitPrice = getCustomUnitPrice();
    const itemToAdd: FnbOrderItem = {
      id: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      menuItemId: customizingItem.id,
      name: customizingItem.name,
      category: customizingItem.category,
      unitPrice,
      quantity: safeQty,
      size: customizingItem.supportsDrinkOptions ? customSize : undefined,
      sugar: customizingItem.supportsDrinkOptions ? customSugar : undefined,
      ice: customizingItem.supportsDrinkOptions ? customIce : undefined,
      toppings: customToppings.length > 0 ? customToppings : undefined,
      note: customNote.trim() || undefined,
    };
    const addedSourceItem = customizingItem;
    setCart((prev) => [...prev, itemToAdd]);
    setCustomizingItem(null);
    triggerAddToCartMotion(addedSourceItem);
  };

  const updateCartItemQty = (id: string, delta: number) => {
    if (delta > 0) {
      const target = cart.find((c) => c.id === id);
      if (target) {
        const menuItem = menuItems.find((m) => m.id === target.menuItemId);
        if (menuItem) {
          if (isMenuItemSoldOut(menuItem)) {
            triggerSoldOutNotice(menuItem.name);
            return;
          }
          if (
            typeof menuItem.stockQuantity === 'number' &&
            getCartQtyForMenu(menuItem.id) + delta > menuItem.stockQuantity
          ) {
            triggerSoldOutNotice(
              menuItem.name,
              `Món "${menuItem.name}" chỉ còn ${menuItem.stockQuantity} phần, vui lòng chọn món khác!`
            );
            return;
          }
        }
      }
    }
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeCartItem = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCartError(null);
    if (cart.length === 0) return;

    if (serviceMode === 'DELIVERY') {
      if (!customerName.trim()) {
        setCartError('Vui lòng nhập họ tên khách hàng nhận đơn.');
        return;
      }
      if (customerPhone.replace(/\D/g, '').length < 9) {
        setCartError('Vui lòng nhập số điện thoại liên hệ hợp lệ (tối thiểu 9 số).');
        return;
      }
      if (customerAddress.trim().length < 6) {
        setCartError('Vui lòng nhập địa chỉ giao hàng chi tiết để cửa hàng lập bản đồ giao đơn.');
        return;
      }
    }

    // Validate live stock before placing order
    const qtyByMenuId = new Map<string, number>();
    for (const c of cart) {
      qtyByMenuId.set(c.menuItemId, (qtyByMenuId.get(c.menuItemId) || 0) + c.quantity);
    }
    for (const [menuId, totalQty] of qtyByMenuId.entries()) {
      const menuItem = menuItems.find((m) => m.id === menuId);
      if (!menuItem) continue;
      if (isMenuItemSoldOut(menuItem)) {
        triggerSoldOutNotice(menuItem.name);
        return;
      }
      if (typeof menuItem.stockQuantity === 'number' && totalQty > menuItem.stockQuantity) {
        triggerSoldOutNotice(
          menuItem.name,
          `Món "${menuItem.name}" chỉ còn ${menuItem.stockQuantity} phần, vui lòng điều chỉnh hoặc chọn món khác!`
        );
        return;
      }
    }

    const resolvedTableId =
      serviceMode === 'DELIVERY'
        ? 'DELIVERY'
        : serviceMode === 'TAKEAWAY'
        ? 'TAKEAWAY'
        : selectedTable?.id && selectedTable.id !== 'DELIVERY' && selectedTable.id !== 'TAKEAWAY'
        ? selectedTable.id
        : tables.find((t) => t.id !== 'DELIVERY' && t.id !== 'TAKEAWAY')?.id || 'B01';

    const created = onSubmitOrder({
      tableId: resolvedTableId,
      orderType: serviceMode,
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
      customerAddress: serviceMode === 'DELIVERY' ? customerAddress.trim() : undefined,
      customerLat: serviceMode === 'DELIVERY' ? customerLat ?? currentUser?.lat : undefined,
      customerLng: serviceMode === 'DELIVERY' ? customerLng ?? currentUser?.lng : undefined,
      customerUsername: isCustomerAccount ? currentUser?.username : undefined,
      note:
        [
          orderNote.trim(),
          serviceMode === 'DELIVERY' && currentUser?.locationNote
            ? `Vị trí: ${currentUser.locationNote}`
            : '',
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
      items: cart,
      discount: cartShareDiscount > 0 ? Math.min(cartSubtotal, cartShareDiscount) : undefined,
      shareCount: shareCount > 0 ? shareCount : undefined,
      sharePlatforms: sharedPlatforms.length > 0 ? sharedPlatforms : undefined,
    });
    setLastSubmittedOrder(created);
    setCart([]);
    setShareCount(0);
    setSharedPlatforms([]);
    setOrderNote('');
    setShowMobileCart(false);
    setShowOrderTracker(true);
  };

  const renderFallbackArtwork = (category: MenuCategory) => {
    const Icon =
      category === 'COFFEE'
        ? Coffee
        : category === 'TEA'
        ? CupSoda
        : category === 'FOOD'
        ? UtensilsCrossed
        : Croissant;
    const gradient =
      category === 'COFFEE'
        ? 'from-amber-950/90 via-stone-900 to-slate-950 text-amber-300'
        : category === 'TEA'
        ? 'from-emerald-950/90 via-teal-950 to-slate-950 text-emerald-300'
        : category === 'FOOD'
        ? 'from-orange-950/90 via-rose-950/70 to-slate-950 text-orange-300'
        : 'from-yellow-950/80 via-amber-950/70 to-slate-950 text-amber-200';
    return (
      <div
        className={`w-full h-full bg-gradient-to-br ${gradient} flex flex-col items-center justify-center gap-2`}
      >
        <Icon className="w-10 h-10 opacity-85" />
        <span className="text-[10px] font-semibold tracking-wider uppercase opacity-70">
          QUỲNH TEA Kitchen
        </span>
      </div>
    );
  };

  const renderCartContent = () => (
    <form onSubmit={handleCheckoutSubmit} className="flex flex-col flex-1 min-h-0 h-full overflow-hidden">
      <div className="px-4 py-3 border-b border-emerald-500/20 flex items-center justify-between gap-2 shrink-0 pr-12 xl:pr-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            ref={desktopCartTargetRef}
            className={`w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/45 flex items-center justify-center text-emerald-300 shrink-0 transition-transform duration-300 ${
              cartBumping ? 'scale-125 bg-emerald-400 text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.6)]' : 'scale-100'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">Đơn Chọn Món</h3>
            <p className="text-[11px] text-emerald-200/80 truncate">
              {selectedTable?.name || 'Mang Về'} · {cartCount} món
            </p>
          </div>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => setCart([])}
            className="text-[11px] text-rose-600 dark:text-rose-400 hover:text-rose-300 font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            Xóa hết
          </button>
        )}
      </div>

      {/* Scrollable Middle Area: Cart Items + Service Mode & Customer Info */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y custom-scrollbar px-4 py-3 space-y-3">
        {/* Cart Items */}
        {cart.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <Coffee className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Chưa có món nào trong đơn của bạn.
            </p>
            <p className="text-[11px] text-slate-500">
              Chọn đồ uống hoặc món ăn bên cạnh để gửi trực tiếp tới Quầy Bar &amp; Bếp.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {cart.map((item) => {
              const matchedMenu = menuItems.find((m) => m.id === item.menuItemId);
              const thumbUrl = matchedMenu ? sanitizeMenuImageUrl(matchedMenu.imageUrl) : undefined;
              return (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/75 border border-emerald-500/20 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    {thumbUrl && (
                      <img
                        src={thumbUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover border border-slate-300 dark:border-slate-700/80 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        {item.name}
                      </div>
                      {(item.size || item.sugar || item.ice) && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          {[
                            item.size ? `Size ${item.size}` : null,
                            item.sugar ? `Đường ${item.sugar}` : null,
                            item.ice,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      )}
                      {item.toppings && item.toppings.length > 0 && (
                        <div className="text-[11px] text-amber-300/90 mt-0.5">
                          +{' '}
                          {item.toppings
                            .map((t) =>
                              t.price > 0 ? `${t.name} (+${formatVnd(t.price)})` : t.name
                            )
                            .join(', ')}
                        </div>
                      )}
                      {item.note && (
                        <div className="text-[11px] text-cyan-300/90 italic mt-0.5">
                          Ghi chú: {item.note}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      className="p-1 rounded text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                      title="Xóa món"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => updateCartItemQty(item.id, -1)}
                        className="w-6 h-6 rounded flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartItemQty(item.id, 1)}
                        className="w-6 h-6 rounded flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                      {formatVnd(item.unitPrice * item.quantity)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Table Selector & Customer Info */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Hình thức phục vụ
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px]">
              {(
                [
                  { id: 'DINE_IN', label: 'Tại Bàn' },
                  { id: 'TAKEAWAY', label: 'Mang Về' },
                  { id: 'DELIVERY', label: 'Giao Tận Nơi' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleServiceModeChange(opt.id)}
                  className={`py-1.5 px-2 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    serviceMode === opt.id
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {serviceMode === 'DINE_IN' && (
            <div>
              <select
                value={selectedTable?.id || selectedTableId}
                onChange={(e) => {
                  onSelectTableId(e.target.value);
                  setHasScannedTable(true);
                }}
                className="w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-amber-400 cursor-pointer"
              >
                {tables
                  .filter((t) => t.id !== 'TAKEAWAY' && t.id !== 'DELIVERY')
                  .map((t) => (
                    <option key={t.id} value={t.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                      {t.name} ({t.zone})
                      {t.status === 'OCCUPIED'
                        ? ' · Đang có khách'
                        : t.status === 'RESERVED'
                        ? ' · Đã đặt trước'
                        : ' · Trống chờ khách'}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={serviceMode === 'DELIVERY' ? 'Họ tên người nhận *' : 'Tên khách (tuỳ chọn)'}
              className="w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder={serviceMode === 'DELIVERY' ? 'SĐT nhận hàng *' : 'SĐT (nếu mang về)'}
              className="w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          {serviceMode === 'DELIVERY' && (
            <div className="space-y-2">
              <textarea
                rows={2}
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                placeholder="Địa chỉ giao hàng chi tiết (số nhà, tên đường, quận/huyện...) *"
                className="w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 resize-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-[10.5px]">
                <span className="text-slate-700 dark:text-slate-300 truncate font-mono tabular-nums">
                  {typeof customerLat === 'number' && typeof customerLng === 'number'
                    ? `GPS: ${customerLat.toFixed(4)}, ${customerLng.toFixed(4)}`
                    : 'Chưa ghim vị trí GPS'}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isLocatingCartGps}
                    onClick={() => {
                      if (typeof navigator === 'undefined' || !navigator.geolocation) return;
                      setIsLocatingCartGps(true);
                      navigator.geolocation.getCurrentPosition(
                        async (pos) => {
                          const nextLat = Number(pos.coords.latitude.toFixed(6));
                          const nextLng = Number(pos.coords.longitude.toFixed(6));
                          setCustomerLat(nextLat);
                          setCustomerLng(nextLng);
                          try {
                            const res = await fetch(resolveApiUrl('/api/delivery-route'), {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                action: 'REVERSE_GEOCODE',
                                lat: nextLat,
                                lng: nextLng,
                              }),
                            });
                            if (res.ok) {
                              const json = (await res.json()) as {
                                success?: boolean;
                                point?: { displayName?: string };
                              };
                              if (json.success && json.point?.displayName && !customerAddress.trim()) {
                                setCustomerAddress(json.point.displayName);
                              }
                            }
                          } catch {
                            // ignore
                          } finally {
                            setIsLocatingCartGps(false);
                          }
                        },
                        () => {
                          setIsLocatingCartGps(false);
                          setCartError('Không thể lấy GPS. Vui lòng nhập địa chỉ hoặc chọn trên bản đồ.');
                        },
                        { enableHighAccuracy: true, timeout: 10000 }
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isLocatingCartGps ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Navigation className="w-3 h-3" />
                    )}
                    <span>Ghim GPS</span>
                  </button>
                  {isCustomerAccount && onUpdateCustomerProfile && (
                    <button
                      type="button"
                      onClick={() => setShowCustomerProfileModal(true)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-sky-700 dark:text-cyan-300 font-bold cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>Bản đồ</span>
                    </button>
                  )}
                </div>
              </div>
              {!isCustomerAccount && onRegisterCustomer && onCustomerLogin && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-500/10 border border-amber-500/30 px-2.5 py-1.5 text-[11px]">
                  <span className="text-amber-800 dark:text-amber-200 truncate">Đăng ký tài khoản để lưu địa chỉ:</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCustomerModalMode('register')}
                      className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold cursor-pointer"
                    >
                      Đăng ký
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomerModalMode('login')}
                      className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-sky-700 dark:text-cyan-300 font-bold cursor-pointer"
                    >
                      Đăng nhập
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer Checkout */}
      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0 bg-slate-50 dark:bg-slate-950/85">
        {cartError && (
          <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/75 border border-rose-500/50 text-rose-800 dark:text-rose-200 text-[11px] font-medium">
            {cartError}
          </div>
        )}

        <input
          type="text"
          value={orderNote}
          onChange={(e) => setOrderNote(e.target.value)}
          placeholder="Ghi chú chung cho bếp / bar (ít ngọt, ra món cùng lúc...)"
          className="w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
        />

        {isSharePromoActive && (
          <div className="p-2.5 rounded-xl bg-gradient-to-r from-pink-50 via-white to-amber-50 dark:from-pink-950/60 dark:via-slate-900 dark:to-amber-950/40 border border-pink-300 dark:border-pink-500/35 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-pink-800 dark:text-pink-200 flex items-center gap-1">
                <Gift className="w-3.5 h-3.5 text-pink-600 dark:text-pink-400 shrink-0" />
                <span>Chia sẻ MXH giảm -{formatVnd(shareConfig.discountPerShare)}/lần</span>
              </span>
              <span className="text-[10px] font-mono text-amber-700 dark:text-amber-300 font-bold shrink-0">
                {shareCount > 0
                  ? `Đã dùng ${shareCount}${maxSharesLimit > 0 ? `/${maxSharesLimit}` : ''} lượt`
                  : maxSharesLimit > 0
                  ? `Tối đa ${maxSharesLimit} lần`
                  : 'Không giới hạn'}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  { id: 'facebook', label: 'FB', name: 'Facebook', cls: 'bg-blue-600/80 hover:bg-blue-500 text-white' },
                  { id: 'zalo', label: 'Zalo', name: 'Zalo', cls: 'bg-sky-600/80 hover:bg-sky-500 text-white' },
                  { id: 'threads', label: 'Threads', name: 'Threads', cls: 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white border border-slate-600' },
                  { id: 'telegram', label: 'Tele', name: 'Telegram', cls: 'bg-cyan-600/80 hover:bg-cyan-500 text-white' },
                ] as const
              ).map((p) => (
                <a
                  key={p.id}
                  href={buildSocialShareUrl(p.id, shareMenuUrl, shareMessageText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleSocialShareAction(p.name)}
                  className={`py-1.5 rounded-lg text-[10px] font-extrabold text-center transition-colors ${p.cls} ${
                    !canApplyMoreShareDiscount ? 'opacity-60' : ''
                  }`}
                >
                  {p.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => void handleNativeOrCopyShare()}
                className="py-1.5 rounded-lg text-[10px] font-extrabold text-center bg-pink-500/25 hover:bg-pink-500 hover:text-slate-950 border border-pink-400/50 text-pink-800 dark:text-pink-200 cursor-pointer transition-colors"
                title="Chia sẻ qua ứng dụng điện thoại hoặc sao chép link"
              >
                App ĐT
              </button>
            </div>
          </div>
        )}

        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-400">Tổng tạm tính ({cartCount} món)</span>
            <span className="text-sm font-bold text-slate-800 dark:text-slate-200 tabular-nums">
              {formatVnd(cartSubtotal)}
            </span>
          </div>
          {cartShareDiscount > 0 && (
            <div className="flex items-center justify-between text-xs text-pink-700 dark:text-pink-300 font-semibold">
              <span>Giảm chia sẻ MXH ({shareCount} lần)</span>
              <span className="font-mono font-bold tabular-nums">
                -{formatVnd(cartSubtotal > 0 ? Math.min(cartSubtotal, cartShareDiscount) : cartShareDiscount)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200 dark:border-slate-800/80">
            <span className="font-bold text-slate-800 dark:text-slate-200">Thành tiền thanh toán</span>
            <span className="text-base font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
              {formatVnd(cartNetTotal)}
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={cart.length === 0}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-amber-950/40 transition-all cursor-pointer whitespace-nowrap"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Gửi Đơn Đặt Món</span>
        </button>
      </div>
    </form>
  );

  return (
    <div className="min-h-full text-slate-900 dark:text-slate-100 pb-24 xl:pb-8 relative">
      {/* Floating Sold-Out Notification */}
      {soldOutAlert && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] w-[calc(100vw-2rem)] max-w-md rounded-2xl bg-rose-950/95 backdrop-blur-xl border border-rose-400/60 shadow-[0_20px_50px_rgba(136,19,55,0.55)] p-4 flex items-start gap-3 animate-in fade-in slide-in-from-top-4 duration-200"
        >
          <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-extrabold text-white truncate">
              {soldOutAlert.itemName}
            </div>
            <p className="text-xs text-rose-100 mt-0.5 leading-snug font-medium">
              {soldOutAlert.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSoldOutAlert(null)}
            className="p-1 rounded-lg text-rose-200 hover:text-white hover:bg-rose-800/60 cursor-pointer shrink-0"
            title="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Toast Notification when table is scanned & saved */}
      {scannedTableToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-md bg-gradient-to-r from-emerald-600 to-cyan-600 p-0.5 rounded-2xl shadow-2xl animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="bg-slate-950 rounded-[14px] px-4 py-3 flex items-center justify-between gap-3 text-slate-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-white flex items-center gap-1.5">
                  <span>Đã lưu {scannedTableToast.name}</span>
                  <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono">
                    {scannedTableToast.zone}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  Đã tự động gán bàn. Mời quý khách thoải mái chọn món!
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setScannedTableToast(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Toast Notification when customer calls staff */}
      {staffCallToast && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-md p-0.5 rounded-2xl shadow-2xl animate-in fade-in slide-in-from-top-4 duration-300 ${
            staffCallToast.isError
              ? 'bg-gradient-to-r from-amber-500 to-rose-500'
              : 'bg-gradient-to-r from-cyan-500 to-indigo-500'
          }`}
        >
          <div className="bg-slate-950 rounded-[14px] px-4 py-3 flex items-center justify-between gap-3 text-slate-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                  staffCallToast.isError
                    ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                    : 'bg-cyan-500/20 border-cyan-400/40 text-cyan-300'
                }`}
              >
                <BellRing className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-white flex items-center gap-1.5 flex-wrap">
                  <span>
                    {staffCallToast.isError
                      ? 'Vui lòng chọn bàn'
                      : `Đang gọi phục vụ · ${staffCallToast.tableName}`}
                  </span>
                  {staffCallToast.staffName && (
                    <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 text-[10px]">
                      NV: {staffCallToast.staffName}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-300 leading-snug mt-0.5">
                  {staffCallToast.message}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStaffCallToast(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-6 pb-32 sm:pb-16">
        {/* Universal Menu Header with Quỳnh Tea Logo, Sky Backdrop & Theme/Weather Toggle */}
        <div className="relative overflow-hidden rounded-2xl border border-sky-200 dark:border-slate-800/80 bg-[#e8f4fe] dark:bg-[#07111e] px-3.5 sm:px-4 py-3 shadow-sm">
          <HeaderSkyBackdrop />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/app-logo.png"
                alt="QUỲNH TEA"
                referrerPolicy="no-referrer"
                className="w-9 h-9 object-contain rounded-xl bg-white/90 dark:bg-slate-950/75 p-1 border border-amber-400/40 shadow-md"
              />
              <div>
                <div className="text-sm font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                  <span>QUỲNH TEA · BISTRO, TEA &amp; CAFE</span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold uppercase">
                    Menu Điện Tử
                  </span>
                </div>
                <div className="text-[11px] text-slate-700 dark:text-slate-300">
                  Thực đơn chọn món trực tiếp tại bàn, mang về &amp; giao tận nơi
                </div>
              </div>
            </div>

            {isGuestMode && (
              <div className="flex flex-wrap items-center gap-2.5">
                <ThemeWeatherTogglePill />

                {onBackToLogin && (
                  <div className="flex flex-wrap items-center gap-2">
                    {!isCustomerAccount && onRegisterCustomer && onCustomerLogin && (
                      <>
                        <button
                          type="button"
                          onClick={() => setCustomerModalMode('register')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 shadow"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Đăng Ký Khách Hàng</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomerModalMode('login')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/85 hover:bg-white dark:bg-cyan-500/15 dark:hover:bg-cyan-500/25 border border-sky-300 dark:border-cyan-400/40 text-sky-800 dark:text-cyan-200 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>Đăng Nhập Khách</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={onBackToLogin}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/85 hover:bg-white dark:bg-slate-900 dark:hover:bg-slate-800 border border-sky-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <LogIn className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                      <span>Đăng Nhập Nhân Viên / Quản Lý</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Logged-in Customer Account Banner */}
        {isCustomerAccount && currentUser && (
          <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-cyan-500/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-sky-700 dark:text-cyan-300 shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0 text-xs space-y-0.5">
                <div className="font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                  <span>Khách hàng: {currentUser.fullName}</span>
                  <span className="font-mono text-sky-700 dark:text-cyan-300 text-[11px] tabular-nums">
                    {currentUser.phone || currentUser.username}
                  </span>
                </div>
                {currentUser.address && (
                  <div className="text-[11px] text-slate-700 dark:text-slate-300 truncate">
                    Địa chỉ giao: <span className="text-amber-700 dark:text-amber-300">{currentUser.address}</span>
                  </div>
                )}
                <div className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {typeof currentUser.lat === 'number' && typeof currentUser.lng === 'number'
                      ? `Vị trí GPS: ${currentUser.lat.toFixed(5)}, ${currentUser.lng.toFixed(5)}`
                      : 'Chưa ghim tọa độ GPS'}
                  </span>
                  {currentUser.locationNote && (
                    <span className="text-slate-700 dark:text-slate-300 truncate">· {currentUser.locationNote}</span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowOrderTracker((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-400/45 text-emerald-800 dark:text-emerald-200 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>
                  {showOrderTracker
                    ? `Ẩn Theo Dõi Đơn (${customerAccountOrders.length})`
                    : `Theo Dõi Đơn (${customerAccountOrders.length})`}
                </span>
              </button>
              {onUpdateCustomerProfile && (
                <button
                  type="button"
                  onClick={() => setShowCustomerProfileModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500 hover:text-slate-950 border border-cyan-400/45 text-sky-800 dark:text-cyan-200 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Đổi SĐT · Địa Chỉ · Vị Trí</span>
                </button>
              )}
              {onCustomerLogout && (
                <button
                  type="button"
                  onClick={onCustomerLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 hover:bg-rose-100 dark:hover:bg-rose-950/60 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-slate-800 dark:text-slate-200 hover:text-rose-200 text-xs font-semibold cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Đăng Xuất</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Hero Banner */}
        <section className="relative rounded-2xl overflow-hidden border border-amber-500/20 bg-slate-900/80 shadow-2xl">
          <div className="relative h-48 sm:h-60 w-full">
            <img
              src={FNB_HERO_IMAGE}
              alt="Không gian Bistro, Tea & Cafe QUỲNH TEA"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#020810]/95 via-[#020810]/75 to-[#020810]/30" />
            <div className="absolute inset-0 p-5 sm:p-8 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-semibold text-amber-300 tracking-wider uppercase">
                  QUỲNH TEA · Bistro, Tea &amp; Cafe · 07:00 – 23:00
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {onCallStaff && (
                    <button
                      type="button"
                      onClick={handleCallStaffClick}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 transition-all shadow ${
                        activeCallForSelectedTable
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300 animate-pulse'
                          : 'bg-cyan-500/20 hover:bg-cyan-500 hover:text-slate-950 border-cyan-400/60 text-cyan-200'
                      }`}
                      title="Gọi nhân viên phụ trách ra hỗ trợ bàn này"
                    >
                      <BellRing className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {activeCallForSelectedTable ? 'Đang Gọi Phục Vụ...' : 'Gọi Phục Vụ'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowOrderTracker((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950/80 hover:bg-slate-900 border border-amber-400/35 text-amber-200 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Receipt className="w-3.5 h-3.5 text-amber-400" />
                    <span>
                      {isCustomerAccount
                        ? `Đơn của tôi (${customerAccountOrders.length})`
                        : `Đơn bàn hiện tại (${activeTableOrders.length})`}
                    </span>
                  </button>
                </div>
              </div>

              <div className="max-w-xl space-y-1.5">
                <h1 className="text-xl sm:text-3xl font-extrabold text-white tracking-tight">
                  Thực Đơn Chọn Món Tại Bàn &amp; Quầy Bar
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Cà phê đặc sản Cầu Đất, trà trái cây ủ lạnh, món Âu Bistro và bánh nướng thủ công. Chọn món trực tiếp để gửi ngay đến Bếp &amp; Barista.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Luxury Dish Promo Slider + Compact Social Share Discount Card */}
        {(activePromoItem || isSharePromoActive) && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            {activePromoItem && (
              <div
                onMouseEnter={() => setPromoPaused(true)}
                onMouseLeave={() => setPromoPaused(false)}
                className={`relative rounded-2xl overflow-hidden border border-amber-400/30 bg-gradient-to-br from-[#07161c] via-[#0b1f27] to-[#040c10] shadow-[0_14px_38px_rgba(0,0,0,0.45)] flex flex-col justify-between ${
                  isSharePromoActive ? 'lg:col-span-7 xl:col-span-8' : 'lg:col-span-12'
                }`}
              >
                {/* Ambient gold & emerald rim glow + luxury diagonal shimmer */}
                <div className="pointer-events-none absolute -top-16 -right-12 w-48 h-48 rounded-full bg-amber-400/12 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-16 -left-10 w-44 h-44 rounded-full bg-emerald-400/12 blur-3xl" />
                <motion.div
                  aria-hidden="true"
                  initial={{ x: '-140%' }}
                  animate={{ x: '340%' }}
                  transition={{
                    duration: 4.6,
                    repeat: Infinity,
                    repeatDelay: 3.2,
                    ease: 'easeInOut',
                  }}
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-amber-200/10 to-transparent z-10"
                />

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activePromoItem.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    className="relative z-10 p-3 sm:p-3.5 grid grid-cols-12 gap-3 items-center flex-1"
                  >
                    {/* Dish Spotlight Image */}
                    <div
                      onClick={() => openCustomizeModal(activePromoItem)}
                      className="col-span-5 sm:col-span-4 relative aspect-[4/3] sm:aspect-[5/4] rounded-xl overflow-hidden bg-slate-950 border border-amber-300/20 shadow-xl cursor-pointer group"
                    >
                      {sanitizeMenuImageUrl(activePromoItem.imageUrl) ? (
                        <motion.img
                          key={`img-${activePromoItem.id}`}
                          src={sanitizeMenuImageUrl(activePromoItem.imageUrl)}
                          alt={activePromoItem.name}
                          referrerPolicy="no-referrer"
                          initial={{ scale: 1.1 }}
                          animate={{ scale: 1 }}
                          transition={{ duration: 4.8, ease: 'easeOut' }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        renderFallbackArtwork(activePromoItem.category)
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/20" />
                      <div className="absolute top-1.5 left-1.5 flex items-center gap-1 flex-wrap">
                        {activePromoIsNew ? (
                          <span className="px-1.5 py-0.5 rounded bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 text-[9.5px] font-black uppercase tracking-wider shadow">
                            Mới
                          </span>
                        ) : activePromoItem.isSignature ? (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9.5px] font-black uppercase tracking-wider shadow">
                            Signature
                          </span>
                        ) : null}
                      </div>
                      <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-950/80 border border-white/10 text-[9.5px] font-mono text-amber-200">
                        {activePromoItem.code}
                      </span>
                    </div>

                    {/* Dish Editorial Info & Controls */}
                    <div className="col-span-7 sm:col-span-8 min-w-0 flex flex-col justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-amber-300">
                            <Sparkles className="w-3 h-3 shrink-0" />
                            <span>
                              {activePromoIsNew ? 'Món Mới Ra Mắt' : 'Gợi Ý Thượng Hạng'}
                            </span>
                          </span>
                          {promoItems.length > 1 && (
                            <span className="text-[10px] font-mono text-slate-400 tabular-nums shrink-0">
                              {String(safePromoIndex + 1).padStart(2, '0')}/
                              {String(promoItems.length).padStart(2, '0')}
                            </span>
                          )}
                        </div>

                        <h3
                          onClick={() => openCustomizeModal(activePromoItem)}
                          className="text-sm sm:text-base font-extrabold text-white leading-snug line-clamp-1 cursor-pointer hover:text-amber-300 transition-colors"
                        >
                          {activePromoItem.name}
                        </h3>
                        <p className="text-[11px] text-slate-300/90 leading-snug line-clamp-2">
                          {activePromoItem.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="text-sm sm:text-base font-black text-amber-300 tabular-nums">
                            {formatVnd(activePromoItem.price)}
                          </span>
                          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] text-slate-400">
                            <Clock className="w-3 h-3 text-emerald-400" />
                            <span>~{activePromoItem.prepMinutes}p</span>
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {promoItems.length > 1 && (
                            <>
                              <button
                                type="button"
                                aria-label="Món quảng cáo trước"
                                onClick={() =>
                                  setPromoSlideIndex(
                                    (prev) => (prev - 1 + promoItems.length) % promoItems.length
                                  )
                                }
                                className="w-7 h-7 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Món quảng cáo tiếp theo"
                                onClick={() =>
                                  setPromoSlideIndex((prev) => (prev + 1) % promoItems.length)
                                }
                                className="w-7 h-7 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openCustomizeModal(activePromoItem)}
                            className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 hover:brightness-105 text-slate-950 text-[11px] font-black shadow-md shadow-amber-950/50 cursor-pointer whitespace-nowrap active:scale-95 transition-transform"
                          >
                            Đặt ngay
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* Slide Indicator Bar */}
                {promoItems.length > 1 && (
                  <div className="relative z-10 px-3.5 pb-2 flex items-center gap-1.5">
                    {promoItems.map((slide, idx) => {
                      const active = idx === safePromoIndex;
                      return (
                        <button
                          key={slide.id}
                          type="button"
                          aria-label={`Xem món ${slide.name}`}
                          onClick={() => setPromoSlideIndex(idx)}
                          className={`h-1 rounded-full transition-all duration-300 cursor-pointer ${
                            active
                              ? 'flex-[2] bg-gradient-to-r from-amber-400 to-emerald-400'
                              : 'flex-1 bg-white/15 hover:bg-white/30'
                          }`}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Compact Social Share Discount Card */}
            {isSharePromoActive && (
              <div
                className={`rounded-2xl bg-gradient-to-br from-pink-50 via-white to-amber-50 dark:from-pink-950/55 dark:via-slate-900/95 dark:to-amber-950/45 border border-pink-300 dark:border-pink-500/35 px-3 py-2.5 shadow-lg flex flex-col justify-between gap-2 ${
                  activePromoItem ? 'lg:col-span-5 xl:col-span-4' : 'lg:col-span-12'
                }`}
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-pink-500/20 border border-pink-400/40 flex items-center justify-center text-pink-700 dark:text-pink-300 shrink-0">
                      <Gift className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-extrabold text-slate-900 dark:text-white truncate">
                        {shareConfig.promoTitle || 'Chia sẻ QUỲNH TEA'}
                      </div>
                      <div className="text-[10px] text-slate-700 dark:text-slate-300 truncate">
                        {shareCount > 0
                          ? `Đã giảm -${formatVnd(shareCount * shareConfig.discountPerShare)} (${shareCount} lần)`
                          : maxSharesLimit > 0
                          ? `Tối đa ${maxSharesLimit} lần/đơn · Còn ${remainingShareSlots} lượt`
                          : 'Không giới hạn số lần chia sẻ'}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold tabular-nums shrink-0">
                    -{formatVnd(shareConfig.discountPerShare)}/lần
                  </span>
                </div>

                {shareDiscountToast && (
                  <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 leading-tight">
                    {shareDiscountToast}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'facebook', label: 'Facebook', cls: 'bg-blue-600 hover:bg-blue-500 text-white' },
                      { id: 'zalo', label: 'Zalo', cls: 'bg-sky-600 hover:bg-sky-500 text-white' },
                      { id: 'threads', label: 'Threads', cls: 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white border border-slate-600' },
                      { id: 'telegram', label: 'Telegram', cls: 'bg-cyan-600 hover:bg-cyan-500 text-white' },
                    ] as const
                  ).map((p) => (
                    <a
                      key={p.id}
                      href={buildSocialShareUrl(p.id, shareMenuUrl, shareMessageText)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleSocialShareAction(p.label)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-extrabold transition-colors shadow ${p.cls} ${
                        !canApplyMoreShareDiscount ? 'opacity-65' : ''
                      }`}
                    >
                      <Share2 className="w-3 h-3" />
                      <span>{p.label}</span>
                    </a>
                  ))}
                  <button
                    type="button"
                    onClick={() => void handleNativeOrCopyShare()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-pink-500 hover:bg-pink-400 text-slate-950 text-[10px] font-extrabold cursor-pointer transition-colors shadow"
                  >
                    <Share2 className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Active Order Banner / Real-time Map & Kitchen Acceptance Tracker */}
        {(lastSubmittedOrder || (showOrderTracker && trackingOrdersForDisplay.length > 0)) && (
          <section className="space-y-3">
            {lastSubmittedOrder && (
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Đã gửi đơn {lastSubmittedOrder.orderNumber} tới Quầy Bar &amp; Bếp ({lastSubmittedOrder.tableName})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLastSubmittedOrder(null);
                    if (!isCustomerAccount) {
                      setShowOrderTracker(false);
                    }
                  }}
                  className="text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Ẩn thông báo
                </button>
              </div>
            )}

            <LiveOrderTrackingSection
              mode="customer"
              orders={trackingOrdersForDisplay}
              storeLocation={resolvedStoreLocation}
              globalDriver={globalDriver}
              canUpdateDriverPhone={false}
              canUpdateCustomerPhone={true}
              defaultCustomerLat={currentUser?.lat}
              defaultCustomerLng={currentUser?.lng}
              onUpdateOrderPhones={onUpdateOrderPhones}
              onUpdateOrderCoords={onUpdateOrderCoords}
            />
          </section>
        )}

        {/* Main 2-column Workspace: Menu Grid + Persistent Cart */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Filter Bar & Menu Cards */}
          <div className="xl:col-span-8 space-y-5">
            {/* Mobile Step 1 Guide: Quét mã QR chọn bàn trước khi chọn món */}
            {activeMobileTab === 'table_qr' && (
              <div className="sm:hidden rounded-2xl bg-gradient-to-br from-teal-50 via-white to-emerald-50 dark:from-[#092224] dark:via-[#0b2b2e] dark:to-[#041416] border-2 border-teal-400/50 p-4 shadow-xl space-y-3 animate-in fade-in duration-300">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-teal-400 to-emerald-500 flex items-center justify-center text-slate-950 font-black shadow-[0_0_16px_rgba(45,212,191,0.5)] shrink-0">
                    <QrCode className="w-6 h-6" strokeWidth={2.2} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-teal-400/20 text-teal-700 dark:text-teal-300 font-extrabold text-[10px] tracking-wide uppercase">
                        Bước 1 · Bắt buộc
                      </span>
                      <span className="text-[10px] text-slate-600 dark:text-slate-400">
                        {hasScannedTable && selectedTable ? `Đã chọn: ${selectedTable.name}` : 'Chưa quét bàn'}
                      </span>
                    </div>
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">
                      Quét QR chọn bàn
                    </h2>
                    <p className="text-[11px] text-teal-900/80 dark:text-teal-100/80 leading-relaxed mt-0.5">
                      Quý khách vui lòng quét mã QR đặt tại mặt bàn để hệ thống ghi nhận đúng vị trí và phục vụ chính xác.
                    </p>
                  </div>
                </div>

                <div className="pt-1 flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowMobileTableQrScanner(true)}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-300 hover:to-emerald-300 text-slate-950 font-black text-xs inline-flex items-center justify-center gap-2 shadow-lg shadow-teal-950/50 cursor-pointer active:scale-[0.99] transition-transform"
                    >
                      <Camera className="w-4 h-4 shrink-0" />
                      <span>Mở Camera Quét QR Bàn</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMobileTableQrScanner(false);
                        setActiveMobileTab('ALL');
                        setActiveCategory('ALL');
                      }}
                      className="py-2.5 px-3.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs shrink-0 cursor-pointer transition-colors"
                    >
                      Thoát
                    </button>
                  </div>

                  {/* Quick Select Table chips if camera unavailable */}
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400">
                      Hoặc chọn nhanh bàn của bạn:
                    </span>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
                      {tables
                        .filter((t) => t.id !== 'DELIVERY' && t.id !== 'TAKEAWAY')
                        .map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => handleTableScannedSuccess(t)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border shrink-0 cursor-pointer transition-all ${
                              hasScannedTable && selectedTable?.id === t.id
                                ? 'bg-teal-400 text-slate-950 border-teal-300 shadow'
                                : 'bg-white dark:bg-slate-900/90 text-slate-700 dark:text-slate-300 border-teal-500/30 hover:border-teal-400'
                            }`}
                          >
                            {t.name}
                          </button>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Search & Table Quick Pill */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
              <div className="relative flex-1 flex items-center bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-amber-400/70 rounded-xl px-3 py-2">
                <Search className="w-4 h-4 text-slate-500 mr-2 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm cà phê, trà đào, steak, mì ý, bánh..."
                  className="w-full bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs">
                  <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <select
                    value={selectedTable?.id || selectedTableId}
                    onChange={(e) => {
                      onSelectTableId(e.target.value);
                      setHasScannedTable(true);
                    }}
                    className="bg-transparent text-slate-900 dark:text-white font-semibold focus:outline-none cursor-pointer"
                  >
                    {tables.map((t) => (
                      <option key={t.id} value={t.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                {onCallStaff && (
                  <button
                    type="button"
                    onClick={handleCallStaffClick}
                    className={`px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                      activeCallForSelectedTable
                        ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow'
                        : 'bg-cyan-500/15 hover:bg-cyan-500 hover:text-slate-950 border-cyan-400/50 text-sky-800 dark:text-cyan-200'
                    }`}
                    title={
                      selectedTable?.assignedStaffName
                        ? `Gọi nhân viên phụ trách: ${selectedTable.assignedStaffName}`
                        : 'Gọi nhân viên phục vụ tại bàn'
                    }
                  >
                    <BellRing className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {activeCallForSelectedTable
                        ? 'Đã gọi NV'
                        : selectedTable?.assignedStaffName &&
                          selectedTable.id !== 'DELIVERY' &&
                          selectedTable.id !== 'TAKEAWAY'
                        ? `Gọi NV (${selectedTable.assignedStaffName})`
                        : 'Gọi Nhân Viên'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setOnlySignature((prev) => !prev)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    onlySignature
                      ? 'bg-amber-500/20 border-amber-400 text-amber-800 dark:text-amber-200'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Món Đặc Sắc
                </button>

                {isAdmin && onAddMenuCategory && (
                  <button
                    type="button"
                    onClick={() => setShowManageCategoriesModal(true)}
                    className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-800 dark:text-amber-200 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>Nhóm Món</span>
                  </button>
                )}

                {isAdmin && onAddMenuItem && (
                  <button
                    type="button"
                    onClick={() => setShowAddMenuModal(true)}
                    className="px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 shadow"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm Món</span>
                  </button>
                )}
              </div>
            </div>

            {/* Category Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
              {categoryTabs.map((cat) => {
                const Icon = cat.icon;
                const active = activeCategory === cat.id;
                const count =
                  cat.id === 'ALL'
                    ? menuItems.length
                    : menuItems.filter((m) => m.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-950/40'
                        : 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{cat.label}</span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                        active ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Menu Grid */}
            {filteredMenu.length === 0 ? (
              <div className="p-12 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-center space-y-2">
                <Coffee className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Không tìm thấy món phù hợp với từ khóa "{searchQuery}".
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
                {filteredMenu.map((item) => {
                  const soldOut = isMenuItemSoldOut(item);
                  const isNewDish = isMenuItemNew(item, nowMs);
                  const hasStockLimit = typeof item.stockQuantity === 'number';
                  const remainingStock = hasStockLimit ? Math.max(0, item.stockQuantity!) : undefined;
                  const lowStock = !soldOut && remainingStock !== undefined && remainingStock <= 5;

                  const isJustAdded = Boolean(justAddedMap[item.id]);
                  const qtyInCart = getCartQtyForMenu(item.id);

                  return (
                    <article
                      key={item.id}
                      className={`group rounded-2xl bg-white dark:bg-slate-900/80 border overflow-hidden flex flex-col transition-all duration-300 ${
                        isJustAdded
                          ? 'border-emerald-400/80 shadow-[0_0_24px_rgba(16,185,129,0.28)] -translate-y-0.5'
                          : !soldOut
                          ? 'border-slate-200 dark:border-slate-800 hover:border-amber-500/45 hover:-translate-y-0.5'
                          : 'border-rose-500/30 opacity-80'
                      }`}
                    >
                      {/* Visual Image / Artwork */}
                      <div
                        ref={(el) => {
                          if (el) cardImageRefs.current.set(item.id, el);
                          else cardImageRefs.current.delete(item.id);
                        }}
                        onClick={() => openCustomizeModal(item)}
                        className="relative aspect-[4/3] w-full overflow-hidden bg-slate-50 dark:bg-slate-950 cursor-pointer"
                      >
                        {sanitizeMenuImageUrl(item.imageUrl) ? (
                          <img
                            src={sanitizeMenuImageUrl(item.imageUrl)}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className={`w-full h-full object-cover transition-transform duration-500 ${
                              soldOut ? 'grayscale-[55%]' : isJustAdded ? 'scale-105' : 'group-hover:scale-105'
                            }`}
                          />
                        ) : (
                          renderFallbackArtwork(item.category)
                        )}
                        {isJustAdded && (
                          <div className="absolute inset-0 bg-emerald-400/20 ring-2 ring-inset ring-emerald-400/80 pointer-events-none animate-pulse z-10" />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />

                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 flex-wrap z-10">
                          {isNewDish && (
                            <span className="px-2 py-0.5 rounded bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow-[0_2px_10px_rgba(16,185,129,0.5)]">
                              Mới
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded bg-white/90 dark:bg-slate-950/85 border border-slate-300 dark:border-slate-700 text-[10px] font-mono text-slate-800 dark:text-slate-200">
                            {item.code}
                          </span>
                          {item.isSignature && (
                            <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider">
                              Signature
                            </span>
                          )}
                        </div>

                        {remainingStock !== undefined && !soldOut && (
                          <div
                            className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded border text-[10px] font-mono font-bold ${
                              lowStock
                                ? 'bg-amber-50 dark:bg-amber-950/90 border-amber-400/50 text-amber-800 dark:text-amber-200'
                                : 'bg-white/90 dark:bg-slate-950/85 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            Còn {remainingStock}
                          </div>
                        )}

                        {soldOut && (
                          <div className="absolute inset-0 bg-white/70 dark:bg-slate-950/75 backdrop-blur-[2px] flex items-center justify-center p-3">
                            <span className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/95 border border-rose-500/60 text-rose-800 dark:text-rose-200 text-xs font-extrabold uppercase tracking-wider shadow-lg">
                              Đã bán hết
                            </span>
                          </div>
                        )}

                        <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-white/90 dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800 text-[10px] text-slate-700 dark:text-slate-300 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-amber-500 dark:text-amber-400" />
                          <span>{item.prepMinutes} phút</span>
                        </div>
                      </div>

                      {/* Content */}
                      <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between gap-2.5 sm:gap-3">
                        <div className="space-y-1">
                          <h3
                            onClick={() => openCustomizeModal(item)}
                            className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug group-hover:text-amber-300 transition-colors cursor-pointer line-clamp-2"
                          >
                            {item.name}
                          </h3>
                          <p className="text-[10px] sm:text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {item.description}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-1.5">
                          <div>
                            <div className="text-xs sm:text-sm font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
                              {formatVnd(item.price)}
                            </div>
                            {soldOut ? (
                              <div className="text-[9px] sm:text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                                Hết hàng
                              </div>
                            ) : item.supportsDrinkOptions ? (
                              <div className="text-[9px] sm:text-[10px] text-slate-500 hidden sm:block">
                                Tuỳ chọn Size · Đường · Đá
                              </div>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-disabled={soldOut}
                              onClick={() => quickAddItem(item)}
                              className={`inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all duration-300 cursor-pointer whitespace-nowrap ${
                                soldOut
                                  ? 'bg-rose-50 dark:bg-rose-950/80 hover:bg-rose-100 dark:hover:bg-rose-900/80 border border-rose-500/45 text-rose-800 dark:text-rose-200'
                                  : isJustAdded
                                  ? 'bg-emerald-500 text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.55)] scale-105'
                                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 active:scale-95'
                              }`}
                            >
                              {soldOut ? (
                                <>
                                  <AlertTriangle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                  <span>Hết</span>
                                </>
                              ) : isJustAdded ? (
                                <>
                                  <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                                  <span>Đã thêm</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                  <span>
                                    {item.supportsDrinkOptions ? 'Chọn' : 'Thêm'}
                                    {qtyInCart > 0 ? ` (${qtyInCart})` : ''}
                                  </span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Desktop Docked Order Cart */}
          <aside className="hidden xl:flex xl:col-span-4 sticky top-4 self-start rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[calc(100vh-7rem)] min-h-0 flex-col">
            {renderCartContent()}
          </aside>
        </div>
      </div>

      {/* Backdrop when floating cart card is expanded on mobile/tablet */}
      {showMobileCart && (
        <div
          className="xl:hidden fixed inset-0 z-30 bg-black/55 backdrop-blur-[2px] animate-in fade-in duration-200"
          onClick={() => setShowMobileCart(false)}
        />
      )}

      {/* Mobile / Tablet Floating Emerald Cart Pill + Spring Expandable Cart Card */}
      <div className="xl:hidden fixed bottom-[106px] sm:bottom-5 right-3 sm:right-5 z-40 flex flex-col items-end pointer-events-none">
        {/* Expandable Spring Floating Cart Card (Your Cart) */}
        <div
          className={`mb-2.5 w-[min(calc(100vw-1.5rem),390px)] rounded-2xl bg-gradient-to-br from-white via-emerald-50/40 to-sky-50/40 dark:from-[#062925] dark:via-[#061922] dark:to-[#040f18] border border-emerald-400/50 shadow-[0_24px_64px_rgba(15,23,42,0.28)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col min-h-0 origin-bottom-right transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
            showMobileCart
              ? `${
                  cart.length > 0
                    ? 'h-[min(68dvh,calc(100dvh-12.5rem),540px)]'
                    : 'max-h-[min(68dvh,calc(100dvh-12.5rem))]'
                } opacity-100 scale-100 translate-y-0 pointer-events-auto`
              : 'h-0 mb-0 border-0 opacity-0 scale-90 translate-y-4 pointer-events-none'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {showMobileCart && (
            <div className="relative flex flex-col flex-1 min-h-0 h-full overflow-hidden">
              <button
                type="button"
                onClick={() => setShowMobileCart(false)}
                className="absolute top-3 right-3 z-10 p-1.5 rounded-lg bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 cursor-pointer"
                title="Thu gọn đơn"
              >
                <X className="w-4 h-4" />
              </button>
              {renderCartContent()}
            </div>
          )}
        </div>

        {/* Mobile Floating Action Pills: Call Staff + Cart */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {onCallStaff && (
            <button
              type="button"
              onClick={handleCallStaffClick}
              className={`flex items-center gap-1.5 px-3 py-2.5 rounded-full border font-extrabold text-xs shadow-[0_12px_30px_rgba(6,182,212,0.42)] cursor-pointer active:scale-95 transition-all ${
                activeCallForSelectedTable
                  ? 'bg-cyan-400 text-slate-950 border-cyan-200 animate-pulse'
                  : 'bg-white dark:bg-slate-900/95 hover:bg-cyan-500 hover:text-slate-950 text-sky-700 dark:text-cyan-300 border-cyan-400/70'
              }`}
              title="Gọi nhân viên phục vụ bàn"
            >
              <BellRing className="w-4 h-4 shrink-0" />
              <span>{activeCallForSelectedTable ? 'Đang gọi' : 'Gọi NV'}</span>
            </button>
          )}

          {/* Always-present Emerald Floating Cart Pill (Flight destination + Toggle) */}
          <button
            ref={mobileCartTargetRef}
            type="button"
            onClick={() => setShowMobileCart((prev) => !prev)}
            className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 border border-emerald-200/70 shadow-[0_12px_30px_rgba(16,185,129,0.48)] cursor-pointer active:scale-95 transition-all duration-300 ${
              cartBumping ? 'scale-110 ring-4 ring-emerald-300/65' : 'scale-100'
            }`}
          >
            <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-slate-950/15 border border-slate-950/15">
              <ShoppingBag className="w-4 h-4" />
              {cartCount > 0 && (
                <span
                  className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-950 text-emerald-300 text-[10px] font-black flex items-center justify-center tabular-nums shadow transition-transform duration-300 ${
                    cartBumping ? 'scale-125' : 'scale-100'
                  }`}
                >
                  {cartCount}
                </span>
              )}
            </div>

            <div className="text-left leading-tight">
              <div className="text-xs font-extrabold tracking-tight flex items-center gap-1.5">
                <span>{showMobileCart ? 'Thu gọn đơn' : 'Xem Đơn'}</span>
                {cartCount > 0 && (
                  <span className="font-mono font-black tabular-nums">
                    · {formatVnd(cartNetTotal)}
                  </span>
                )}
              </div>
              {cartCount > 0 && (
                <div className="text-[10px] font-bold text-slate-900/85">
                  {selectedTable?.name || 'Mang Về'} · {cartCount} món
                  {cartShareDiscount > 0 ? ` · Đã giảm ${formatVnd(Math.min(cartSubtotal, cartShareDiscount))}` : ''}
                </div>
              )}
            </div>

            <ChevronUp
              className={`w-4 h-4 shrink-0 transition-transform duration-300 ${
                showMobileCart ? 'rotate-180' : 'rotate-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Parabolic Flying Item Overlay */}
      <FlyingCartItemOverlay items={flyingItems} onComplete={handleFlyingItemComplete} />

      {/* Item Customization Modal */}
      {customizingItem && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCustomizingItem(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 overflow-hidden shadow-2xl max-h-[90dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-mono text-amber-700 dark:text-amber-300 uppercase">
                  {customizingItem.code} · {customizingItem.prepMinutes} phút chuẩn bị
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{customizingItem.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setCustomizingItem(null)}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5 overflow-y-auto custom-scrollbar">
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {customizingItem.description}
              </p>

              {/* Size Selector */}
              {customizingItem.supportsDrinkOptions && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Chọn Kích Cỡ (Size)</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['S', 'M', 'L'] as const).map((sz) => {
                      const szPrice =
                        customizingItem.sizePrices?.[sz] ?? customizingItem.price;
                      const active = customSize === sz;
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setCustomSize(sz)}
                          className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-amber-800 dark:text-amber-200'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="text-xs font-bold">Size {sz}</div>
                          <div className="text-[11px] font-mono text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
                            {formatVnd(szPrice)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Sugar & Ice */}
              {customizingItem.supportsDrinkOptions && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Mức Đường</div>
                    <div className="flex flex-wrap gap-1.5">
                      {['0%', '30%', '50%', '70%', '100%'].map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setCustomSugar(level)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            customSugar === level
                              ? 'bg-cyan-500/20 border-cyan-400 text-sky-800 dark:text-cyan-200'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Mức Đá / Nhiệt Độ</div>
                    <div className="flex flex-wrap gap-1.5">
                      {['Nóng', 'Không đá', 'Ít đá', 'Đá vừa', 'Đá riêng'].map((iceOpt) => (
                        <button
                          key={iceOpt}
                          type="button"
                          onClick={() => setCustomIce(iceOpt)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            customIce === iceOpt
                              ? 'bg-cyan-500/20 border-cyan-400 text-sky-800 dark:text-cyan-200'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {iceOpt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Toppings for drinks */}
              {customizingItem.supportsDrinkOptions && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Topping Thêm</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {TOPPING_OPTIONS.map((tp) => {
                      const checked = customToppings.some((t) => t.name === tp.name);
                      return (
                        <button
                          key={tp.name}
                          type="button"
                          onClick={() => toggleTopping(tp)}
                          className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'bg-amber-500/15 border-amber-400 text-amber-800 dark:text-amber-200'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <span className="truncate font-medium">{tp.name}</span>
                          <span className="font-mono text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                            +{formatVnd(tp.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Note */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-900 dark:text-white">Ghi chú món</label>
                <input
                  type="text"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Ví dụ: ít béo, bò chín vừa, không hành..."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-950/60">
              <div className="inline-flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setCustomQty((q) => Math.max(1, q - 1))}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-7 text-center text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {customQty}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const maxAvail = customizingItem ? getAvailableToAdd(customizingItem) : Infinity;
                    if (customQty + 1 > maxAvail) {
                      triggerSoldOutNotice(
                        customizingItem.name,
                        `Món "${customizingItem.name}" chỉ còn ${maxAvail} phần có thể đặt thêm!`
                      );
                      return;
                    }
                    setCustomQty((q) => q + 1);
                  }}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleConfirmCustomize}
                className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-950/40 whitespace-nowrap"
              >
                <span>Thêm Vào Đơn · {formatVnd(getCustomUnitPrice() * customQty)}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {isAdmin && onAddMenuItem && (
        <AdminAddMenuItemModal
          isOpen={showAddMenuModal}
          existingMenuCount={menuItems.length}
          menuCategories={categories}
          onAddMenuCategory={onAddMenuCategory}
          onClose={() => setShowAddMenuModal(false)}
          onSave={onAddMenuItem}
        />
      )}

      {isAdmin && onAddMenuCategory && (
        <AdminManageCategoriesModal
          isOpen={showManageCategoriesModal}
          categories={categories}
          onClose={() => setShowManageCategoriesModal(false)}
          onAddCategory={onAddMenuCategory}
          onDeleteCategory={onDeleteMenuCategory}
        />
      )}

      {onRegisterCustomer && onCustomerLogin && (
        <CustomerAuthModal
          isOpen={customerModalMode !== null}
          initialMode={customerModalMode || 'register'}
          onClose={() => setCustomerModalMode(null)}
          onRegisterCustomer={onRegisterCustomer}
          onCustomerLogin={onCustomerLogin}
        />
      )}

      {isCustomerAccount && currentUser && onUpdateCustomerProfile && (
        <CustomerProfileModal
          isOpen={showCustomerProfileModal}
          customer={currentUser}
          onClose={() => setShowCustomerProfileModal(false)}
          onSaveProfile={onUpdateCustomerProfile}
        />
      )}

      {/* Mobile Curved Notch Bottom Navigation matching Employee Profile design */}
      {(isGuestMode || isCustomerAccount || !isAdmin) && (
        <CustomerMobileBottomNav
          activeTab={activeMobileTab}
          tabs={customerMobileTabs}
          selectedTableName={
            hasScannedTable && selectedTable
              ? selectedTable.id === 'DELIVERY'
                ? 'Giao hàng'
                : selectedTable.id === 'TAKEAWAY'
                ? 'Mang về'
                : selectedTable.name
              : undefined
          }
          onSelectTab={(tabId) => {
            setActiveMobileTab(tabId);
            if (tabId === 'table_qr') {
              setShowMobileTableQrScanner(true);
            } else {
              setActiveCategory(tabId as any);
            }
          }}
        />
      )}

      {/* Live Camera QR Scanner Modal with Table Recognition & Auto-Save */}
      <CustomerTableQrScannerModal
        isOpen={showMobileTableQrScanner}
        tables={tables.filter((t) => t.id !== 'DELIVERY' && t.id !== 'TAKEAWAY')}
        currentTableId={hasScannedTable ? selectedTableId : undefined}
        onClose={() => {
          setShowMobileTableQrScanner(false);
          setActiveMobileTab('ALL');
          setActiveCategory('ALL');
        }}
        onTableSelected={handleTableScannedSuccess}
      />
    </div>
  );
};
