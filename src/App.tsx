import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Sidebar } from './components/common/Sidebar';
import { TopBar, SyncStatusKind } from './components/common/TopBar';
import { Dashboard } from './components/common/Dashboard';
import { Login } from './components/common/Login';
import { PWAPrompt } from './components/common/PWAPrompt';
import { ProductionPlanTab } from './components/common/ProductionPlanTab';
import { ProductionPlanningHub } from './components/common/ProductionPlanningHub';
import { BackupRestore } from './components/common/BackupRestore';
import { DepartmentTimekeepingMatrix } from './components/common/DepartmentTimekeepingMatrix';
import { EmployeeProfile } from './components/hr/EmployeeProfile';
import { AppQRModal } from './components/common/AppQRModal';
import { AppDownloadModal } from './components/common/AppDownloadModal';
import { AttendanceQRKiosk } from './components/common/AttendanceQRKiosk';
import { AdminQRLoginScanner } from './components/common/AdminQRLoginScanner';
import { QrcodeStationLoginGate } from './components/common/QrcodeStationLoginGate';
import { AdminContactFooter } from './components/common/AdminContactFooter';
import { StaffPinGateScreen } from './components/common/StaffPinGateScreen';
import { HeaderSkyBackdrop } from './components/common/HeaderSkyBackdrop';
import { ThemeWeatherTogglePill } from './components/common/ThemeWeatherTogglePill';
import { applyPageSeo } from './lib/seo';
import { staffNeedsFirstPinChange } from './lib/staffPin';
import {
  checkIsQrcodeGateUrl,
  QRCODE_STATION_ACCOUNT,
  updateQrcodeGateUrl,
} from './lib/qrLogin';
import {
  clearActiveSession,
  loadSavedRouteState,
  resolveRestoredSessionUser,
  sanitizeSessionUser,
  saveActiveRouteState,
  saveActiveSession,
} from './lib/sessionPersistence';
import { SecurityGateControl } from './components/security/SecurityGateControl';
import { AppCatalogBrochure } from './components/common/AppCatalogBrochure';
import { QrCode, ShieldOff, LogIn, Loader2, Receipt, Coffee } from 'lucide-react';
import {
  parseStaffQrParamsFromUrl,
  setStaffQrParamsInUrl,
  clearStaffQrParamsFromUrl,
  isStaffQrEnabled,
  getStaffQrToken,
} from './lib/staffQr';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './lib/firebase';
import {
  MATRIX_UPDATED_EVENT,
  deleteEmployeeFromAllMatrixStorage,
  getAllStoredMatrixSnapshots,
  migrateLegacyQrPunchesFromMatrices,
  restoreStoredMatrixSnapshots,
  syncLeaveRegistrationToMatrices,
  removeLeaveRegistrationFromMatrices,
} from './lib/matrixTimekeeping';

// --- RESTAURANT, TEA & CAFE (MENU CHỌN MÓN, BÀN & BẾP, KHO, GIAO ĐƠN) ---
import { CustomerMenuTab } from './components/fnb/CustomerMenuTab';
import { RestaurantPosKitchenTab } from './components/fnb/RestaurantPosKitchenTab';
import { MenuInventoryManagerTab } from './components/fnb/MenuInventoryManagerTab';
import { DeliveryManagementTab } from './components/fnb/DeliveryManagementTab';
import { FnbReceiptModal } from './components/fnb/FnbReceiptModal';
import { PaymentStationTab } from './components/fnb/PaymentStationTab';
import { PaymentStationLoginGate } from './components/common/PaymentStationLoginGate';
import {
  checkIsPaymentStationUrl,
  fetchPaymentStationMeta,
  PAYMENT_STATION_ACCOUNT,
  PaymentStationCheckoutDoc,
  subscribePaymentStationCheckout,
  updatePaymentStationUrl,
} from './lib/paymentStation';
import { numberToVietnameseWords } from './lib/numberToWords';
import {
  FnbBankConfig,
  loadFnbBankConfig,
  normalizeFnbBankConfig,
  saveFnbBankConfig,
} from './lib/vietQr';
import {
  areShareDiscountConfigsEqual,
  loadShareDiscountConfig,
  normalizeShareDiscountConfig,
  saveShareDiscountConfig,
  subscribeShareDiscountConfig,
} from './lib/shareDiscount';
import {
  loadStoreLocationConfig,
  normalizePhoneUsername,
  normalizeStoreLocationConfig,
  saveStoreLocationConfig,
  hashCustomerPassword,
  verifyCustomerPassword,
} from './lib/storeLocation';
import {
  LiveDriverBeacon,
  loadLocalLiveDeliverySnapshot,
  mergeLiveSnapshotIntoOrders,
  publishLiveDeliverySnapshot,
  subscribeLiveDeliverySnapshot,
} from './lib/liveDeliveryTracking';

// --- QUỲNH TEA (NHÂN VIÊN & BẢNG CHẤM CÔNG CỬA HÀNG) ---
import { QuynhTeaStaff } from './components/fnb/QuynhTeaStaff';
import {
  DEFAULT_STORE_DEPARTMENT,
  STORE_MATRIX_BUCKET,
  isHrDepartment,
  isQuynhTeaStoreDepartment,
  normalizeStaffRecord,
} from './lib/departments';

// --- HC & NHÂN SỰ ---
import { HRAnnouncements } from './components/hr/HRAnnouncements';
import { HRStaffManagement } from './components/hr/HRStaffManagement';
import { HRAddStaff } from './components/hr/HRAddStaff';
import { HRContracts } from './components/hr/HRContracts';
import { HRAttendanceDiary } from './components/hr/HRAttendanceDiary';
import { HRTimekeeping } from './components/hr/HRTimekeeping';
import { HROvertime } from './components/hr/HROvertime';
import { HRLeaves } from './components/hr/HRLeaves';
import { HRPayroll } from './components/hr/HRPayroll';
import { HRSalaryTable } from './components/hr/HRSalaryTable';
import { HRSalarySlip } from './components/hr/HRSalarySlip';
import { HRAssets } from './components/hr/HRAssets';
import { HRDocuments } from './components/hr/HRDocuments';
import { HRTraining } from './components/hr/HRTraining';
import { HRAttendanceConfirmation } from './components/hr/HRAttendanceConfirmation';
import {
  LeaveRegistrationWorkbench,
  LEAVE_REGISTRATIONS_STORAGE_KEY,
  migrateLegacyEmployeeLeaves,
} from './components/hr/LeaveFormQTFM007';

// --- ADMIN ---
import { AdminUserManagement } from './components/admin/AdminUserManagement';
import { AdminCustomerManagementTab } from './components/admin/AdminCustomerManagementTab';

import { ribbonData } from './data/ribbonData';
import {
  StaffRecord,
  UserAccount,
  Language,
  ContractRecord,
  OvertimeRecord,
  PayrollRecord,
  SalarySlipRecord,
  EmployeeSalaryConfig,
  HRAnnouncement,
  TimekeepingRecord,
  AssetRecord,
  TrainingRecord,
  DocumentRecord,
  AttendanceRecord,
  AttendanceCorrectionRequest,
  AttendanceConfirmationRecord,
  ProductionPlan,
  SalarySecurityConfig,
  LeaveRegistrationRecord,
  StaffLockType,
  AttendanceStatus,
  SecurityGateLogRecord,
  MenuItemRecord,
  MenuCategoryRecord,
  FnbTableRecord,
  FnbOrderRecord,
  FnbIngredientRecord,
  FnbOrderItem,
  FnbTableStatus,
  FnbOrderStatus,
  FnbDeliveryStatus,
  FnbStoreLocationConfig,
  FnbStaffCallRecord,
  ShareDiscountConfig,
  TableStaffAssignmentMap,
} from './types';
import {
  DEFAULT_MENU_CATEGORIES,
  INITIAL_MENU_ITEMS,
  INITIAL_FNB_TABLES,
  INITIAL_FNB_ORDERS,
  INITIAL_FNB_INGREDIENTS,
  normalizeMenuCategories,
  mergeTrendingMenuItems,
} from './data/fnbData';
import {
  SALARY_SECURITY_STORAGE_KEY,
  normalizeSalarySecurityConfig,
  canUserAccessSalarySlip,
} from './lib/salaryConfig';
import { translations } from './data/locales';
import { INITIAL_USERS, INITIAL_STAFF, INITIAL_ANNOUNCEMENTS } from './data/initialData';
import {
  resolveApiUrl,
  isPackagedAppShell,
  getConfiguredApiBaseUrl,
  setConfiguredApiBaseUrl,
} from './lib/apiBase';
import {
  INSTALLER_LINKS_STORAGE_KEY,
  InstallerDownloadLinks,
  normalizeInstallerLinks,
} from './lib/installerLinks';
import {
  loadLocalStaffCalls,
  publishStaffCallsUpdate,
  STAFF_CALLS_STORAGE_KEY,
  subscribeStaffCalls,
} from './lib/staffCallAlert';

const MAX_VERCEL_BATCH_BYTES = 1_500_000;
const FIRESTORE_MAX_SAFE_BYTES = 950_000;

const loadFromStorage = (key: string, defaultValue: any) => {
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error('Storage Load Error', e);
  }
  return defaultValue;
};

const ensureSeededSystemUsers = (list: UserAccount[]): UserAccount[] => {
  let result = [...list];
  const systemUsernames = ['qrcode', 'an ninh', 'giao đơn'];
  systemUsernames.forEach((sysName) => {
    const exists = result.some((u) => u.username.trim().toLowerCase() === sysName);
    if (!exists) {
      const seed = INITIAL_USERS.find((u) => u.username.trim().toLowerCase() === sysName);
      if (seed) result = [...result, seed];
    }
  });
  return result;
};

const checkIsPublicCatalogUrl = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const catalogParam = (params.get('catalog') || '').toLowerCase();
    const modeParam = (params.get('mode') || '').toLowerCase();
    const hash = (window.location.hash || '').toLowerCase();
    return (
      catalogParam === '1' ||
      catalogParam === 'true' ||
      modeParam === 'catalog' ||
      hash === '#catalog'
    );
  } catch {
    return false;
  }
};

const checkIsPublicMenuUrl = (): { open: boolean; tableId: string } => {
  if (typeof window === 'undefined') return { open: false, tableId: 'B01' };
  try {
    const params = new URLSearchParams(window.location.search);
    const menuParam = (params.get('menu') || '').toLowerCase();
    const tableParam = (params.get('table') || '').trim().toUpperCase();
    const hash = (window.location.hash || '').toLowerCase();
    let savedTable: string | null = null;
    try {
      savedTable = localStorage.getItem('customer_saved_table_id');
    } catch {
      // ignore
    }
    const open =
      menuParam === '1' ||
      menuParam === 'true' ||
      Boolean(tableParam) ||
      hash === '#menu';
    return { open, tableId: tableParam || savedTable || 'B01' };
  } catch {
    return { open: false, tableId: 'B01' };
  }
};

const updatePublicMenuUrl = (open: boolean, tableId?: string) => {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (open) {
      url.searchParams.set('menu', '1');
      if (tableId) {
        url.searchParams.set('table', tableId);
        try {
          localStorage.setItem('customer_saved_table_id', tableId);
        } catch {
          // ignore
        }
      }
      window.history.replaceState({}, '', url.toString());
    } else {
      url.searchParams.delete('menu');
      url.searchParams.delete('table');
      if (url.hash.toLowerCase() === '#menu') {
        url.hash = '';
      }
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore URL errors
  }
};

const updatePublicCatalogUrl = (open: boolean) => {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (open) {
      url.searchParams.set('catalog', '1');
      window.history.replaceState({}, '', url.toString());
    } else {
      url.searchParams.delete('catalog');
      if ((url.searchParams.get('mode') || '').toLowerCase() === 'catalog') {
        url.searchParams.delete('mode');
      }
      if (url.hash.toLowerCase() === '#catalog') {
        url.hash = '';
      }
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore URL errors
  }
};

const checkIsPublicInvoiceUrl = (): { open: boolean; invoiceId: string } => {
  if (typeof window === 'undefined') return { open: false, invoiceId: '' };
  try {
    const params = new URLSearchParams(window.location.search);
    const invoiceParam = (params.get('invoice') || params.get('bill') || '').trim();
    return { open: Boolean(invoiceParam), invoiceId: invoiceParam };
  } catch {
    return { open: false, invoiceId: '' };
  }
};

const updatePublicInvoiceUrl = (open: boolean, invoiceId?: string) => {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (open && invoiceId) {
      url.searchParams.set('invoice', invoiceId);
      window.history.replaceState({}, '', url.toString());
    } else {
      url.searchParams.delete('invoice');
      url.searchParams.delete('bill');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore URL errors
  }
};

export default function App() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatusKind>('idle');
  const [syncDetail, setSyncDetail] = useState<string | null>(null);
  const [showSyncRepairModal, setShowSyncRepairModal] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState<string>(() => getConfiguredApiBaseUrl());
  const [serverTestFeedback, setServerTestFeedback] = useState<string | null>(null);
  const [isTestingServerUrl, setIsTestingServerUrl] = useState(false);
  const isInitialized = useRef(false);

  const [userAccounts, setUserAccounts] = useState<UserAccount[]>(() => {
    const saved = loadFromStorage('app_users', null);
    if (saved && saved.length > 0) return ensureSeededSystemUsers(saved);
    return INITIAL_USERS;
  });

  // --- PERSISTENT STATES (HOME, QUỲNH TEA STAFF/TIMEKEEPING, HC & NS, ADMIN) ---
  const [staffRecords, setStaffRecords] = useState<StaffRecord[]>(() =>
    (loadFromStorage('app_staff_records', INITIAL_STAFF.filter((s) => isQuynhTeaStoreDepartment(s.department))) as StaffRecord[]).map(
      normalizeStaffRecord
    )
  );
  const [hrStaff, setHrStaff] = useState<StaffRecord[]>(() =>
    (loadFromStorage('app_hr_staff', INITIAL_STAFF.filter((s) => isHrDepartment(s.department))) as StaffRecord[]).map(
      normalizeStaffRecord
    )
  );

  const initialSavedRoute = useMemo(() => loadSavedRouteState(), []);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() =>
    resolveRestoredSessionUser(userAccounts, [...staffRecords, ...hrStaff])
  );
  const [qrRouteParams, setQrRouteParams] = useState<{ employeeId: string; token: string } | null>(() =>
    parseStaffQrParamsFromUrl()
  );
  const initialInvoiceRoute = useMemo(() => checkIsPublicInvoiceUrl(), []);
  const [publicInvoiceId, setPublicInvoiceId] = useState<string | null>(() =>
    initialInvoiceRoute.open ? initialInvoiceRoute.invoiceId : null
  );
  const initialMenuRoute = useMemo(() => checkIsPublicMenuUrl(), []);
  const [isPublicCatalogOpen, setIsPublicCatalogOpen] = useState<boolean>(() =>
    checkIsPublicCatalogUrl()
  );
  const [isPublicMenuOpen, setIsPublicMenuOpen] = useState<boolean>(initialMenuRoute.open);
  const [selectedMenuTableId, setSelectedMenuTableId] = useState<string>(() => {
    if (initialMenuRoute.open && initialMenuRoute.tableId) {
      return initialMenuRoute.tableId;
    }
    if (currentUser && initialSavedRoute?.tableId) {
      return initialSavedRoute.tableId;
    }
    return initialMenuRoute.tableId;
  });
  const [isQrcodeGateOpen, setIsQrcodeGateOpen] = useState<boolean>(() =>
    checkIsQrcodeGateUrl()
  );
  const [isPaymentStationOpen, setIsPaymentStationOpen] = useState<boolean>(() =>
    checkIsPaymentStationUrl()
  );
  const [initialSyncDone, setInitialSyncDone] = useState(false);
  const [viewingProfileStaff, setViewingProfileStaff] = useState<StaffRecord | null>(null);
  const [activeTab, setActiveTab] = useState<string>(() => {
    if (currentUser && initialSavedRoute?.tabId) return initialSavedRoute.tabId;
    if (currentUser?.role === 'customer' || currentUser?.role === 'guest') return 'fnb_menu';
    if (currentUser?.role === 'payment_kiosk') return 'payment_station';
    if (currentUser?.role === 'security') return 'security';
    if (currentUser?.role === 'delivery') return 'delivery';
    return 'home';
  });
  const [activeItem, setActiveItem] = useState<string>(() => {
    if (currentUser && initialSavedRoute?.itemId) return initialSavedRoute.itemId;
    if (currentUser?.role === 'staff') return 'personal_profile';
    if (currentUser?.role === 'customer' || currentUser?.role === 'guest') return 'customer_menu';
    if (currentUser?.role === 'qrcode') return 'qr_attendance_kiosk';
    if (currentUser?.role === 'payment_kiosk') return 'payment_kiosk';
    if (currentUser?.role === 'security') return 'security_gate_log';
    if (currentUser?.role === 'delivery') return 'fnb_delivery_orders';
    return 'dashboard_home';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() =>
    loadFromStorage('app_sidebar_collapsed', true)
  );
  const [showAppQR, setShowAppQR] = useState(false);
  const [showAppDownloadModal, setShowAppDownloadModal] = useState(false);
  const language: Language = 'vi';
  const [verifiedQrPins, setVerifiedQrPins] = useState<Record<string, boolean>>({});
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceRecord[]>(() =>
    loadFromStorage('app_attendance_history', [])
  );
  const [attendanceConfirmations, setAttendanceConfirmations] = useState<AttendanceConfirmationRecord[]>(() =>
    loadFromStorage('app_att_confirmations', [])
  );
  const [contracts, setContracts] = useState<ContractRecord[]>(() => loadFromStorage('app_contracts', []));
  const [overtimeRecords, setOvertimeRecords] = useState<OvertimeRecord[]>(() =>
    loadFromStorage('app_overtime_records', [])
  );
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>(() =>
    loadFromStorage('app_payroll_records', [])
  );
  const [salarySlipRecords, setSalarySlipRecords] = useState<SalarySlipRecord[]>(() =>
    loadFromStorage('app_salary_slips', [])
  );
  const [salaryConfigs, setSalaryConfigs] = useState<EmployeeSalaryConfig[]>(() =>
    loadFromStorage('app_salary_configs', [])
  );
  const [timekeepingRecords, setTimekeepingRecords] = useState<TimekeepingRecord[]>(() =>
    loadFromStorage('app_timekeeping_records', [])
  );
  const [announcements, setAnnouncements] = useState<HRAnnouncement[]>(() =>
    loadFromStorage('app_announcements', INITIAL_ANNOUNCEMENTS)
  );
  const [hrAssets, setHrAssets] = useState<AssetRecord[]>(() => loadFromStorage('app_hr_assets', []));
  const [trainingRecords, setTrainingRecords] = useState<TrainingRecord[]>(() =>
    loadFromStorage('app_training_records', [])
  );
  const [documentRecords, setDocumentRecords] = useState<DocumentRecord[]>(() =>
    loadFromStorage('app_document_records', [])
  );
  const [attendanceRequests, setAttendanceRequests] = useState<AttendanceCorrectionRequest[]>(() =>
    loadFromStorage('app_attendance_requests', [])
  );
  const [productionPlans, setProductionPlans] = useState<ProductionPlan[]>(() =>
    loadFromStorage('app_production_plans', [])
  );
  const [salarySecurity, setSalarySecurity] = useState<SalarySecurityConfig>(() =>
    normalizeSalarySecurityConfig(loadFromStorage(SALARY_SECURITY_STORAGE_KEY, null))
  );
  const [leaveRecords, setLeaveRecords] = useState<LeaveRegistrationRecord[]>(() => {
    const existing = loadFromStorage(LEAVE_REGISTRATIONS_STORAGE_KEY, []) as LeaveRegistrationRecord[];
    const initialStore = loadFromStorage(
      'app_staff_records',
      INITIAL_STAFF.filter((s) => isQuynhTeaStoreDepartment(s.department))
    ) as StaffRecord[];
    const initialHr = loadFromStorage(
      'app_hr_staff',
      INITIAL_STAFF.filter((s) => isHrDepartment(s.department))
    ) as StaffRecord[];
    return migrateLegacyEmployeeLeaves(
      Array.isArray(existing) ? existing : [],
      [...initialStore, ...initialHr]
    );
  });
  const [securityLogs, setSecurityLogs] = useState<SecurityGateLogRecord[]>(() =>
    loadFromStorage('app_security_logs', [])
  );
  const [installerLinks, setInstallerLinks] = useState<InstallerDownloadLinks>(() =>
    normalizeInstallerLinks(loadFromStorage(INSTALLER_LINKS_STORAGE_KEY, null))
  );
  const [menuItems, setMenuItems] = useState<MenuItemRecord[]>(() =>
    mergeTrendingMenuItems(loadFromStorage('app_fnb_menu_items', INITIAL_MENU_ITEMS))
  );
  const [menuCategories, setMenuCategories] = useState<MenuCategoryRecord[]>(() =>
    normalizeMenuCategories(loadFromStorage('app_fnb_menu_categories', DEFAULT_MENU_CATEGORIES))
  );
  const [fnbTables, setFnbTables] = useState<FnbTableRecord[]>(() =>
    loadFromStorage('app_fnb_tables', INITIAL_FNB_TABLES)
  );
  const [tableStaffAssignments, setTableStaffAssignments] = useState<TableStaffAssignmentMap>(
    () => loadFromStorage('app_fnb_table_staff_map', {})
  );
  const [fnbStaffCalls, setFnbStaffCalls] = useState<FnbStaffCallRecord[]>(() =>
    loadLocalStaffCalls()
  );
  const [fnbOrders, setFnbOrders] = useState<FnbOrderRecord[]>(() =>
    mergeLiveSnapshotIntoOrders(
      loadFromStorage('app_fnb_orders', INITIAL_FNB_ORDERS),
      loadLocalLiveDeliverySnapshot()
    )
  );
  const [liveGlobalDriver, setLiveGlobalDriver] = useState<LiveDriverBeacon | undefined>(
    () => loadLocalLiveDeliverySnapshot().globalDriver
  );
  const [fnbIngredients, setFnbIngredients] = useState<FnbIngredientRecord[]>(() =>
    loadFromStorage('app_fnb_ingredients', INITIAL_FNB_INGREDIENTS)
  );
  const [fnbBankConfig, setFnbBankConfig] = useState<FnbBankConfig>(() => loadFnbBankConfig());
  const [shareDiscountConfig, setShareDiscountConfig] = useState<ShareDiscountConfig>(() =>
    loadShareDiscountConfig()
  );
  const [fnbStoreLocation, setFnbStoreLocation] = useState<FnbStoreLocationConfig>(() =>
    loadStoreLocationConfig()
  );
  const [matrixVersion, setMatrixVersion] = useState(0);

  useEffect(() => {
    return subscribeShareDiscountConfig((cfg) => {
      setShareDiscountConfig((prev) => (areShareDiscountConfigsEqual(prev, cfg) ? prev : cfg));
    });
  }, []);

  useEffect(() => {
    setFnbTables((prev) => {
      const activeTableIds = new Set(
        fnbOrders
          .filter((o) => o.status !== 'PAID' && o.status !== 'CANCELLED')
          .map((o) => o.tableId)
      );
      let changed = false;
      const next = prev.map((t) => {
        if (t.id === 'TAKEAWAY' || t.id === 'DELIVERY') return t;
        if (!activeTableIds.has(t.id) && (t.status === 'OCCUPIED' || t.status === 'PAYING')) {
          changed = true;
          return { ...t, status: 'AVAILABLE' as const, guestCount: undefined };
        }
        return t;
      });
      return changed ? next : prev;
    });
  }, [fnbOrders]);

  useEffect(() => {
    const migrated = migrateLegacyQrPunchesFromMatrices(true);
    if (migrated) {
      setMatrixVersion((v) => v + 1);
    }
    const onMatrixUpdated = () => setMatrixVersion((v) => v + 1);
    window.addEventListener(MATRIX_UPDATED_EVENT, onMatrixUpdated);
    return () => window.removeEventListener(MATRIX_UPDATED_EVENT, onMatrixUpdated);
  }, []);

  useEffect(() => {
    if (publicInvoiceId) {
      applyPageSeo({
        title: `Hóa Đơn ${publicInvoiceId} | QUỲNH TEA`,
        description: `Chi tiết hóa đơn điện tử #${publicInvoiceId} QUỲNH TEA. Hỗ trợ tra cứu món, tổng tiền thanh toán và mã VietQR chuyển khoản nhanh.`,
        keywords: 'hóa đơn điện tử, thanh toán hóa đơn, QUỲNH TEA, tra cứu hóa đơn, trà cafe bistro',
        canonicalSearch: `?invoice=${encodeURIComponent(publicInvoiceId)}`,
      });
      return;
    }

    if (isPublicMenuOpen) {
      applyPageSeo({
        title: 'Menu Chọn Món Tại Bàn | QUỲNH TEA · Bistro, Tea & Cafe',
        description:
          'Thực đơn đặt món điện tử QUỲNH TEA: cà phê đặc sản, trà trái cây, trà sữa, món Âu Bistro và bánh ngọt nướng mỗi ngày.',
        keywords:
          'menu chọn món, đặt món nhà hàng, menu cafe trà sữa, quán cafe trà bánh, QUỲNH TEA',
        canonicalSearch: '?menu=1',
      });
      return;
    }

    if (isPublicCatalogOpen) {
      applyPageSeo({
        title: 'Catalog Hệ Thống Quản Lý Nhà Hàng, Tea, Cafe & HRM | QUỲNH TEA',
        description:
          'Khám phá hệ thống quản lý nhà hàng, quán trà & cafe tích hợp Menu QR đặt món, quản lý bàn bếp POS/KDS, kho nguyên liệu và HC-NS chấm công tự động.',
        keywords:
          'quản lý nhà hàng, quản lý quán cafe, quản lý quán trà, menu chọn món QR, HRM, chấm công QR code, QUỲNH TEA',
        canonicalSearch: '?catalog=1',
      });
      return;
    }

    if (isPaymentStationOpen) {
      applyPageSeo({
        title: 'Trạm Thanh Toán & Hóa Đơn QR - QUỲNH TEA',
        description: 'Màn hình hiển thị hóa đơn, chi tiết món khách đặt, mã VietQR thanh toán và in hóa đơn đóng dấu.',
        noIndex: true,
      });
      return;
    }

    if (isQrcodeGateOpen) {
      applyPageSeo({
        title: 'Trạm Chấm Công QRCODE - QUỲNH TEA HRM',
        description: 'Cổng kết nối thiết bị chấm công QR Code và khuôn mặt cho nhân viên nhà hàng, quầy bar và bếp.',
        noIndex: true,
      });
      return;
    }

    if (!currentUser) {
      applyPageSeo({
        title: 'QUỲNH TEA – Quản Lý Nhà Hàng, Tea, Cafe & Hệ Thống HC-NS',
        description:
          'Giải pháp quản lý toàn diện nhà hàng, quán trà và cafe: Menu khách chọn món QR, sơ đồ bàn & bếp POS/KDS, kho nguyên liệu và hệ thống HC-NS chấm công tính lương.',
        keywords:
          'quản lý nhà hàng, quản lý quán cafe, quản lý trà sữa, menu chọn món, đặt món tại bàn, HRM, chấm công QR code, tính lương, QUỲNH TEA',
      });
      return;
    }

    applyPageSeo({
      title: 'QUỲNH TEA V2.1 – Quản Lý Nhà Hàng, Tea, Cafe & HC-NS',
      description:
        'Nền tảng quản trị nhà hàng, trà, cafe, menu chọn món khách hàng, bàn bếp POS và hành chính nhân sự thông minh.',
      noIndex: true,
    });
  }, [currentUser, isPublicCatalogOpen, isPublicMenuOpen, isQrcodeGateOpen, isPaymentStationOpen, publicInvoiceId]);

  // --- AUTOMATIC PERSISTENCE INTO LOCALSTORAGE ---
  useEffect(() => {
    localStorage.setItem('app_users', JSON.stringify(userAccounts));
    localStorage.setItem('app_lang', JSON.stringify(language));
    localStorage.setItem('app_staff_records', JSON.stringify(staffRecords));
    localStorage.setItem('app_hr_staff', JSON.stringify(hrStaff));
    localStorage.setItem('app_attendance_history', JSON.stringify(attendanceHistory));
    localStorage.setItem('app_att_confirmations', JSON.stringify(attendanceConfirmations));
    localStorage.setItem('app_contracts', JSON.stringify(contracts));
    localStorage.setItem('app_overtime_records', JSON.stringify(overtimeRecords));
    localStorage.setItem('app_payroll_records', JSON.stringify(payrollRecords));
    localStorage.setItem('app_salary_slips', JSON.stringify(salarySlipRecords));
    localStorage.setItem('app_salary_configs', JSON.stringify(salaryConfigs));
    localStorage.setItem('app_timekeeping_records', JSON.stringify(timekeepingRecords));
    localStorage.setItem('app_announcements', JSON.stringify(announcements));
    localStorage.setItem('app_hr_assets', JSON.stringify(hrAssets));
    localStorage.setItem('app_training_records', JSON.stringify(trainingRecords));
    localStorage.setItem('app_document_records', JSON.stringify(documentRecords));
    localStorage.setItem('app_attendance_requests', JSON.stringify(attendanceRequests));
    localStorage.setItem('app_production_plans', JSON.stringify(productionPlans));
    localStorage.setItem(SALARY_SECURITY_STORAGE_KEY, JSON.stringify(salarySecurity));
    localStorage.setItem(LEAVE_REGISTRATIONS_STORAGE_KEY, JSON.stringify(leaveRecords));
    localStorage.setItem('app_security_logs', JSON.stringify(securityLogs));
    localStorage.setItem(INSTALLER_LINKS_STORAGE_KEY, JSON.stringify(installerLinks));
    localStorage.setItem('app_fnb_menu_items', JSON.stringify(menuItems));
    localStorage.setItem('app_fnb_menu_categories', JSON.stringify(menuCategories));
    localStorage.setItem('app_fnb_tables', JSON.stringify(fnbTables));
    localStorage.setItem('app_fnb_table_staff_map', JSON.stringify(tableStaffAssignments));
    localStorage.setItem(STAFF_CALLS_STORAGE_KEY, JSON.stringify(fnbStaffCalls));
    localStorage.setItem('app_fnb_orders', JSON.stringify(fnbOrders));
    localStorage.setItem('app_fnb_ingredients', JSON.stringify(fnbIngredients));
    saveFnbBankConfig(fnbBankConfig);
    saveShareDiscountConfig(shareDiscountConfig, { broadcast: false });
    saveStoreLocationConfig(fnbStoreLocation);
  }, [
    userAccounts,
    staffRecords,
    hrStaff,
    attendanceHistory,
    attendanceConfirmations,
    contracts,
    overtimeRecords,
    payrollRecords,
    salarySlipRecords,
    salaryConfigs,
    timekeepingRecords,
    announcements,
    hrAssets,
    trainingRecords,
    documentRecords,
    attendanceRequests,
    productionPlans,
    salarySecurity,
    leaveRecords,
    securityLogs,
    installerLinks,
    menuItems,
    menuCategories,
    fnbTables,
    tableStaffAssignments,
    fnbStaffCalls,
    fnbOrders,
    fnbIngredients,
    fnbBankConfig,
    shareDiscountConfig,
    fnbStoreLocation,
  ]);

  const allStaff = useMemo(() => [...staffRecords, ...hrStaff], [staffRecords, hrStaff]);

  const combinedMenuTables = useMemo<FnbTableRecord[]>(() => {
    const baseTables = fnbTables.some((t) => t.id === 'DELIVERY')
      ? fnbTables
      : [
          ...fnbTables,
          {
            id: 'DELIVERY',
            name: 'Giao Hàng Tận Nơi',
            zone: 'MANG VỀ' as const,
            seats: 0,
            status: 'AVAILABLE' as const,
          },
        ];
    const empTables: FnbTableRecord[] = allStaff.map((staff, idx) => {
      const tableId = `EMP-${staff.employeeId}`;
      const hasOverride = Object.prototype.hasOwnProperty.call(tableStaffAssignments, tableId);
      const override = hasOverride ? tableStaffAssignments[tableId] : undefined;
      const resolvedStaff = hasOverride
        ? override
          ? allStaff.find((s) => s.employeeId === override.staffId) || {
              employeeId: override.staffId,
              fullName: override.staffName,
            }
          : undefined
        : staff;

      return {
        id: tableId,
        name: resolvedStaff
          ? `Bàn ${String(idx + 1).padStart(2, '0')} · ${resolvedStaff.fullName}`
          : `Bàn ${String(idx + 1).padStart(2, '0')}`,
        zone: isHrDepartment(staff.department) ? 'MÁY LẠNH' : 'SÂN VƯỜN',
        seats: 4,
        assignedStaffId: resolvedStaff?.employeeId,
        assignedStaffName: resolvedStaff?.fullName,
        status: fnbOrders.some(
          (o) =>
            o.tableId === tableId &&
            o.status !== 'PAID' &&
            o.status !== 'CANCELLED'
        )
          ? 'OCCUPIED'
          : 'AVAILABLE',
      };
    });
    return [...baseTables, ...empTables];
  }, [allStaff, fnbOrders, fnbTables, tableStaffAssignments]);

  const matchedQrStaff = useMemo(() => {
    if (!qrRouteParams) return null;
    const normEmp = qrRouteParams.employeeId.trim().toLowerCase();
    return allStaff.find((s) => s.employeeId.trim().toLowerCase() === normEmp) || null;
  }, [qrRouteParams, allStaff]);

  const isQrAuthorized = useMemo(() => {
    if (!qrRouteParams || !matchedQrStaff) return false;
    return (
      isStaffQrEnabled(matchedQrStaff) &&
      getStaffQrToken(matchedQrStaff) === qrRouteParams.token
    );
  }, [qrRouteParams, matchedQrStaff]);

  const visibleTabs = useMemo(() => {
    return ribbonData
      .filter((tab) => {
        if (currentUser?.role === 'security') return tab.id === 'security';
        if (currentUser?.role === 'delivery') return tab.id === 'delivery';
        if (currentUser?.role === 'payment_kiosk') return tab.id === 'payment_station';
        const roleAllowed = !tab.allowedRoles || (currentUser && tab.allowedRoles.includes(currentUser.role));
        if (tab.id === 'admin' && currentUser?.username.toLowerCase() === 'admin') return false;
        return roleAllowed;
      })
      .map((tab) => {
        if (currentUser?.role === 'staff' && tab.id === 'home') {
          return {
            ...tab,
            groups: tab.groups
              .map((grp) => ({
                ...grp,
                items: grp.items.filter((item) => item.id === 'personal_profile' || item.id === 'home_announcements'),
              }))
              .filter((grp) => grp.items.length > 0),
          };
        }
        if (currentUser?.role === 'qrcode' && tab.id === 'home') {
          return {
            ...tab,
            groups: tab.groups
              .map((grp) => ({
                ...grp,
                items: grp.items.filter((item) => item.id === 'qr_attendance_kiosk'),
              }))
              .filter((grp) => grp.items.length > 0),
          };
        }
        return {
          ...tab,
          groups: tab.groups
            .filter((grp) => !grp.allowedRoles || (currentUser && grp.allowedRoles.includes(currentUser.role)))
            .map((grp) => ({
              ...grp,
              items: grp.items.filter(
                (item) => !item.allowedRoles || (currentUser && item.allowedRoles.includes(currentUser.role))
              ),
            }))
            .filter((grp) => grp.items.length > 0),
        };
      });
  }, [currentUser]);

  const currentTab = useMemo(() => visibleTabs.find((t) => t.id === activeTab), [visibleTabs, activeTab]);
  const currentItem = useMemo(() => {
    if (!currentTab) return null;
    for (const group of currentTab.groups) {
      const item = group.items.find((i) => i.id === activeItem);
      if (item) return item;
    }
    return null;
  }, [currentTab, activeItem]);

  const handleNavigate = useCallback(
    (itemId: string) => {
      for (const tab of visibleTabs) {
        for (const group of tab.groups) {
          if (group.items.some((i) => i.id === itemId)) {
            setActiveTab(tab.id);
            setActiveItem(itemId);
            return;
          }
        }
      }
      setActiveItem(itemId);
    },
    [visibleTabs]
  );

  const hasPulledInitial = useRef(false);
  const skipNextAutoPush = useRef(false);
  const isSyncingRef = useRef(false);
  const pendingPushRef = useRef(false);

  const buildCurrentState = useCallback(
    () => ({
      userAccounts,
      staffRecords,
      hrStaff,
      attendanceHistory,
      attendanceConfirmations,
      contracts,
      overtimeRecords,
      payrollRecords,
      salarySlipRecords,
      salaryConfigs,
      timekeepingRecords,
      announcements,
      hrAssets,
      trainingRecords,
      documentRecords,
      attendanceRequests,
      productionPlans,
      salarySecurity,
      leaveRecords,
      securityLogs,
      installerLinks,
      menuItems,
      menuCategories,
      fnbTables,
      tableStaffAssignments,
      fnbStaffCalls,
      fnbOrders,
      fnbIngredients,
      fnbBankConfig,
      shareDiscountConfig,
      fnbStoreLocation,
      matrixSnapshots: getAllStoredMatrixSnapshots(),
      language,
    }),
    [
      userAccounts,
      staffRecords,
      hrStaff,
      attendanceHistory,
      attendanceConfirmations,
      contracts,
      overtimeRecords,
      payrollRecords,
      salarySlipRecords,
      salaryConfigs,
      timekeepingRecords,
      announcements,
      hrAssets,
      trainingRecords,
      documentRecords,
      attendanceRequests,
      productionPlans,
      salarySecurity,
      leaveRecords,
      securityLogs,
      installerLinks,
      menuItems,
      menuCategories,
      fnbTables,
      tableStaffAssignments,
      fnbStaffCalls,
      fnbOrders,
      fnbIngredients,
      fnbBankConfig,
      shareDiscountConfig,
      fnbStoreLocation,
      matrixVersion,
    ]
  );

  const latestStateRef = useRef(buildCurrentState());
  useEffect(() => {
    latestStateRef.current = buildCurrentState();
  }, [buildCurrentState]);

  const applySyncedState = useCallback((s: Record<string, any>) => {
    if (!s || typeof s !== 'object') return;
    skipNextAutoPush.current = true;
    if (Array.isArray(s.userAccounts) && s.userAccounts.length > 0) {
      setUserAccounts(ensureSeededSystemUsers(s.userAccounts));
    }
    if (Array.isArray(s.staffRecords)) setStaffRecords(s.staffRecords.map(normalizeStaffRecord));
    if (Array.isArray(s.hrStaff)) setHrStaff(s.hrStaff.map(normalizeStaffRecord));
    if (Array.isArray(s.attendanceHistory)) setAttendanceHistory(s.attendanceHistory);
    if (Array.isArray(s.attendanceConfirmations)) setAttendanceConfirmations(s.attendanceConfirmations);
    if (Array.isArray(s.contracts)) setContracts(s.contracts);
    if (Array.isArray(s.overtimeRecords)) setOvertimeRecords(s.overtimeRecords);
    if (Array.isArray(s.payrollRecords)) setPayrollRecords(s.payrollRecords);
    if (Array.isArray(s.salarySlipRecords)) setSalarySlipRecords(s.salarySlipRecords);
    if (Array.isArray(s.salaryConfigs)) setSalaryConfigs(s.salaryConfigs);
    if (Array.isArray(s.timekeepingRecords)) setTimekeepingRecords(s.timekeepingRecords);
    if (Array.isArray(s.announcements)) setAnnouncements(s.announcements);
    if (Array.isArray(s.hrAssets)) setHrAssets(s.hrAssets);
    if (Array.isArray(s.trainingRecords)) setTrainingRecords(s.trainingRecords);
    if (Array.isArray(s.documentRecords)) setDocumentRecords(s.documentRecords);
    if (Array.isArray(s.attendanceRequests)) setAttendanceRequests(s.attendanceRequests);
    if (Array.isArray(s.productionPlans)) setProductionPlans(s.productionPlans);
    if (Array.isArray(s.leaveRecords)) setLeaveRecords(s.leaveRecords);
    if (Array.isArray(s.securityLogs)) setSecurityLogs(s.securityLogs);
    if (Array.isArray(s.menuItems)) setMenuItems(mergeTrendingMenuItems(s.menuItems));
    if (Array.isArray(s.menuCategories)) {
      setMenuCategories(normalizeMenuCategories(s.menuCategories));
    }
    if (Array.isArray(s.fnbTables)) setFnbTables(s.fnbTables);
    if (s.tableStaffAssignments && typeof s.tableStaffAssignments === 'object') {
      setTableStaffAssignments(s.tableStaffAssignments as TableStaffAssignmentMap);
    }
    if (Array.isArray(s.fnbStaffCalls)) {
      setFnbStaffCalls(s.fnbStaffCalls as FnbStaffCallRecord[]);
    }
    if (Array.isArray(s.fnbOrders)) {
      setFnbOrders(mergeLiveSnapshotIntoOrders(s.fnbOrders, loadLocalLiveDeliverySnapshot()));
    }
    if (Array.isArray(s.fnbIngredients)) setFnbIngredients(s.fnbIngredients);
    if (s.fnbBankConfig && typeof s.fnbBankConfig === 'object') {
      setFnbBankConfig(normalizeFnbBankConfig(s.fnbBankConfig));
    }
    if (s.shareDiscountConfig && typeof s.shareDiscountConfig === 'object') {
      const syncedShareCfg = normalizeShareDiscountConfig(s.shareDiscountConfig);
      saveShareDiscountConfig(syncedShareCfg, { broadcast: false });
      setShareDiscountConfig((prev) =>
        areShareDiscountConfigsEqual(prev, syncedShareCfg) ? prev : syncedShareCfg
      );
    }
    if (s.fnbStoreLocation && typeof s.fnbStoreLocation === 'object') {
      setFnbStoreLocation(normalizeStoreLocationConfig(s.fnbStoreLocation));
    }
    if (s.salarySecurity && typeof s.salarySecurity === 'object') {
      setSalarySecurity(normalizeSalarySecurityConfig(s.salarySecurity));
    }
    if (s.installerLinks && typeof s.installerLinks === 'object') {
      setInstallerLinks(normalizeInstallerLinks(s.installerLinks));
    }
    if (s.matrixSnapshots && typeof s.matrixSnapshots === 'object') {
      restoreStoredMatrixSnapshots(s.matrixSnapshots);
    }
  }, []);

  // --- SYNC ENGINE (VERCEL TURSO PRIMARY + FIRESTORE SECONDARY FALLBACK) ---
  const performSync = useCallback(
    async (isPush: boolean, options?: { manual?: boolean }) => {
      if (isSyncingRef.current) {
        if (isPush) {
          pendingPushRef.current = true;
        }
        return;
      }
      isSyncingRef.current = true;
      setIsSyncing(true);
      try {
        const state = latestStateRef.current;
        const actor = currentUser?.fullName || currentUser?.username || 'system';
        const syncApiUrl = resolveApiUrl('/api/sync');
        let tursoSynced = false;
        let firestoreSynced = false;
        let resolvedProvider: 'turso' | 'local-sqlite' | null = null;
        let resolvedHost: string | null = null;
        let tursoErrorMsg = '';
        let firestoreErrorMsg = '';

        const parseJsonSafely = async <T,>(
          res: Response
        ): Promise<{ ok: boolean; data?: T; error?: string }> => {
          const text = await res.text();
          if (!text) {
            return { ok: false, error: `Máy chủ trả về phản hồi trống (HTTP ${res.status})` };
          }
          const trimmed = text.trim();
          if (trimmed.startsWith('<')) {
            return {
              ok: false,
              error:
                'Không tìm thấy API /api/sync trên địa chỉ hiện tại (trả về trang HTML). Nếu đang mở app cài đặt hoặc bản xem trước tĩnh, hãy bấm "Lỗi Cloud" để nhập địa chỉ Web Vercel.',
            };
          }
          try {
            return { ok: true, data: JSON.parse(trimmed) as T };
          } catch {
            return { ok: false, error: `Phản hồi không hợp lệ (HTTP ${res.status})` };
          }
        };

        const parseErrorResponse = async (res: Response): Promise<string> => {
          try {
            const parsed = await parseJsonSafely<{ error?: string }>(res);
            if (parsed.ok && parsed.data?.error) return parsed.data.error;
            if (!parsed.ok && parsed.error) return parsed.error;
            return `HTTP ${res.status}`;
          } catch {
            return `HTTP ${res.status}`;
          }
        };

        const pushStateInBatches = async (
          payloadObj: Record<string, unknown>,
          pushActor: string
        ): Promise<{ ok: boolean; provider?: 'turso' | 'local-sqlite'; databaseHost?: string | null; error?: string }> => {
          const encoder = new TextEncoder();
          const entries = Object.entries(payloadObj).filter(([, v]) => v !== undefined);
          const batches: Record<string, unknown>[] = [];
          let currentBatch: Record<string, unknown> = {};
          let currentBytes = 64;

          for (const [key, value] of entries) {
            const entryBytes = encoder.encode(JSON.stringify({ [key]: value })).length;
            if (Object.keys(currentBatch).length > 0 && currentBytes + entryBytes > MAX_VERCEL_BATCH_BYTES) {
              batches.push(currentBatch);
              currentBatch = { [key]: value };
              currentBytes = 64 + entryBytes;
            } else {
              currentBatch[key] = value;
              currentBytes += entryBytes;
            }
          }
          if (Object.keys(currentBatch).length > 0) {
            batches.push(currentBatch);
          }

          let lastProvider: 'turso' | 'local-sqlite' | undefined;
          let lastHost: string | null | undefined;
          for (const batch of batches) {
            const res = await fetch(syncApiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'PUSH',
                actor: pushActor,
                data: batch,
              }),
            });
            if (!res.ok) {
              return { ok: false, error: await parseErrorResponse(res) };
            }
            const parsedPush = await parseJsonSafely<{
              success?: boolean;
              provider?: 'turso' | 'local-sqlite';
              databaseHost?: string | null;
              error?: string;
            }>(res);
            if (!parsedPush.ok || !parsedPush.data) {
              return { ok: false, error: parsedPush.error || 'Đồng bộ Turso thất bại' };
            }
            const result = parsedPush.data;
            if (!result?.success) {
              return { ok: false, error: result?.error || 'Đồng bộ Turso thất bại' };
            }
            lastProvider = result.provider;
            lastHost = result.databaseHost;
          }
          return { ok: true, provider: lastProvider, databaseHost: lastHost };
        };

        try {
          if (isPush) {
            const pushRes = await pushStateInBatches(state, actor);
            if (pushRes.ok) {
              tursoSynced = true;
              resolvedProvider = pushRes.provider || 'turso';
              resolvedHost = pushRes.databaseHost || null;
            } else if (pushRes.error) {
              tursoErrorMsg = pushRes.error;
            }
          } else {
            const res = await fetch(syncApiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'PULL',
                actor,
              }),
            });

            if (res.ok) {
              const parsedPull = await parseJsonSafely<{
                success?: boolean;
                empty?: boolean;
                data?: Record<string, unknown>;
                provider?: 'turso' | 'local-sqlite';
                databaseHost?: string | null;
                error?: string;
              }>(res);
              if (parsedPull.ok && parsedPull.data?.success) {
                const result = parsedPull.data;
                tursoSynced = true;
                resolvedProvider = result.provider || 'turso';
                resolvedHost = result.databaseHost || null;
                if (!result.empty && result.data && Object.keys(result.data).length > 0) {
                  applySyncedState(result.data);
                } else if (result.empty) {
                  await pushStateInBatches(state, 'initial-seed').catch(() => null);
                }
              } else {
                tursoErrorMsg =
                  parsedPull.data?.error || parsedPull.error || 'Không thể tải dữ liệu từ Turso';
              }
            } else {
              tursoErrorMsg = await parseErrorResponse(res);
            }
          }
        } catch (tursoErr) {
          tursoErrorMsg =
            tursoErr instanceof Error ? tursoErr.message : 'Không kết nối được tới API máy chủ';
          console.warn('Turso API sync fallback:', tursoErr);
        }

        if (!tursoSynced) {
          const docRef = doc(db, 'app_state', 'factory_data');
          if (isPush) {
            try {
              const cleanJson = JSON.stringify(state);
              const serializedBytes = new TextEncoder().encode(cleanJson).length;
              if (serializedBytes <= FIRESTORE_MAX_SAFE_BYTES) {
                const sanitizedState = JSON.parse(cleanJson) as Record<string, unknown>;
                await setDoc(docRef, { ...sanitizedState, updatedAt: new Date().toISOString() });
                firestoreSynced = true;
              } else {
                firestoreErrorMsg = 'Dữ liệu vượt giới hạn 1MB của Firestore fallback';
              }
            } catch (fsErr) {
              firestoreErrorMsg =
                fsErr instanceof Error ? fsErr.message : 'Lỗi ghi Firestore fallback';
              console.warn('Firestore write fallback', fsErr);
            }
          } else {
            try {
              const docSnap = await getDoc(docRef);
              if (docSnap) {
                firestoreSynced = true;
                if (docSnap.exists()) {
                  applySyncedState(docSnap.data());
                }
              }
            } catch (fsErr) {
              firestoreErrorMsg =
                fsErr instanceof Error ? fsErr.message : 'Lỗi đọc Firestore fallback';
              console.warn('Firestore get fallback', fsErr);
            }
          }
        }

        if (tursoSynced) {
          hasPulledInitial.current = true;
          setLastSyncTime(new Date().toLocaleTimeString('vi-VN'));
          if (resolvedProvider === 'turso') {
            setSyncStatus('turso');
            setSyncDetail(
              `Đã kết nối Vercel Turso (database-quynhtea${resolvedHost ? ` · ${resolvedHost}` : ''})`
            );
          } else {
            setSyncStatus('local');
            setSyncDetail('Đang lưu Local SQLite (chưa cấu hình TURSO_DATABASE_URL)');
          }
        } else if (firestoreSynced) {
          hasPulledInitial.current = true;
          setLastSyncTime(new Date().toLocaleTimeString('vi-VN'));
          setSyncStatus('firestore');
          setSyncDetail(
            `Đang dùng Firestore dự phòng — API Vercel lỗi: ${tursoErrorMsg || 'Không phản hồi'}`
          );
          if (options?.manual) {
            setServerUrlInput(getConfiguredApiBaseUrl());
            setServerTestFeedback(null);
            setShowSyncRepairModal(true);
          }
        } else {
          const combinedErr =
            tursoErrorMsg && firestoreErrorMsg
              ? `${tursoErrorMsg} | Dự phòng Firestore: ${firestoreErrorMsg}`
              : tursoErrorMsg || firestoreErrorMsg || 'Không thể kết nối máy chủ Vercel & Firestore';
          setSyncStatus('error');
          setSyncDetail(`Mất kết nối đồng bộ: ${combinedErr}`);
          if (options?.manual) {
            setServerUrlInput(getConfiguredApiBaseUrl());
            setServerTestFeedback(null);
            setShowSyncRepairModal(true);
          }
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Lỗi đồng bộ không xác định';
        setSyncStatus('error');
        setSyncDetail(`Mất kết nối đồng bộ: ${msg}`);
        console.warn('Sync offline fallback active', e);
      } finally {
        if (!isPush) {
          setInitialSyncDone(true);
        }
        isSyncingRef.current = false;
        setIsSyncing(false);
        if (pendingPushRef.current) {
          pendingPushRef.current = false;
          window.setTimeout(() => {
            performSync(true);
          }, 150);
        }
      }
    },
    [applySyncedState, currentUser]
  );

  useEffect(() => {
    if (!isInitialized.current) {
      isInitialized.current = true;
      performSync(false);
    }
    const fallbackTimer = window.setTimeout(() => {
      setInitialSyncDone(true);
    }, 3500);
    return () => window.clearTimeout(fallbackTimer);
  }, [performSync]);

  useEffect(() => {
    if (!hasPulledInitial.current || (!currentUser && !isQrAuthorized)) return;
    if (skipNextAutoPush.current) {
      skipNextAutoPush.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      performSync(true);
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [buildCurrentState, currentUser, isQrAuthorized, performSync]);

  // --- PERSIST ACTIVE SESSION & ROUTE ACROSS SYSTEM TRAY / BACKGROUNDING ---
  useEffect(() => {
    if (currentUser) {
      saveActiveSession(currentUser);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    saveActiveRouteState(activeTab, activeItem, selectedMenuTableId);
  }, [currentUser, activeTab, activeItem, selectedMenuTableId]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const flushActiveState = () => {
      if (!currentUser) return;
      saveActiveSession(currentUser);
      saveActiveRouteState(activeTab, activeItem, selectedMenuTableId);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushActiveState();
      } else if (document.visibilityState === 'visible' && currentUser) {
        void performSync(false);
      }
    };
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted && currentUser) {
        void performSync(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', flushActiveState);
    window.addEventListener('beforeunload', flushActiveState);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', flushActiveState);
      window.removeEventListener('beforeunload', flushActiveState);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [currentUser, activeTab, activeItem, selectedMenuTableId, performSync]);

  useEffect(() => {
    const unsubscribe = subscribeStaffCalls((remoteCalls) => {
      setFnbStaffCalls((prev) => {
        if (JSON.stringify(prev) === JSON.stringify(remoteCalls)) return prev;
        return remoteCalls;
      });
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeLiveDeliverySnapshot((snapshot) => {
      if (snapshot.globalDriver) {
        setLiveGlobalDriver((prev) =>
          JSON.stringify(prev) === JSON.stringify(snapshot.globalDriver)
            ? prev
            : snapshot.globalDriver
        );
      }
      setFnbOrders((prev) => {
        const merged = mergeLiveSnapshotIntoOrders(prev, snapshot);
        if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
        try {
          localStorage.setItem('app_fnb_orders', JSON.stringify(merged));
        } catch {
          // ignore storage quota errors
        }
        return merged;
      });
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        if (window.innerWidth < 768) {
          setIsSidebarOpen((prev) => !prev);
        } else {
          setIsSidebarCollapsed((prev) => !prev);
        }
      } else if (e.key === 'Escape') {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    localStorage.setItem('app_sidebar_collapsed', JSON.stringify(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  const handleUpdateStaffInfo = useCallback(
    (updatedStaff: StaffRecord) => {
      const targetNorm = updatedStaff.employeeId.trim().toLowerCase();
      const updater = (prev: StaffRecord[]) =>
        prev.map((s) =>
          s.employeeId.trim().toLowerCase() === targetNorm ? { ...s, ...updatedStaff } : s
        );

      setStaffRecords(updater);
      setHrStaff(updater);

      if (updatedStaff.securityPin !== undefined) {
        const nextPin = updatedStaff.securityPin;
        setUserAccounts((prev) =>
          prev.map((u) =>
            u.role === 'staff' && u.username.trim().toLowerCase() === targetNorm
              ? { ...u, password: nextPin }
              : u
          )
        );
        if (staffNeedsFirstPinChange(updatedStaff)) {
          setVerifiedQrPins((prev) => {
            if (!prev[updatedStaff.employeeId]) return prev;
            const copy = { ...prev };
            delete copy[updatedStaff.employeeId];
            return copy;
          });
        }
      }
    },
    []
  );

  const handleRecordSecurityScan = useCallback(
    (staff: StaffRecord, direction: 'IN' | 'OUT'): SecurityGateLogRecord => {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const ss = String(now.getSeconds()).padStart(2, '0');

      const record: SecurityGateLogRecord = {
        id: Date.now(),
        employeeId: staff.employeeId,
        fullName: staff.fullName,
        department: staff.department || DEFAULT_STORE_DEPARTMENT,
        position: staff.position || 'Nhân viên',
        direction,
        timestamp: now.toISOString(),
        date: `${y}-${m}-${d}`,
        dateStr: `${d}/${m}/${y}`,
        timeStr: `${hh}:${mm}:${ss}`,
        badgeIssued: Boolean(staff.badgeIssued),
        recordedBy: currentUser?.fullName || currentUser?.username || 'AN NINH',
      };
      setSecurityLogs((prev) => [record, ...prev]);
      return record;
    },
    [currentUser]
  );

  const handleUpdateSecurityDirection = useCallback((logId: number, direction: 'IN' | 'OUT') => {
    setSecurityLogs((prev) =>
      prev.map((item) => (item.id === logId ? { ...item, direction } : item))
    );
  }, []);

  const handleUpdateAvatar = useCallback(
    (newUrl: string) => {
      if (!currentUser?.employeeId) return;
      const staff = allStaff.find((s) => s.employeeId === currentUser.employeeId);
      if (staff) handleUpdateStaffInfo({ ...staff, avatarUrl: newUrl });
    },
    [currentUser, allStaff, handleUpdateStaffInfo]
  );

  const handleDeleteStaffCompletely = useCallback((staff: StaffRecord) => {
    const normId = staff.employeeId.trim().toLowerCase();
    const targetNumericId = staff.id;

    setStaffRecords((prev) =>
      prev.filter((s) => s.employeeId.trim().toLowerCase() !== normId && s.id !== targetNumericId)
    );
    setHrStaff((prev) =>
      prev.filter((s) => s.employeeId.trim().toLowerCase() !== normId && s.id !== targetNumericId)
    );
    setAttendanceHistory((prev) =>
      prev.filter((r) => r.employeeId.trim().toLowerCase() !== normId)
    );
    setOvertimeRecords((prev) =>
      prev.filter((r) => r.employeeId.trim().toLowerCase() !== normId && r.staffId !== targetNumericId)
    );
    setAttendanceConfirmations((prev) =>
      prev.filter((c) => c.employeeId.trim().toLowerCase() !== normId)
    );
    setContracts((prev) =>
      prev.filter((c) => c.employeeId.trim().toLowerCase() !== normId)
    );
    setSalarySlipRecords((prev) =>
      prev.filter((s) => s.employeeId.trim().toLowerCase() !== normId)
    );
    setSalaryConfigs((prev) =>
      prev.filter((c) => c.employeeId.trim().toLowerCase() !== normId)
    );
    setTimekeepingRecords((prev) =>
      prev.filter((t) => t.employeeId.trim().toLowerCase() !== normId)
    );
    setAttendanceRequests((prev) =>
      prev.filter((req) => req.employeeId.trim().toLowerCase() !== normId)
    );
    setLeaveRecords((prev) =>
      prev.filter((r) => r.employeeId.trim().toLowerCase() !== normId)
    );
    try {
      localStorage.removeItem(`app_employee_leaves_${staff.employeeId}`);
    } catch {
      // ignore
    }
    setUserAccounts((prev) =>
      prev.filter(
        (u) =>
          u.username.toLowerCase() === 'admin' ||
          !u.employeeId ||
          u.employeeId.trim().toLowerCase() !== normId
      )
    );
    setViewingProfileStaff((prev) =>
      prev && prev.employeeId.trim().toLowerCase() === normId ? null : prev
    );

    deleteEmployeeFromAllMatrixStorage(staff.employeeId);
  }, []);

  const handleAddLeaveRecord = useCallback(
    (record: LeaveRegistrationRecord) => {
      setLeaveRecords((prev) => [record, ...prev]);
      syncLeaveRegistrationToMatrices(record, allStaff);
    },
    [allStaff]
  );

  const handleDeleteLeaveRecord = useCallback(
    (id: number) => {
      setLeaveRecords((prev) => prev.filter((r) => r.id !== id));
      removeLeaveRegistrationFromMatrices(id, allStaff);
    },
    [allStaff]
  );

  const handleUpdateStaffLockStatus = useCallback(
    (staff: StaffRecord, shouldLock: boolean, lockType: StaffLockType, lockedDay?: number) => {
      const normId = staff.employeeId.trim().toLowerCase();
      const applyUpdate = (list: StaffRecord[]) =>
        list.map((s) => {
          if (s.employeeId.trim().toLowerCase() !== normId) return s;
          return {
            ...s,
            isLocked: shouldLock,
            lockType: shouldLock ? lockType : undefined,
            lockedDay: shouldLock ? lockedDay : undefined,
            attendance: shouldLock
              ? lockType === 'REGIME_LEAVE'
                ? ('Nghỉ chế độ' as AttendanceStatus)
                : ('Đã nghỉ việc' as AttendanceStatus)
              : s.attendance === 'Đã nghỉ việc' ||
                (s.attendance as string) === 'Đã thôi việc' ||
                (s.attendance as string) === 'Nghỉ chế độ'
              ? ('Đúng giờ' as AttendanceStatus)
              : s.attendance,
          };
        });
      setStaffRecords(applyUpdate);
      setHrStaff(applyUpdate);
    },
    []
  );

  const adjustMenuStockForOrderItems = useCallback(
    (orderedItems: Array<{ menuItemId: string; quantity: number }>, direction: 'DEDUCT' | 'RESTORE') => {
      if (!orderedItems.length) return;
      const qtyByMenuId = new Map<string, number>();
      for (const line of orderedItems) {
        if (!line.menuItemId || line.quantity <= 0) continue;
        qtyByMenuId.set(line.menuItemId, (qtyByMenuId.get(line.menuItemId) ?? 0) + line.quantity);
      }
      if (qtyByMenuId.size === 0) return;

      setMenuItems((prev) =>
        prev.map((menuItem) => {
          const delta = qtyByMenuId.get(menuItem.id);
          if (!delta) return menuItem;

          const hasFiniteStock = typeof menuItem.stockQuantity === 'number';
          if (direction === 'DEDUCT') {
            const nextStock = hasFiniteStock
              ? Math.max(0, (menuItem.stockQuantity as number) - delta)
              : undefined;
            return {
              ...menuItem,
              ...(hasFiniteStock
                ? { stockQuantity: nextStock, isAvailable: (nextStock ?? 0) > 0 }
                : {}),
              soldQuantity: Math.max(0, (menuItem.soldQuantity ?? 0) + delta),
            };
          }

          const nextStock = hasFiniteStock ? (menuItem.stockQuantity as number) + delta : undefined;
          return {
            ...menuItem,
            ...(hasFiniteStock
              ? { stockQuantity: nextStock, isAvailable: (nextStock ?? 0) > 0 }
              : {}),
            soldQuantity: Math.max(0, (menuItem.soldQuantity ?? 0) - delta),
          };
        })
      );
    },
    []
  );

  const handleSubmitFnbOrder = useCallback(
    (payload: {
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
    }): FnbOrderRecord => {
      const targetTable = combinedMenuTables.find((t) => t.id === payload.tableId);
      const resolvedOrderType: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY' =
        payload.orderType ||
        (payload.tableId === 'DELIVERY'
          ? 'DELIVERY'
          : payload.tableId === 'TAKEAWAY'
          ? 'TAKEAWAY'
          : 'DINE_IN');
      const subtotal = payload.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
      const appliedDiscount = Math.min(subtotal, Math.max(0, payload.discount || 0));
      const netTotal = Math.max(0, subtotal - appliedDiscount);
      const nextNum = 101 + fnbOrders.length;
      const resolvedTableName =
        resolvedOrderType === 'DELIVERY'
          ? 'Giao Tận Nơi'
          : targetTable?.name || (payload.tableId === 'TAKEAWAY' ? 'Mang Về' : payload.tableId);

      const newOrder: FnbOrderRecord = {
        id: `ord-${Date.now()}`,
        orderNumber: `ORD-${nextNum}`,
        tableId: payload.tableId,
        tableName: resolvedTableName,
        assignedStaffId: targetTable?.assignedStaffId,
        assignedStaffName: targetTable?.assignedStaffName,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        customerUsername: payload.customerUsername,
        customerAddress: payload.customerAddress,
        customerLat: payload.customerLat,
        customerLng: payload.customerLng,
        orderType: resolvedOrderType,
        deliveryStatus: resolvedOrderType === 'DELIVERY' ? 'WAIT_CONFIRM' : undefined,
        items: payload.items,
        subtotal,
        discount: appliedDiscount,
        shareCount: payload.shareCount || 0,
        shareDiscountAmount: appliedDiscount,
        sharePlatforms: payload.sharePlatforms,
        total: netTotal,
        status: 'PENDING',
        createdAt: new Date().toLocaleString('vi-VN'),
        note: payload.note,
      };
      setFnbOrders((prev) => {
        const next = [newOrder, ...prev];
        window.setTimeout(() => {
          void publishLiveDeliverySnapshot({ orders: next, immediate: true });
        }, 0);
        return next;
      });
      adjustMenuStockForOrderItems(payload.items, 'DEDUCT');
      if (payload.tableId !== 'TAKEAWAY' && payload.tableId !== 'DELIVERY') {
        setFnbTables((prev) =>
          prev.map((t) => (t.id === payload.tableId ? { ...t, status: 'OCCUPIED' } : t))
        );
      }
      if (!currentUser) {
        window.setTimeout(() => {
          void performSync(true);
        }, 300);
      }
      return newOrder;
    },
    [combinedMenuTables, fnbOrders.length, adjustMenuStockForOrderItems, currentUser, performSync]
  );

  const handleUpdateOrderDeliveryStatus = useCallback(
    (
      orderId: string,
      deliveryStatus: FnbDeliveryStatus,
      extra?: { deliveryDriverName?: string; deliveryDriverPhone?: string }
    ) => {
      const nowTimeStr = new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setFnbOrders((prev) => {
        const next = prev.map((o) => {
          if (o.id !== orderId) return o;
          const nextStatus: FnbOrderStatus =
            deliveryStatus === 'CANCELLED'
              ? 'CANCELLED'
              : deliveryStatus === 'DELIVERED' || o.status === 'PAID'
              ? 'PAID'
              : deliveryStatus === 'DELIVERING'
              ? 'READY'
              : deliveryStatus === 'PREPARING'
              ? 'PREPARING'
              : o.status;
          const shouldStampKitchen =
            deliveryStatus === 'PREPARING' ||
            deliveryStatus === 'DELIVERING' ||
            deliveryStatus === 'DELIVERED';
          return {
            ...o,
            deliveryStatus,
            status: nextStatus,
            ...(shouldStampKitchen && !o.kitchenAcceptedAt ? { kitchenAcceptedAt: nowTimeStr } : {}),
            ...(extra?.deliveryDriverName !== undefined
              ? { deliveryDriverName: extra.deliveryDriverName }
              : {}),
            ...(extra?.deliveryDriverPhone !== undefined
              ? { deliveryDriverPhone: extra.deliveryDriverPhone }
              : {}),
            ...(deliveryStatus === 'DELIVERED' && !o.paidAt
              ? { paidAt: new Date().toLocaleString('vi-VN') }
              : {}),
          };
        });
        window.setTimeout(() => {
          void publishLiveDeliverySnapshot({ orders: next, immediate: true });
        }, 0);
        return next;
      });
    },
    []
  );

  const handleUpdateOrderRouteCache = useCallback(
    (
      orderId: string,
      meta: {
        deliveryDistanceKm: number;
        deliveryDurationMinutes: number;
        deliveryRouteSummary: string;
        customerLat?: number;
        customerLng?: number;
      }
    ) => {
      setFnbOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                deliveryDistanceKm: meta.deliveryDistanceKm,
                deliveryDurationMinutes: meta.deliveryDurationMinutes,
                deliveryRouteSummary: meta.deliveryRouteSummary,
                ...(meta.customerLat !== undefined ? { customerLat: meta.customerLat } : {}),
                ...(meta.customerLng !== undefined ? { customerLng: meta.customerLng } : {}),
              }
            : o
        )
      );
    },
    []
  );

  const handlePublishDriverGps = useCallback(
    (payload: {
      lat: number;
      lng: number;
      accuracy?: number;
      driverName?: string;
      driverPhone?: string;
      orderId?: string;
    }) => {
      const nowMs = Date.now();
      const updatedAtStr = new Date(nowMs).toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const beacon: LiveDriverBeacon = {
        driverName: payload.driverName || currentUser?.fullName || currentUser?.username,
        driverPhone: payload.driverPhone,
        lat: Number(payload.lat.toFixed(6)),
        lng: Number(payload.lng.toFixed(6)),
        accuracy: payload.accuracy ? Math.round(payload.accuracy) : undefined,
        updatedAt: updatedAtStr,
        updatedAtMs: nowMs,
      };
      setLiveGlobalDriver(beacon);
      setFnbOrders((prev) => {
        const next = prev.map((o) => {
          const isTarget =
            o.deliveryStatus === 'DELIVERING' ||
            (payload.orderId &&
              o.id === payload.orderId &&
              o.status !== 'PAID' &&
              o.status !== 'CANCELLED');
          if (!isTarget) return o;
          return {
            ...o,
            deliveryDriverLat: beacon.lat,
            deliveryDriverLng: beacon.lng,
            deliveryDriverAccuracy: beacon.accuracy,
            deliveryDriverUpdatedAt: beacon.updatedAt,
            deliveryDriverUpdatedAtMs: beacon.updatedAtMs,
            ...(beacon.driverName ? { deliveryDriverName: beacon.driverName } : {}),
            ...(beacon.driverPhone ? { deliveryDriverPhone: beacon.driverPhone } : {}),
          };
        });
        window.setTimeout(() => {
          void publishLiveDeliverySnapshot({
            orders: next,
            globalDriver: beacon,
            immediate: false,
          });
        }, 0);
        return next;
      });
    },
    [currentUser]
  );

  const handleUpdateOrderPhones = useCallback(
    (
      orderId: string,
      payload: {
        customerPhone?: string;
        deliveryDriverPhone?: string;
        deliveryDriverName?: string;
      }
    ) => {
      const target = fnbOrders.find((o) => o.id === orderId);
      setFnbOrders((prev) => {
        const next = prev.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            ...(payload.customerPhone !== undefined ? { customerPhone: payload.customerPhone } : {}),
            ...(payload.deliveryDriverPhone !== undefined
              ? { deliveryDriverPhone: payload.deliveryDriverPhone }
              : {}),
            ...(payload.deliveryDriverName !== undefined
              ? { deliveryDriverName: payload.deliveryDriverName }
              : {}),
          };
        });
        window.setTimeout(() => {
          void publishLiveDeliverySnapshot({ orders: next, immediate: true });
        }, 0);
        return next;
      });

      if (payload.customerPhone && target?.customerUsername) {
        const targetUserLower = target.customerUsername.trim().toLowerCase();
        setUserAccounts((prev) =>
          prev.map((u) =>
            u.role === 'customer' && u.username.trim().toLowerCase() === targetUserLower
              ? { ...u, phone: payload.customerPhone }
              : u
          )
        );
        if (
          currentUser?.role === 'customer' &&
          currentUser.username.trim().toLowerCase() === targetUserLower
        ) {
          setCurrentUser((prev) =>
            prev ? sanitizeSessionUser({ ...prev, phone: payload.customerPhone }) : prev
          );
        }
      }
    },
    [fnbOrders, currentUser]
  );

  const handleUpdateOrderCoords = useCallback(
    (orderId: string, coords: { customerLat: number; customerLng: number }) => {
      setFnbOrders((prev) => {
        const next = prev.map((o) =>
          o.id === orderId
            ? { ...o, customerLat: coords.customerLat, customerLng: coords.customerLng }
            : o
        );
        window.setTimeout(() => {
          void publishLiveDeliverySnapshot({ orders: next, immediate: true });
        }, 0);
        return next;
      });
    },
    []
  );

  const handleUpdateTableStatus = useCallback(
    (tableId: string, status: FnbTableStatus, guestCount?: number) => {
      setFnbTables((prev) =>
        prev.map((t) =>
          t.id === tableId ? { ...t, status, guestCount: guestCount ?? t.guestCount } : t
        )
      );
    },
    []
  );

  const handleUpdateOrderStatus = useCallback(
    (orderId: string, status: FnbOrderStatus) => {
      const targetOrder = fnbOrders.find((o) => o.id === orderId);
      if (targetOrder) {
        if (
          status === 'CANCELLED' &&
          targetOrder.status !== 'CANCELLED' &&
          targetOrder.status !== 'PAID'
        ) {
          adjustMenuStockForOrderItems(targetOrder.items, 'RESTORE');
        } else if (
          targetOrder.status === 'CANCELLED' &&
          status !== 'CANCELLED' &&
          status !== 'PAID'
        ) {
          adjustMenuStockForOrderItems(targetOrder.items, 'DEDUCT');
        }
      }
      const paidAtStr = status === 'PAID' ? new Date().toLocaleString('vi-VN') : undefined;
      const acceptedTimeStr = new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setFnbOrders((prev) => {
        const next = prev.map((o) => {
          if (o.id !== orderId) return o;
          const isDelivery = o.orderType === 'DELIVERY' || Boolean(o.customerAddress);
          let nextDeliveryStatus = o.deliveryStatus;
          if (isDelivery) {
            if (status === 'CANCELLED') {
              nextDeliveryStatus = 'CANCELLED';
            } else if (status === 'SERVED' || status === 'PAID') {
              nextDeliveryStatus = 'DELIVERED';
            } else if (status === 'READY' && o.deliveryStatus !== 'DELIVERED') {
              nextDeliveryStatus = 'DELIVERING';
            } else if (
              status === 'PREPARING' &&
              o.deliveryStatus !== 'DELIVERING' &&
              o.deliveryStatus !== 'DELIVERED'
            ) {
              nextDeliveryStatus = 'PREPARING';
            }
          }
          const shouldStampAccepted =
            (status === 'PREPARING' || status === 'READY' || status === 'SERVED' || status === 'PAID') &&
            !o.kitchenAcceptedAt;
          return {
            ...o,
            status,
            ...(nextDeliveryStatus !== undefined ? { deliveryStatus: nextDeliveryStatus } : {}),
            ...(shouldStampAccepted ? { kitchenAcceptedAt: acceptedTimeStr } : {}),
            ...(status === 'PAID' ? { paidAt: o.paidAt || paidAtStr } : {}),
          };
        });
        window.setTimeout(() => {
          void publishLiveDeliverySnapshot({ orders: next, immediate: true });
        }, 0);
        return next;
      });
      if (
        targetOrder &&
        targetOrder.tableId &&
        targetOrder.tableId !== 'TAKEAWAY' &&
        targetOrder.tableId !== 'DELIVERY'
      ) {
        if (status === 'PAID' || status === 'CANCELLED') {
          const stillActive = fnbOrders.some(
            (o) =>
              o.id !== orderId &&
              o.tableId === targetOrder.tableId &&
              o.status !== 'PAID' &&
              o.status !== 'CANCELLED'
          );
          if (!stillActive) {
            setFnbTables((tblPrev) =>
              tblPrev.map((t) =>
                t.id === targetOrder.tableId
                  ? { ...t, status: 'AVAILABLE', guestCount: undefined }
                  : t
              )
            );
          }
        } else {
          setFnbTables((tblPrev) =>
            tblPrev.map((t) =>
              t.id === targetOrder.tableId && t.status === 'AVAILABLE'
                ? { ...t, status: 'OCCUPIED' }
                : t
            )
          );
        }
      }
    },
    [fnbOrders, adjustMenuStockForOrderItems]
  );

  const handleSettleFnbOrder = useCallback(
    (
      orderId: string,
      paymentMethod: 'CASH' | 'VIETQR' | 'CARD',
      discount = 0,
      paymentMeta?: {
        cashTendered?: number;
        changeAmount?: number;
        transferRef?: string;
        bankShortName?: string;
        accountNumber?: string;
        cashierName?: string;
      }
    ) => {
      const targetOrder = fnbOrders.find((o) => o.id === orderId);
      const settledTableId = targetOrder?.tableId || '';
      const paidAt = new Date().toLocaleString('vi-VN');
      const fallbackRef = `${paymentMethod === 'VIETQR' ? 'FT' : 'TM'}${Date.now()
        .toString()
        .slice(-6)}`;

      setFnbOrders((prev) => {
        const updated = prev.map((o) => {
          if (o.id !== orderId) return o;
          const itemsTotal =
            o.items.length > 0
              ? o.items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0)
              : o.subtotal;
          const nextTotal = Math.max(0, itemsTotal - discount);
          const cashTendered =
            typeof paymentMeta?.cashTendered === 'number'
              ? Math.max(nextTotal, paymentMeta.cashTendered)
              : typeof o.cashTendered === 'number'
              ? Math.max(nextTotal, o.cashTendered)
              : nextTotal;
          const changeAmount =
            typeof paymentMeta?.changeAmount === 'number'
              ? Math.max(0, paymentMeta.changeAmount)
              : Math.max(0, cashTendered - nextTotal);
          const resolvedCashier =
            paymentMeta?.cashierName ||
            o.cashierName ||
            currentUser?.fullName ||
            currentUser?.username ||
            'Thu ngân';
          const resolvedRef = paymentMeta?.transferRef || o.transferRef || fallbackRef;
          return {
            ...o,
            subtotal: itemsTotal,
            discount,
            total: nextTotal,
            status: 'PAID' as const,
            paymentMethod,
            cashTendered,
            changeAmount,
            cashierName: resolvedCashier,
            transferRef: resolvedRef,
            bankShortName:
              paymentMeta?.bankShortName || o.bankShortName || fnbBankConfig.bankShortName,
            accountNumber:
              paymentMeta?.accountNumber || o.accountNumber || fnbBankConfig.accountNumber,
            amountInWords: numberToVietnameseWords(nextTotal),
            paidAt,
            invoiceSavedAt: paidAt,
            ...(o.orderType === 'DELIVERY' || o.customerAddress
              ? { deliveryStatus: o.deliveryStatus || ('DELIVERING' as const) }
              : {}),
          };
        });
        try {
          localStorage.setItem('app_fnb_orders', JSON.stringify(updated));
        } catch {
          // ignore storage quota errors
        }
        window.setTimeout(() => {
          void publishLiveDeliverySnapshot({ orders: updated, immediate: true });
        }, 0);
        return updated;
      });

      if (settledTableId && settledTableId !== 'TAKEAWAY' && settledTableId !== 'DELIVERY') {
        const stillActive = fnbOrders.some(
          (o) =>
            o.id !== orderId &&
            o.tableId === settledTableId &&
            o.status !== 'PAID' &&
            o.status !== 'CANCELLED'
        );
        if (!stillActive) {
          setFnbTables((tblPrev) =>
            tblPrev.map((t) =>
              t.id === settledTableId ? { ...t, status: 'AVAILABLE', guestCount: undefined } : t
            )
          );
        }
      }

      window.setTimeout(() => {
        void performSync(true);
      }, 150);
    },
    [fnbOrders, fnbBankConfig, currentUser, performSync]
  );

  const handleUpdateShareDiscountConfig = useCallback(
    (nextCfg: ShareDiscountConfig) => {
      const saved = saveShareDiscountConfig(nextCfg, { syncFirestore: true });
      setShareDiscountConfig(saved);
      window.setTimeout(() => {
        void performSync(true);
      }, 150);
    },
    [performSync]
  );

  const handleApplyOrderShareDiscount = useCallback(
    (orderId: string, nextTotalDiscount: number, platform?: string) => {
      setFnbOrders((prev) => {
        const updated = prev.map((o) => {
          if (o.id !== orderId || o.status === 'PAID' || o.status === 'CANCELLED') return o;
          const itemsTotal =
            o.items.length > 0
              ? o.items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0)
              : o.subtotal;
          const safeDiscount = Math.min(itemsTotal, Math.max(0, nextTotalDiscount));
          const nextTotal = Math.max(0, itemsTotal - safeDiscount);
          const nextShareCount = (o.shareCount || 0) + 1;
          const nextPlatforms = platform
            ? [...(o.sharePlatforms || []), platform]
            : o.sharePlatforms;
          return {
            ...o,
            subtotal: itemsTotal,
            discount: safeDiscount,
            shareDiscountAmount: safeDiscount,
            shareCount: nextShareCount,
            sharePlatforms: nextPlatforms,
            total: nextTotal,
          };
        });
        try {
          localStorage.setItem('app_fnb_orders', JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
      window.setTimeout(() => {
        void performSync(true);
      }, 150);
    },
    [performSync]
  );

  const handleApplyTableShareDiscount = useCallback(
    (tableId: string, nextTotalDiscount: number, platform?: string) => {
      setFnbOrders((prev) => {
        let appliedFirst = false;
        const updated = prev.map((o) => {
          if (
            o.tableId !== tableId ||
            o.status === 'PAID' ||
            o.status === 'CANCELLED' ||
            appliedFirst
          ) {
            return o;
          }
          appliedFirst = true;
          const itemsTotal =
            o.items.length > 0
              ? o.items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0)
              : o.subtotal;
          const safeDiscount = Math.min(itemsTotal, Math.max(0, nextTotalDiscount));
          const nextTotal = Math.max(0, itemsTotal - safeDiscount);
          return {
            ...o,
            subtotal: itemsTotal,
            discount: safeDiscount,
            shareDiscountAmount: safeDiscount,
            shareCount: (o.shareCount || 0) + 1,
            sharePlatforms: platform ? [...(o.sharePlatforms || []), platform] : o.sharePlatforms,
            total: nextTotal,
          };
        });
        try {
          localStorage.setItem('app_fnb_orders', JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
      window.setTimeout(() => {
        void performSync(true);
      }, 150);
    },
    [performSync]
  );

  const handleAddFnbTable = useCallback((newTable: FnbTableRecord) => {
    setFnbTables((prev) => [...prev, newTable]);
  }, []);

  const handleDeleteFnbTable = useCallback((tableId: string) => {
    setFnbTables((prev) => prev.filter((t) => t.id !== tableId));
  }, []);

  const handleUpdateTableStaffAssignments = useCallback(
    (updates: TableStaffAssignmentMap) => {
      if (!updates || Object.keys(updates).length === 0) return;

      const fnbTableIds = new Set(fnbTables.map((t) => t.id));
      let touchedFnbTables = false;
      const nextFnbTables = fnbTables.map((t) => {
        if (!Object.prototype.hasOwnProperty.call(updates, t.id)) return t;
        touchedFnbTables = true;
        const assignment = updates[t.id];
        return {
          ...t,
          assignedStaffId: assignment?.staffId || undefined,
          assignedStaffName: assignment?.staffName || undefined,
        };
      });
      if (touchedFnbTables) {
        setFnbTables(nextFnbTables);
        try {
          localStorage.setItem('app_fnb_tables', JSON.stringify(nextFnbTables));
        } catch {
          // ignore
        }
      }

      setTableStaffAssignments((prev) => {
        const next = { ...prev };
        let changed = false;
        Object.entries(updates).forEach(([tableId, assignment]) => {
          if (fnbTableIds.has(tableId)) return;
          next[tableId] = assignment ? { staffId: assignment.staffId, staffName: assignment.staffName } : null;
          changed = true;
        });
        if (!changed) return prev;
        try {
          localStorage.setItem('app_fnb_table_staff_map', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      window.setTimeout(() => {
        void performSync(true);
      }, 150);
    },
    [fnbTables, performSync]
  );

  const handleCallStaffForTable = useCallback(
    (payload: { tableId: string; customerName?: string; note?: string }): FnbStaffCallRecord => {
      const targetTable = combinedMenuTables.find((t) => t.id === payload.tableId);
      const hasOverride = Object.prototype.hasOwnProperty.call(
        tableStaffAssignments,
        payload.tableId
      );
      const override = hasOverride ? tableStaffAssignments[payload.tableId] : undefined;
      const resolvedStaffId =
        targetTable?.assignedStaffId ||
        (hasOverride ? override?.staffId : undefined) ||
        (payload.tableId.startsWith('EMP-') && !hasOverride ? payload.tableId.slice(4) : undefined);
      const matchedStaff = resolvedStaffId
        ? allStaff.find((s) => s.employeeId === resolvedStaffId)
        : undefined;
      const resolvedStaffName =
        matchedStaff?.fullName ||
        targetTable?.assignedStaffName ||
        (hasOverride ? override?.staffName : undefined);

      const cleanTableName = targetTable?.name
        ? targetTable.name.split(' · ')[0].trim() || targetTable.name
        : payload.tableId;

      const nowMs = Date.now();
      const nextCall: FnbStaffCallRecord = {
        id: `call-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
        callNumber: `CALL-${101 + fnbStaffCalls.length}`,
        tableId: payload.tableId,
        tableName: cleanTableName,
        assignedStaffId: matchedStaff?.employeeId || resolvedStaffId,
        assignedStaffName: resolvedStaffName,
        customerName: payload.customerName,
        note: payload.note,
        status: 'PENDING',
        createdAt: new Date().toLocaleString('vi-VN'),
        createdAtMs: nowMs,
      };

      setFnbStaffCalls((prev) => {
        const next = [nextCall, ...prev].slice(0, 60);
        void publishStaffCallsUpdate(next);
        return next;
      });

      window.setTimeout(() => {
        void performSync(true);
      }, 200);

      return nextCall;
    },
    [combinedMenuTables, tableStaffAssignments, allStaff, fnbStaffCalls.length, performSync]
  );

  const handleResolveStaffCall = useCallback(
    (callId: string, nextStatus: 'ACKNOWLEDGED' | 'DONE') => {
      const handledAt = new Date().toLocaleString('vi-VN');
      const handledBy = currentUser?.fullName || currentUser?.username || 'Nhân viên';
      setFnbStaffCalls((prev) => {
        const next = prev.map((c) =>
          c.id === callId
            ? {
                ...c,
                status: nextStatus,
                handledAt,
                handledBy,
              }
            : c
        );
        void publishStaffCallsUpdate(next);
        return next;
      });

      window.setTimeout(() => {
        void performSync(true);
      }, 200);
    },
    [currentUser, performSync]
  );

  const handleAddMenuItem = useCallback((newItem: MenuItemRecord) => {
    const stampedItem: MenuItemRecord = {
      ...newItem,
      createdAt: newItem.createdAt ?? Date.now(),
    };
    setMenuItems((prev) => [stampedItem, ...prev]);
  }, []);

  const handleAddMenuCategory = useCallback((newCategory: MenuCategoryRecord) => {
    setMenuCategories((prev) => {
      const normalized = normalizeMenuCategories(prev);
      const exists = normalized.some(
        (c) =>
          c.id.toLowerCase() === newCategory.id.toLowerCase() ||
          c.name.trim().toLowerCase() === newCategory.name.trim().toLowerCase()
      );
      if (exists) return normalized;
      return [...normalized, newCategory];
    });
  }, []);

  const handleDeleteMenuCategory = useCallback((categoryId: string) => {
    if (DEFAULT_MENU_CATEGORIES.some((d) => d.id === categoryId)) return;
    setMenuCategories((prev) =>
      normalizeMenuCategories(prev).filter((c) => c.id !== categoryId)
    );
  }, []);

  const handleAddItemToTableOrder = useCallback(
    (payload: {
      tableId: string;
      tableName: string;
      staff?: StaffRecord;
      item: FnbOrderItem;
      seedItems?: FnbOrderItem[];
    }) => {
      const nowStr = new Date().toLocaleString('vi-VN');
      setFnbOrders((prev) => {
        const activeIdx = prev.findIndex(
          (o) => o.tableId === payload.tableId && o.status !== 'PAID' && o.status !== 'CANCELLED'
        );
        if (activeIdx >= 0) {
          return prev.map((o, idx) => {
            if (idx !== activeIdx) return o;
            const nextItems = [...o.items, payload.item];
            const subtotal = nextItems.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
            return {
              ...o,
              items: nextItems,
              subtotal,
              total: Math.max(0, subtotal - (o.discount || 0)),
            };
          });
        }

        const baseItems = payload.seedItems ? [...payload.seedItems] : [];
        const nextItems = [...baseItems, payload.item];
        const subtotal = nextItems.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
        const nextNum = 101 + prev.length;
        const freshOrder: FnbOrderRecord = {
          id: `ord-adm-${Date.now()}`,
          orderNumber: `ORD-${nextNum}`,
          tableId: payload.tableId,
          tableName: payload.staff
            ? `${payload.tableName} · ${payload.staff.fullName}`
            : payload.tableName,
          customerName: payload.staff?.fullName,
          orderType: 'DINE_IN',
          items: nextItems,
          subtotal,
          discount: 0,
          total: subtotal,
          status: 'PENDING',
          createdAt: nowStr,
        };
        return [freshOrder, ...prev];
      });
      adjustMenuStockForOrderItems([payload.item], 'DEDUCT');
      if (payload.tableId !== 'TAKEAWAY' && !payload.tableId.startsWith('EMP-')) {
        setFnbTables((prev) =>
          prev.map((t) => (t.id === payload.tableId ? { ...t, status: 'OCCUPIED' } : t))
        );
      }
    },
    [adjustMenuStockForOrderItems]
  );

  const handlePayEmployeeTable = useCallback(
    (payload: {
      tableId: string;
      tableName: string;
      staff?: StaffRecord;
      items: FnbOrderItem[];
      paymentMethod: 'CASH' | 'VIETQR';
      discount: number;
      cashTendered?: number;
      changeAmount?: number;
      transferRef?: string;
      bankShortName?: string;
      accountNumber?: string;
      cashierName?: string;
    }) => {
      const paidAt = new Date().toLocaleString('vi-VN');
      const resolvedCashier =
        payload.cashierName || currentUser?.fullName || currentUser?.username || 'Thu ngân';
      const resolvedRef =
        payload.transferRef ||
        `${payload.paymentMethod === 'VIETQR' ? 'FT' : 'TM'}${Date.now().toString().slice(-6)}`;
      const resolvedBankShort = payload.bankShortName || fnbBankConfig.bankShortName;
      const resolvedAccountNum = payload.accountNumber || fnbBankConfig.accountNumber;

      setFnbOrders((prev) => {
        const hasActive = prev.some(
          (o) => o.tableId === payload.tableId && o.status !== 'PAID' && o.status !== 'CANCELLED'
        );
        let nextOrders: FnbOrderRecord[];
        if (hasActive) {
          let discountApplied = false;
          nextOrders = prev.map((o) => {
            if (o.tableId !== payload.tableId || o.status === 'PAID' || o.status === 'CANCELLED') {
              return o;
            }
            const appliedDiscount = !discountApplied ? Math.max(0, payload.discount) : 0;
            discountApplied = true;
            const itemsTotal =
              o.items.length > 0
                ? o.items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0)
                : o.subtotal;
            const nextTotal = Math.max(0, itemsTotal - appliedDiscount);
            const cashTendered =
              typeof payload.cashTendered === 'number'
                ? Math.max(nextTotal, payload.cashTendered)
                : nextTotal;
            const changeAmount =
              typeof payload.changeAmount === 'number'
                ? Math.max(0, payload.changeAmount)
                : Math.max(0, cashTendered - nextTotal);
            return {
              ...o,
              subtotal: itemsTotal,
              discount: appliedDiscount,
              total: nextTotal,
              status: 'PAID' as const,
              paymentMethod: payload.paymentMethod,
              cashTendered,
              changeAmount,
              cashierName: resolvedCashier,
              transferRef: resolvedRef,
              bankShortName: resolvedBankShort,
              accountNumber: resolvedAccountNum,
              amountInWords: numberToVietnameseWords(nextTotal),
              paidAt,
              invoiceSavedAt: paidAt,
            };
          });
        } else {
          const subtotal = payload.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
          const appliedDiscount = Math.max(0, payload.discount);
          const nextTotal = Math.max(0, subtotal - appliedDiscount);
          const cashTendered =
            typeof payload.cashTendered === 'number'
              ? Math.max(nextTotal, payload.cashTendered)
              : nextTotal;
          const changeAmount =
            typeof payload.changeAmount === 'number'
              ? Math.max(0, payload.changeAmount)
              : Math.max(0, cashTendered - nextTotal);
          const nextNum = 101 + prev.length;
          const settledOrder: FnbOrderRecord = {
            id: `ord-emp-${Date.now()}`,
            orderNumber: `ORD-${nextNum}`,
            tableId: payload.tableId,
            tableName: payload.staff
              ? `${payload.tableName} · ${payload.staff.fullName}`
              : payload.tableName,
            customerName: payload.staff?.fullName || 'Khách Tại Bàn',
            orderType: 'DINE_IN',
            items: payload.items,
            subtotal,
            discount: appliedDiscount,
            total: nextTotal,
            status: 'PAID',
            paymentMethod: payload.paymentMethod,
            cashTendered,
            changeAmount,
            cashierName: resolvedCashier,
            transferRef: resolvedRef,
            bankShortName: resolvedBankShort,
            accountNumber: resolvedAccountNum,
            amountInWords: numberToVietnameseWords(nextTotal),
            createdAt: paidAt,
            paidAt,
            invoiceSavedAt: paidAt,
          };
          nextOrders = [settledOrder, ...prev];
        }
        try {
          localStorage.setItem('app_fnb_orders', JSON.stringify(nextOrders));
        } catch {
          // ignore
        }
        return nextOrders;
      });
      if (!payload.tableId.startsWith('EMP-')) {
        setFnbTables((prev) =>
          prev.map((t) =>
            t.id === payload.tableId ? { ...t, status: 'AVAILABLE', guestCount: undefined } : t
          )
        );
      }
      lastPaidTableTimestampRef.current.set(payload.tableId, Date.now());
      window.setTimeout(() => {
        void performSync(true);
      }, 150);
    },
    [currentUser, fnbBankConfig, performSync]
  );

  const lastPaidTableTimestampRef = useRef<Map<string, number>>(new Map());
  const settledStationCheckoutIdsRef = useRef<Set<string>>(new Set());

  const handleConfirmStationCheckout = useCallback(
    async (checkout: PaymentStationCheckoutDoc) => {
      if (!checkout?.checkoutId) return;
      if (settledStationCheckoutIdsRef.current.has(checkout.checkoutId)) return;
      settledStationCheckoutIdsRef.current.add(checkout.checkoutId);

      // Avoid double-settling if Dashboard FnbPaymentModal already settled this table moments ago
      const lastTablePaidTs = lastPaidTableTimestampRef.current.get(checkout.tableId) || 0;
      if (Date.now() - lastTablePaidTs < 8000) return;

      const remoteMeta =
        typeof checkout.cashTendered === 'number'
          ? null
          : await fetchPaymentStationMeta(checkout.checkoutId);

      const matchedStaff = checkout.staffId
        ? allStaff.find((s) => s.employeeId === checkout.staffId)
        : undefined;
      handlePayEmployeeTable({
        tableId: checkout.tableId,
        tableName: checkout.tableName,
        staff: matchedStaff,
        items: checkout.items.map((it) => ({
          id: it.id,
          menuItemId: it.id,
          name: it.name,
          category: 'Món đặt',
          unitPrice: it.unitPrice,
          quantity: it.quantity,
          size: it.size as 'M' | 'L' | undefined,
        })),
        paymentMethod: checkout.paymentMethod,
        discount: checkout.discount,
        cashTendered:
          typeof checkout.cashTendered === 'number'
            ? checkout.cashTendered
            : remoteMeta?.cashTendered,
        changeAmount:
          typeof checkout.changeAmount === 'number'
            ? checkout.changeAmount
            : remoteMeta?.changeAmount,
        transferRef: checkout.transferRef || remoteMeta?.transferRef,
        bankShortName: checkout.bankConfig?.bankShortName || fnbBankConfig.bankShortName,
        accountNumber: checkout.bankConfig?.accountNumber || fnbBankConfig.accountNumber,
        cashierName:
          checkout.cashierName ||
          remoteMeta?.cashierName ||
          checkout.staffName ||
          checkout.initiatedBy,
      });
    },
    [allStaff, fnbBankConfig, handlePayEmployeeTable]
  );

  // Listen for confirmations coming from a standalone/remote Payment Station (?payment=1)
  useEffect(() => {
    if (!currentUser || isPaymentStationOpen) return;
    const unsubscribe = subscribePaymentStationCheckout((checkout) => {
      if (checkout && checkout.status === 'PAID') {
        handleConfirmStationCheckout(checkout);
      }
    });
    return unsubscribe;
  }, [currentUser, isPaymentStationOpen, handleConfirmStationCheckout]);

  const handleReopenEmployeeTable = useCallback(
    (payload: {
      tableId: string;
      tableName: string;
      staff?: StaffRecord;
      items: FnbOrderItem[];
    }) => {
      const createdAt = new Date().toLocaleString('vi-VN');
      const subtotal = payload.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
      setFnbOrders((prev) => {
        const nextNum = 101 + prev.length;
        const freshOrder: FnbOrderRecord = {
          id: `ord-emp-${Date.now()}`,
          orderNumber: `ORD-${nextNum}`,
          tableId: payload.tableId,
          tableName: payload.staff
            ? `${payload.tableName} · ${payload.staff.fullName}`
            : payload.tableName,
          customerName: payload.staff?.fullName || 'Khách Tại Bàn',
          orderType: 'DINE_IN',
          items: payload.items.map((item, idx) => ({
            ...item,
            id: `reopen-${Date.now()}-${idx}`,
          })),
          subtotal,
          discount: 0,
          total: subtotal,
          status: 'PENDING',
          createdAt,
        };
        return [freshOrder, ...prev];
      });
      if (!payload.tableId.startsWith('EMP-')) {
        setFnbTables((prev) =>
          prev.map((t) => (t.id === payload.tableId ? { ...t, status: 'OCCUPIED' } : t))
        );
      }
    },
    []
  );

  const handleLogin = useCallback((user: UserAccount) => {
    const safeUser = sanitizeSessionUser(user);
    setViewingProfileStaff(null);
    setCurrentUser(safeUser);
    saveActiveSession(safeUser);
    if (safeUser.role === 'staff') {
      setActiveTab('home');
      setActiveItem('personal_profile');
      saveActiveRouteState('home', 'personal_profile');
    } else if (safeUser.role === 'guest' || safeUser.role === 'customer') {
      setActiveTab('fnb_menu');
      setActiveItem('customer_menu');
      if (safeUser.role === 'customer') {
        setSelectedMenuTableId('DELIVERY');
        saveActiveRouteState('fnb_menu', 'customer_menu', 'DELIVERY');
      } else {
        saveActiveRouteState('fnb_menu', 'customer_menu');
      }
    } else if (safeUser.role === 'qrcode') {
      setActiveTab('home');
      setActiveItem('qr_attendance_kiosk');
      saveActiveRouteState('home', 'qr_attendance_kiosk');
    } else if (safeUser.role === 'payment_kiosk') {
      setActiveTab('payment_station');
      setActiveItem('payment_kiosk');
      saveActiveRouteState('payment_station', 'payment_kiosk');
    } else if (safeUser.role === 'security') {
      setActiveTab('security');
      setActiveItem('security_gate_log');
      saveActiveRouteState('security', 'security_gate_log');
    } else if (safeUser.role === 'delivery') {
      setActiveTab('delivery');
      setActiveItem('fnb_delivery_orders');
      saveActiveRouteState('delivery', 'fnb_delivery_orders');
    } else {
      setActiveTab('home');
      setActiveItem('dashboard_home');
      saveActiveRouteState('home', 'dashboard_home');
    }
  }, []);

  const handleLogout = useCallback(() => {
    clearActiveSession();
    setViewingProfileStaff(null);
    setCurrentUser(null);
  }, []);

  const handleRegisterCustomer = useCallback(
    async (payload: {
      fullName: string;
      phone: string;
      address: string;
      password: string;
      lat?: number;
      lng?: number;
    }): Promise<{ ok: boolean; error?: string; user?: UserAccount }> => {
      const normalizedPhone = normalizePhoneUsername(payload.phone);
      const digitsOnly = normalizedPhone.replace(/\D/g, '');
      if (digitsOnly.length < 9 || digitsOnly.length > 12) {
        return { ok: false, error: 'Số điện thoại không hợp lệ (cần 9–12 chữ số).' };
      }

      const duplicate = userAccounts.some(
        (u) =>
          normalizePhoneUsername(u.phone || u.username) === normalizedPhone ||
          (u.username || '').trim().toLowerCase() === normalizedPhone
      );
      if (duplicate) {
        return {
          ok: false,
          error: 'Số điện thoại này đã có tài khoản. Vui lòng chuyển sang tab Đăng nhập.',
        };
      }

      const passwordHash = await hashCustomerPassword(payload.password);

      const hasValidProvidedCoords =
        typeof payload.lat === 'number' &&
        Number.isFinite(payload.lat) &&
        payload.lat >= -90 &&
        payload.lat <= 90 &&
        typeof payload.lng === 'number' &&
        Number.isFinite(payload.lng) &&
        payload.lng >= -180 &&
        payload.lng <= 180;

      let geoLat: number | undefined = hasValidProvidedCoords ? Number(payload.lat!.toFixed(6)) : undefined;
      let geoLng: number | undefined = hasValidProvidedCoords ? Number(payload.lng!.toFixed(6)) : undefined;

      if (!hasValidProvidedCoords) {
        try {
          const res = await fetch(resolveApiUrl('/api/delivery-route'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'GEOCODE', address: payload.address.trim() }),
          });
          if (res.ok) {
            const json = (await res.json()) as {
              success?: boolean;
              point?: { lat: number; lng: number };
            };
            if (json.success && json.point) {
              geoLat = json.point.lat;
              geoLng = json.point.lng;
            }
          }
        } catch {
          // Fallback: DeliveryManagementTab will geocode on demand when opening the order
        }
      }

      const nowIso = new Date().toISOString();
      const newUser: UserAccount = {
        username: normalizedPhone,
        passwordHash,
        fullName: payload.fullName.trim(),
        role: 'customer',
        phone: payload.phone.trim(),
        address: payload.address.trim(),
        lat: geoLat,
        lng: geoLng,
        locationUpdatedAt: typeof geoLat === 'number' && typeof geoLng === 'number' ? nowIso : undefined,
        createdAt: nowIso,
      };

      setUserAccounts((prev) => [...prev, newUser]);
      updatePublicCatalogUrl(false);
      updatePublicMenuUrl(false);
      updateQrcodeGateUrl(false);
      setIsPublicCatalogOpen(false);
      setIsPublicMenuOpen(false);
      setIsQrcodeGateOpen(false);
      handleLogin(newUser);
      window.setTimeout(() => void performSync(true), 250);
      return { ok: true, user: newUser };
    },
    [userAccounts, handleLogin, performSync]
  );

  const handleCustomerLogin = useCallback(
    async (
      phone: string,
      password: string
    ): Promise<{ ok: boolean; error?: string; user?: UserAccount }> => {
      const normalizedPhone = normalizePhoneUsername(phone);
      const found = userAccounts.find(
        (u) =>
          u.role === 'customer' &&
          (normalizePhoneUsername(u.phone || u.username) === normalizedPhone ||
            (u.username || '').trim().toLowerCase() === phone.trim().toLowerCase())
      );
      if (!found) {
        return {
          ok: false,
          error: 'Không tìm thấy tài khoản khách hàng với số điện thoại này.',
        };
      }

      const matched = found.passwordHash
        ? await verifyCustomerPassword(password.trim(), found.passwordHash)
        : (found.password || '').trim() === password.trim();
      if (!matched) {
        return { ok: false, error: 'Mật khẩu khách hàng chưa chính xác.' };
      }

      updatePublicCatalogUrl(false);
      updatePublicMenuUrl(false);
      updateQrcodeGateUrl(false);
      setIsPublicCatalogOpen(false);
      setIsPublicMenuOpen(false);
      setIsQrcodeGateOpen(false);
      handleLogin(found);
      return { ok: true, user: found };
    },
    [userAccounts, handleLogin]
  );

  const handleRenameCustomerUsername = useCallback(
    (oldUsername: string, newUsername: string) => {
      const oldLower = String(oldUsername || '').trim().toLowerCase();
      const nextTrimmed = String(newUsername || '').trim();
      if (!oldLower || !nextTrimmed || oldLower === nextTrimmed.toLowerCase()) return;
      setFnbOrders((prev) =>
        prev.map((order) =>
          (order.customerUsername || '').trim().toLowerCase() === oldLower
            ? { ...order, customerUsername: nextTrimmed }
            : order
        )
      );
    },
    []
  );

  const handleUpdateCustomerProfile = useCallback(
    async (payload: {
      fullName: string;
      phone: string;
      address: string;
      lat?: number;
      lng?: number;
      locationNote?: string;
    }): Promise<{ ok: boolean; error?: string; user?: UserAccount }> => {
      if (!currentUser) {
        return { ok: false, error: 'Chưa đăng nhập tài khoản khách hàng.' };
      }

      const cleanName = payload.fullName.trim();
      const cleanPhone = payload.phone.trim();
      const cleanAddress = payload.address.trim();
      const cleanLocationNote = (payload.locationNote || '').trim();

      if (cleanName.length < 2) {
        return { ok: false, error: 'Vui lòng nhập họ và tên hợp lệ (ít nhất 2 ký tự).' };
      }

      const normalizedPhone = normalizePhoneUsername(cleanPhone);
      const digitsOnly = normalizedPhone.replace(/\D/g, '');
      if (digitsOnly.length < 9 || digitsOnly.length > 12) {
        return { ok: false, error: 'Số điện thoại không hợp lệ (cần 9–12 chữ số).' };
      }

      if (cleanAddress.length < 5) {
        return { ok: false, error: 'Vui lòng nhập địa chỉ giao hàng chi tiết hơn.' };
      }

      const oldUsernameLower = currentUser.username.trim().toLowerCase();
      const duplicate = userAccounts.some(
        (u) =>
          u.username.trim().toLowerCase() !== oldUsernameLower &&
          (normalizePhoneUsername(u.phone || u.username) === normalizedPhone ||
            (u.username || '').trim().toLowerCase() === normalizedPhone)
      );
      if (duplicate) {
        return {
          ok: false,
          error: 'Số điện thoại này đã thuộc về tài khoản khách hàng khác.',
        };
      }

      const hasValidCoords =
        typeof payload.lat === 'number' &&
        Number.isFinite(payload.lat) &&
        payload.lat >= -90 &&
        payload.lat <= 90 &&
        typeof payload.lng === 'number' &&
        Number.isFinite(payload.lng) &&
        payload.lng >= -180 &&
        payload.lng <= 180;

      let nextLat: number | undefined = hasValidCoords
        ? Number(payload.lat!.toFixed(6))
        : undefined;
      let nextLng: number | undefined = hasValidCoords
        ? Number(payload.lng!.toFixed(6))
        : undefined;

      const addressChanged = cleanAddress !== (currentUser.address || '').trim();
      if (!hasValidCoords) {
        if (
          !addressChanged &&
          typeof currentUser.lat === 'number' &&
          typeof currentUser.lng === 'number'
        ) {
          nextLat = currentUser.lat;
          nextLng = currentUser.lng;
        } else {
          try {
            const res = await fetch(resolveApiUrl('/api/delivery-route'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'GEOCODE', address: cleanAddress }),
            });
            if (res.ok) {
              const json = (await res.json()) as {
                success?: boolean;
                point?: { lat: number; lng: number };
              };
              if (json.success && json.point) {
                nextLat = json.point.lat;
                nextLng = json.point.lng;
              }
            }
          } catch {
            // Keep coordinates optional if geocoder is unreachable
          }
        }
      }

      const nextUsername =
        currentUser.role === 'customer' ? normalizedPhone : currentUser.username;
      const nowIso = new Date().toISOString();

      const updatedAccount: UserAccount = {
        ...currentUser,
        username: nextUsername,
        fullName: cleanName,
        phone: cleanPhone,
        address: cleanAddress,
        lat: nextLat,
        lng: nextLng,
        locationNote: cleanLocationNote || undefined,
        locationUpdatedAt: nowIso,
      };

      setUserAccounts((prev) => {
        const exists = prev.some(
          (u) => u.username.trim().toLowerCase() === oldUsernameLower
        );
        if (!exists) return [...prev, updatedAccount];
        return prev.map((u) => {
          if (u.username.trim().toLowerCase() !== oldUsernameLower) return u;
          return {
            ...u,
            username: u.role === 'customer' ? normalizedPhone : u.username,
            fullName: cleanName,
            phone: cleanPhone,
            address: cleanAddress,
            lat: nextLat,
            lng: nextLng,
            locationNote: cleanLocationNote || undefined,
            locationUpdatedAt: nowIso,
          };
        });
      });

      setCurrentUser(sanitizeSessionUser(updatedAccount));

      if (
        currentUser.role === 'customer' &&
        nextUsername.toLowerCase() !== oldUsernameLower
      ) {
        handleRenameCustomerUsername(currentUser.username, nextUsername);
      }

      window.setTimeout(() => void performSync(true), 250);
      return { ok: true, user: updatedAccount };
    },
    [currentUser, userAccounts, handleRenameCustomerUsername, performSync]
  );

  if (!currentUser) {
    if (qrRouteParams) {
      if (!initialSyncDone && !matchedQrStaff) {
        return (
          <div className="min-h-dvh bg-slate-100 dark:bg-[#090f1a] text-slate-900 dark:text-slate-100 flex items-center justify-center safe-area-page relative overflow-hidden">
            <div className="relative z-10 bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-sm w-full text-center space-y-3 shadow-2xl">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Đang tải hồ sơ qua Mã QR...
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Đang đồng bộ và xác thực quyền truy cập cho mã nhân viên{' '}
                <span className="font-mono text-cyan-700 dark:text-cyan-300 font-bold">{qrRouteParams.employeeId}</span>.
              </p>
            </div>
          </div>
        );
      }

      if (isQrAuthorized && matchedQrStaff) {
        const needsChange = staffNeedsFirstPinChange(matchedQrStaff);
        const isVerifiedForSession = verifiedQrPins[matchedQrStaff.employeeId];

        if (needsChange || !isVerifiedForSession) {
          return (
            <StaffPinGateScreen
              staff={matchedQrStaff}
              mode={needsChange ? 'force_change' : 'verify'}
              contextLabel="Truy Cập Nhanh Bằng Mã QR"
              onSuccessChangePin={(newPin) => {
                handleUpdateStaffInfo({
                  ...matchedQrStaff,
                  securityPin: newPin,
                  mustChangePin: false,
                  pinUpdatedAt: new Date().toLocaleString('vi-VN'),
                  pinUpdatedBy: matchedQrStaff.employeeId,
                });
                setVerifiedQrPins((prev) => ({
                  ...prev,
                  [matchedQrStaff.employeeId]: true,
                }));
              }}
              onSuccessVerify={() => {
                setVerifiedQrPins((prev) => ({
                  ...prev,
                  [matchedQrStaff.employeeId]: true,
                }));
              }}
              onBackToLogin={() => {
                clearStaffQrParamsFromUrl();
                setQrRouteParams(null);
              }}
            />
          );
        }

        const qrUser: UserAccount = {
          username: matchedQrStaff.employeeId,
          fullName: matchedQrStaff.fullName,
          role: 'staff',
          employeeId: matchedQrStaff.employeeId,
          department: matchedQrStaff.department || DEFAULT_STORE_DEPARTMENT,
        };

        return (
          <div className="min-h-dvh bg-slate-100 dark:bg-[#090f1a] text-slate-900 dark:text-slate-100 flex flex-col safe-area-inset-shell relative overflow-hidden">
            <header className="relative z-10 h-14 bg-[#e8f4fe] dark:bg-[#07111e] border-b border-sky-200 dark:border-slate-800/90 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 overflow-hidden">
              <HeaderSkyBackdrop />
              <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white/80 dark:bg-cyan-500/15 border border-sky-300 dark:border-cyan-500/40 flex items-center justify-center text-sky-700 dark:text-cyan-400 shrink-0">
                  <QrCode className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white tracking-wider uppercase truncate">
                    QUỲNH TEA · TRUY CẬP NHANH HỒ SƠ QR
                  </div>
                  <div className="text-[11px] text-sky-700 dark:text-cyan-400 font-mono truncate">
                    {matchedQrStaff.fullName} · {matchedQrStaff.employeeId}
                  </div>
                </div>
              </div>

              <div className="relative z-10 flex items-center gap-2 shrink-0">
                <ThemeWeatherTogglePill showWeather={false} />
                <button
                  type="button"
                  onClick={() => {
                    clearStaffQrParamsFromUrl();
                    setQrRouteParams(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/85 hover:bg-white dark:bg-slate-900 dark:hover:bg-slate-800 border border-sky-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                  <span>Đăng Nhập Hệ Thống</span>
                </button>
              </div>
            </header>

            <main className="relative z-10 flex-1 overflow-y-auto custom-scrollbar">
              <EmployeeProfile
                currentUser={qrUser}
                staffInfo={matchedQrStaff}
                allStaff={allStaff}
                contracts={contracts}
                salarySlips={salarySlipRecords}
                payrollRecords={payrollRecords}
                overtimeRecords={overtimeRecords}
                announcements={announcements}
                timekeepingRecords={timekeepingRecords}
                attendanceRequests={attendanceRequests}
                onRequestCorrection={(req) => setAttendanceRequests([req, ...attendanceRequests])}
                attendanceConfirmations={attendanceConfirmations}
                onUpdateAttendanceConfirmation={setAttendanceConfirmations}
                salaryConfigs={salaryConfigs}
                leaveRecords={leaveRecords}
                onAddLeaveRecord={handleAddLeaveRecord}
                onDeleteLeaveRecord={handleDeleteLeaveRecord}
                onUpdateStaffInfo={handleUpdateStaffInfo}
                onUpdateAvatar={(newUrl) => handleUpdateStaffInfo({ ...matchedQrStaff, avatarUrl: newUrl })}
                viewerHasSalaryAccess={true}
                isQrDirectAccess={true}
                canManageQr={false}
                canManualAttendance={false}
              />
            </main>
            <PWAPrompt installerLinks={installerLinks} />
          </div>
        );
      }

      const deniedReason = !matchedQrStaff
        ? `Không tìm thấy hồ sơ nhân viên với mã "${qrRouteParams.employeeId}".`
        : !isStaffQrEnabled(matchedQrStaff)
        ? `Quyền truy cập nhanh qua Mã QR cho nhân viên ${matchedQrStaff.fullName} (${matchedQrStaff.employeeId}) hiện đang bị TẮT bởi quản trị viên HC & NS.`
        : `Mã QR của nhân viên ${matchedQrStaff.fullName} (${matchedQrStaff.employeeId}) đã hết hạn hoặc đã bị thu hồi để cấp lại mã mới.`;

      return (
        <div className="min-h-dvh bg-slate-100 dark:bg-[#090f1a] text-slate-900 dark:text-slate-100 flex items-center justify-center safe-area-page relative overflow-hidden">
          <div className="relative z-10 bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl border border-rose-300 dark:border-rose-800/70 rounded-2xl p-6 max-w-md w-full text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950 border border-rose-200 dark:border-rose-700/70 flex items-center justify-center text-rose-600 dark:text-rose-400">
              <ShieldOff className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Không Thể Truy Cập Hồ Sơ Qua Mã QR</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{deniedReason}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                clearStaffQrParamsFromUrl();
                setQrRouteParams(null);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>Quay Về Trang Đăng Nhập</span>
            </button>
          </div>
        </div>
      );
    }

    if (publicInvoiceId) {
      const targetOrder = fnbOrders.find(
        (o) =>
          o.orderNumber.trim().toLowerCase() === publicInvoiceId.trim().toLowerCase() ||
          o.id.trim().toLowerCase() === publicInvoiceId.trim().toLowerCase()
      );

      return (
        <div className="h-dvh bg-slate-100 dark:bg-[#090f1a] text-slate-900 dark:text-slate-100 flex flex-col safe-area-inset-shell relative overflow-hidden">
          <header className="relative z-10 h-14 bg-[#e8f4fe] dark:bg-[#07111e] border-b border-sky-200 dark:border-slate-800/90 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 overflow-hidden">
            <HeaderSkyBackdrop />
            <div className="relative z-10 flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-white/80 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/40 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                <Receipt className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 dark:text-white tracking-wider uppercase truncate">
                  QUỲNH TEA · HÓA ĐƠN ĐIỆN TỬ
                </div>
                <div className="text-[11px] text-amber-700 dark:text-amber-300 font-mono truncate">
                  Mã HĐ: {publicInvoiceId}
                </div>
              </div>
            </div>

            <div className="relative z-10 flex items-center gap-2 shrink-0">
              <ThemeWeatherTogglePill showWeather={false} />
              <button
                type="button"
                onClick={() => {
                  updatePublicInvoiceUrl(false);
                  setPublicInvoiceId(null);
                  const targetTable = targetOrder?.tableId || 'B01';
                  updatePublicMenuUrl(true, targetTable);
                  setSelectedMenuTableId(targetTable);
                  setIsPublicMenuOpen(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow transition-colors"
              >
                <Coffee className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Xem Menu Đặt Món</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  updatePublicInvoiceUrl(false);
                  setPublicInvoiceId(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-white/85 hover:bg-white dark:bg-slate-900 dark:hover:bg-slate-800 border border-sky-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                <span className="hidden sm:inline">Đăng Nhập Quán</span>
              </button>
            </div>
          </header>

          <main className="relative z-10 flex-1 overflow-y-auto custom-scrollbar p-3 sm:p-6 flex items-center justify-center">
            {targetOrder ? (
              <FnbReceiptModal
                isOpen={true}
                invoiceNumber={targetOrder.orderNumber}
                tableName={targetOrder.tableName}
                customerName={targetOrder.customerName}
                customerPhone={targetOrder.customerPhone}
                cashierName={targetOrder.cashierName}
                items={targetOrder.items}
                subtotal={targetOrder.subtotal}
                discount={targetOrder.discount}
                initialCashTendered={targetOrder.cashTendered}
                isPaid={targetOrder.status === 'PAID'}
                paidAt={targetOrder.paidAt || targetOrder.createdAt}
                paidMethod={targetOrder.paymentMethod}
                transferRef={targetOrder.transferRef}
                bankConfig={{
                  ...fnbBankConfig,
                  bankShortName: targetOrder.bankShortName || fnbBankConfig.bankShortName,
                  accountNumber: targetOrder.accountNumber || fnbBankConfig.accountNumber,
                }}
                shareDiscountConfig={shareDiscountConfig}
                onApplyShareDiscount={
                  targetOrder.status !== 'PAID'
                    ? (_, nextTotalDiscount, platform) =>
                        handleApplyOrderShareDiscount(targetOrder.id, nextTotalDiscount, platform)
                    : undefined
                }
                onClose={() => {
                  updatePublicInvoiceUrl(false);
                  setPublicInvoiceId(null);
                }}
              />
            ) : (
              <div className="max-w-md w-full p-6 rounded-2xl bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 text-center space-y-4 shadow-2xl">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
                  <Receipt className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Tra Cứu Hóa Đơn Điện Tử</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Đang tìm kiếm thông tin hóa đơn số <strong className="text-amber-700 dark:text-amber-300 font-mono">{publicInvoiceId}</strong>. Bạn có thể mở Menu gọi món tại bàn hoặc quay về trang đăng nhập của quán.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      updatePublicInvoiceUrl(false);
                      setPublicInvoiceId(null);
                      setIsPublicMenuOpen(true);
                      updatePublicMenuUrl(true, 'B01');
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow"
                  >
                    <Coffee className="w-3.5 h-3.5" />
                    <span>Mở Menu Chọn Món</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updatePublicInvoiceUrl(false);
                      setPublicInvoiceId(null);
                    }}
                    className="py-2 px-3 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Về Trang Chủ
                  </button>
                </div>
              </div>
            )}
          </main>
          <PWAPrompt installerLinks={installerLinks} />
        </div>
      );
    }

    if (isPublicMenuOpen) {
      return (
        <div className="h-dvh bg-slate-100 dark:bg-[#090f1a] text-slate-900 dark:text-slate-100 flex flex-col safe-area-inset-shell relative overflow-hidden">
          <main className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar">
            <CustomerMenuTab
              menuItems={menuItems}
              menuCategories={menuCategories}
              tables={combinedMenuTables}
              orders={fnbOrders}
              staffCalls={fnbStaffCalls}
              selectedTableId={selectedMenuTableId}
              onSelectTableId={(tableId) => {
                setSelectedMenuTableId(tableId);
                updatePublicMenuUrl(true, tableId);
              }}
              onSubmitOrder={handleSubmitFnbOrder}
              onCallStaff={handleCallStaffForTable}
              shareDiscountConfig={shareDiscountConfig}
              isGuestMode={true}
              onRegisterCustomer={handleRegisterCustomer}
              onCustomerLogin={handleCustomerLogin}
              storeLocation={fnbStoreLocation}
              globalDriver={liveGlobalDriver}
              onUpdateOrderPhones={handleUpdateOrderPhones}
              onUpdateOrderCoords={handleUpdateOrderCoords}
              onBackToLogin={() => {
                updatePublicMenuUrl(false);
                setIsPublicMenuOpen(false);
              }}
            />
          </main>
          <AdminContactFooter variant="bar" className="hidden sm:block relative z-10 shrink-0" />
          <PWAPrompt installerLinks={installerLinks} />
        </div>
      );
    }

    if (isPublicCatalogOpen) {
      return (
        <div className="h-dvh bg-slate-100 dark:bg-[#090f1a] text-slate-900 dark:text-slate-100 flex flex-col safe-area-inset-shell relative overflow-hidden">
          <main className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar">
            <AppCatalogBrochure
              isPublicView={true}
              onBackToLogin={() => {
                updatePublicCatalogUrl(false);
                setIsPublicCatalogOpen(false);
              }}
            />
          </main>
          <AdminContactFooter variant="bar" className="relative z-10 shrink-0" />
          <PWAPrompt installerLinks={installerLinks} />
        </div>
      );
    }

    if (isPaymentStationOpen) {
      const user = currentUser as UserAccount | null;
      if (!user || user.role !== 'payment_kiosk') {
        return (
          <>
            <PaymentStationLoginGate
              onApprovedPaymentLogin={() => {
                updatePaymentStationUrl(false);
                setIsPaymentStationOpen(false);
                handleLogin(PAYMENT_STATION_ACCOUNT);
              }}
              onBackToLogin={() => {
                updatePaymentStationUrl(false);
                setIsPaymentStationOpen(false);
              }}
            />
            <PWAPrompt installerLinks={installerLinks} />
          </>
        );
      }

      return (
        <>
          <PaymentStationTab
            isStandaloneStation={true}
            bankConfig={fnbBankConfig}
            fnbOrders={fnbOrders}
            fnbTables={fnbTables}
            tableStaffAssignments={tableStaffAssignments}
            allStaff={allStaff}
            onConfirmStationPayment={handleConfirmStationCheckout}
            onExitToLogin={() => {
              updatePaymentStationUrl(false);
              setIsPaymentStationOpen(false);
              handleLogout();
            }}
          />
          <PWAPrompt installerLinks={installerLinks} />
        </>
      );
    }

    if (isQrcodeGateOpen) {
      return (
        <>
          <QrcodeStationLoginGate
            onApprovedQrcodeLogin={() => {
              updateQrcodeGateUrl(false);
              setIsQrcodeGateOpen(false);
              handleLogin(QRCODE_STATION_ACCOUNT);
            }}
            onBackToLogin={() => {
              updateQrcodeGateUrl(false);
              setIsQrcodeGateOpen(false);
            }}
          />
          <PWAPrompt installerLinks={installerLinks} />
        </>
      );
    }

    return (
      <>
        <Login
          users={userAccounts}
          allStaff={allStaff}
          onLogin={(user) => {
            updatePublicCatalogUrl(false);
            updatePublicMenuUrl(false);
            updateQrcodeGateUrl(false);
            updatePaymentStationUrl(false);
            setIsPublicCatalogOpen(false);
            setIsPublicMenuOpen(false);
            setIsQrcodeGateOpen(false);
            setIsPaymentStationOpen(false);
            handleLogin(user);
          }}
          onQrQuickAccess={({ employeeId, token }) => {
            updatePublicCatalogUrl(false);
            updatePublicMenuUrl(false);
            updateQrcodeGateUrl(false);
            updatePaymentStationUrl(false);
            setIsPublicCatalogOpen(false);
            setIsPublicMenuOpen(false);
            setIsQrcodeGateOpen(false);
            setIsPaymentStationOpen(false);
            setStaffQrParamsInUrl(employeeId, token);
            setQrRouteParams({ employeeId, token });
          }}
          onOpenCustomerMenu={() => {
            updatePublicCatalogUrl(false);
            updateQrcodeGateUrl(false);
            updatePaymentStationUrl(false);
            setIsPublicCatalogOpen(false);
            setIsQrcodeGateOpen(false);
            setIsPaymentStationOpen(false);
            updatePublicMenuUrl(true);
            setIsPublicMenuOpen(true);
          }}
          onOpenCatalog={() => {
            updatePublicMenuUrl(false);
            updateQrcodeGateUrl(false);
            updatePaymentStationUrl(false);
            setIsPublicMenuOpen(false);
            setIsQrcodeGateOpen(false);
            setIsPaymentStationOpen(false);
            updatePublicCatalogUrl(true);
            setIsPublicCatalogOpen(true);
          }}
          onOpenQrcodeGate={() => {
            updatePublicCatalogUrl(false);
            updatePublicMenuUrl(false);
            updatePaymentStationUrl(false);
            setIsPublicCatalogOpen(false);
            setIsPublicMenuOpen(false);
            setIsPaymentStationOpen(false);
            updateQrcodeGateUrl(true);
            setIsQrcodeGateOpen(true);
          }}
          onOpenPaymentStation={() => {
            updatePublicCatalogUrl(false);
            updatePublicMenuUrl(false);
            updateQrcodeGateUrl(false);
            setIsPublicCatalogOpen(false);
            setIsPublicMenuOpen(false);
            setIsQrcodeGateOpen(false);
            updatePaymentStationUrl(true);
            setIsPaymentStationOpen(true);
          }}
          onRegisterCustomer={handleRegisterCustomer}
          onCustomerLogin={handleCustomerLogin}
          installerLinks={installerLinks}
        />
        <PWAPrompt installerLinks={installerLinks} />
      </>
    );
  }

  const renderContent = () => {
    const id = activeItem.toLowerCase();

    if (currentUser.role === 'qrcode') {
      return (
        <AttendanceQRKiosk
          isStandaloneAccount={true}
          onLogout={handleLogout}
          allStaff={allStaff}
        />
      );
    }

    if (currentUser.role === 'payment_kiosk') {
      return (
        <PaymentStationTab
          isStandaloneStation={true}
          onExitToLogin={handleLogout}
          bankConfig={fnbBankConfig}
          fnbOrders={fnbOrders}
          fnbTables={fnbTables}
          tableStaffAssignments={tableStaffAssignments}
          allStaff={allStaff}
          cashierName={currentUser.fullName || currentUser.username}
          onConfirmStationPayment={handleConfirmStationCheckout}
        />
      );
    }

    if (currentUser.role === 'security') {
      return (
        <SecurityGateControl
          allStaff={allStaff}
          logs={securityLogs}
          onRecordScan={handleRecordSecurityScan}
          onUpdateDirection={handleUpdateSecurityDirection}
          recordedByLabel={currentUser.fullName || currentUser.username}
        />
      );
    }

    if (currentUser.role === 'delivery') {
      return (
        <DeliveryManagementTab
          orders={fnbOrders}
          storeLocation={fnbStoreLocation}
          isAdmin={false}
          canManageDelivery={true}
          globalDriver={liveGlobalDriver}
          onUpdateStoreLocation={setFnbStoreLocation}
          onUpdateOrderDeliveryStatus={handleUpdateOrderDeliveryStatus}
          onUpdateOrderRouteCache={handleUpdateOrderRouteCache}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onPublishDriverGps={handlePublishDriverGps}
          onUpdateOrderPhones={handleUpdateOrderPhones}
          bankConfig={fnbBankConfig}
          onUpdateBankConfig={setFnbBankConfig}
          onSettleOrder={handleSettleFnbOrder}
          defaultDriverName={currentUser.fullName || currentUser.username}
          defaultDriverPhone={currentUser.phone || ''}
        />
      );
    }

    if (currentUser.role === 'staff' && id !== 'home_announcements' && id !== 'customer_menu' && id !== 'catalog_brochure') {
      return (
        <EmployeeProfile
          currentUser={currentUser}
          staffInfo={allStaff.find((s) => s.employeeId === currentUser.employeeId)}
          allStaff={allStaff}
          contracts={contracts}
          salarySlips={salarySlipRecords}
          payrollRecords={payrollRecords}
          overtimeRecords={overtimeRecords}
          announcements={announcements}
          timekeepingRecords={timekeepingRecords}
          attendanceRequests={attendanceRequests}
          onRequestCorrection={(req) => setAttendanceRequests([req, ...attendanceRequests])}
          attendanceConfirmations={attendanceConfirmations}
          onUpdateAttendanceConfirmation={setAttendanceConfirmations}
          salaryConfigs={salaryConfigs}
          leaveRecords={leaveRecords}
          onAddLeaveRecord={handleAddLeaveRecord}
          onDeleteLeaveRecord={handleDeleteLeaveRecord}
          onUpdateStaffInfo={handleUpdateStaffInfo}
          onUpdateAvatar={handleUpdateAvatar}
          viewerHasSalaryAccess={true}
          canManualAttendance={false}
          onLogout={handleLogout}
        />
      );
    }

    switch (id) {
      // --- TAB TRANG CHỦ ---
      case 'dashboard_home':
        return (
          <Dashboard
            storeStaff={staffRecords}
            hrStaff={hrStaff}
            allStaffData={allStaff}
            attendanceHistory={attendanceHistory}
            overtimeRecords={overtimeRecords}
            leaveRecords={leaveRecords}
            attendanceRequests={attendanceRequests}
            announcements={announcements}
            menuItems={menuItems}
            menuCategories={menuCategories}
            fnbTables={fnbTables}
            tableStaffAssignments={tableStaffAssignments}
            staffCalls={fnbStaffCalls}
            fnbOrders={fnbOrders}
            fnbIngredients={fnbIngredients}
            bankConfig={fnbBankConfig}
            onUpdateBankConfig={setFnbBankConfig}
            shareDiscountConfig={shareDiscountConfig}
            onUpdateShareDiscountConfig={handleUpdateShareDiscountConfig}
            onApplyTableShareDiscount={handleApplyTableShareDiscount}
            onAddTable={handleAddFnbTable}
            onDeleteTable={handleDeleteFnbTable}
            onUpdateTableStaffAssignments={handleUpdateTableStaffAssignments}
            onResolveStaffCall={handleResolveStaffCall}
            onAddMenuItem={handleAddMenuItem}
            onAddMenuCategory={handleAddMenuCategory}
            onDeleteMenuCategory={handleDeleteMenuCategory}
            onAddItemToTableOrder={handleAddItemToTableOrder}
            onNavigate={handleNavigate}
            onAddPlan={(p) => setProductionPlans([p, ...productionPlans])}
            onViewProfile={setViewingProfileStaff}
            onPayEmployeeTable={handlePayEmployeeTable}
            onReopenEmployeeTable={handleReopenEmployeeTable}
            onOpenMenuForTable={(tableId) => {
              setSelectedMenuTableId(tableId);
              handleNavigate('customer_menu');
            }}
            storeLocation={fnbStoreLocation}
            globalDriver={liveGlobalDriver}
            onUpdateOrderPhones={handleUpdateOrderPhones}
            onUpdateOrderCoords={handleUpdateOrderCoords}
            currentUser={currentUser}
          />
        );
      case 'catalog_brochure':
        return <AppCatalogBrochure />;
      case 'personal_profile':
        return (
          <EmployeeProfile
            currentUser={currentUser}
            staffInfo={allStaff.find((s) => s.employeeId === currentUser.employeeId)}
            allStaff={allStaff}
            contracts={contracts}
            salarySlips={salarySlipRecords}
            payrollRecords={payrollRecords}
            overtimeRecords={overtimeRecords}
            announcements={announcements}
            timekeepingRecords={timekeepingRecords}
            attendanceRequests={attendanceRequests}
            onRequestCorrection={(req) => setAttendanceRequests([req, ...attendanceRequests])}
            attendanceConfirmations={attendanceConfirmations}
            onUpdateAttendanceConfirmation={setAttendanceConfirmations}
            salaryConfigs={salaryConfigs}
            leaveRecords={leaveRecords}
            onAddLeaveRecord={handleAddLeaveRecord}
            onDeleteLeaveRecord={handleDeleteLeaveRecord}
            onUpdateStaffInfo={handleUpdateStaffInfo}
            onUpdateAvatar={handleUpdateAvatar}
            viewerHasSalaryAccess={true}
            canManualAttendance={
              currentUser.role === 'admin' ||
              currentUser.role === 'hr' ||
              currentUser.role === 'store_manager'
            }
          />
        );
      case 'planning_hub':
        return (
          <ProductionPlanningHub
            onAddPlan={(p) => setProductionPlans([p, ...productionPlans])}
            currentUser={currentUser}
          />
        );
      case 'qr_attendance_kiosk':
        return (
          <AttendanceQRKiosk
            isStandaloneAccount={false}
            onLogout={handleLogout}
            allStaff={allStaff}
            onUpdateStaff={handleUpdateStaffInfo}
          />
        );
      case 'payment_kiosk':
        return (
          <PaymentStationTab
            isStandaloneStation={false}
            onBackToDashboard={() => handleNavigate('dashboard_home')}
            bankConfig={fnbBankConfig}
            fnbOrders={fnbOrders}
            fnbTables={fnbTables}
            tableStaffAssignments={tableStaffAssignments}
            allStaff={allStaff}
            cashierName={currentUser.fullName || currentUser.username}
            onConfirmStationPayment={handleConfirmStationCheckout}
          />
        );
      case 'admin_qr_login_scanner':
        if (currentUser.role !== 'admin') {
          return (
            <div className="p-12 text-center text-rose-400 font-bold text-xs uppercase tracking-wider">
              Chỉ Quản trị viên (Admin) mới có quyền sử dụng tính năng Quét Đăng Nhập.
            </div>
          );
        }
        return <AdminQRLoginScanner currentUser={currentUser} />;
      case 'home_announcements':
        return (
          <HRAnnouncements
            announcements={announcements}
            setAnnouncements={setAnnouncements}
            allStaff={allStaff}
            language={language}
            userRole={currentUser.role}
          />
        );
      case 'production_plans':
        return <ProductionPlanTab plans={productionPlans} departmentId="ALL" />;

      // --- TAB MENU CHỌN MÓN (NHÀ HÀNG, TRÀ & CAFE) ---
      case 'customer_menu':
        return (
          <CustomerMenuTab
            menuItems={menuItems}
            menuCategories={menuCategories}
            tables={combinedMenuTables}
            orders={fnbOrders}
            staffCalls={fnbStaffCalls}
            selectedTableId={selectedMenuTableId}
            onSelectTableId={(tableId) => {
              setSelectedMenuTableId(tableId);
              try {
                localStorage.setItem('customer_saved_table_id', tableId);
              } catch {
                // ignore
              }
            }}
            onSubmitOrder={handleSubmitFnbOrder}
            onCallStaff={handleCallStaffForTable}
            shareDiscountConfig={shareDiscountConfig}
            isAdmin={currentUser.role === 'admin'}
            currentUser={currentUser}
            onRegisterCustomer={handleRegisterCustomer}
            onCustomerLogin={handleCustomerLogin}
            onUpdateCustomerProfile={handleUpdateCustomerProfile}
            onCustomerLogout={handleLogout}
            onAddMenuItem={handleAddMenuItem}
            onAddMenuCategory={handleAddMenuCategory}
            onDeleteMenuCategory={handleDeleteMenuCategory}
            storeLocation={fnbStoreLocation}
            globalDriver={liveGlobalDriver}
            onUpdateOrderPhones={handleUpdateOrderPhones}
            onUpdateOrderCoords={handleUpdateOrderCoords}
          />
        );
      case 'fnb_tables_orders':
        return (
          <RestaurantPosKitchenTab
            tables={fnbTables}
            orders={fnbOrders}
            staffCalls={fnbStaffCalls}
            staffList={allStaff}
            isAdmin={currentUser.role === 'admin'}
            cashierName={currentUser.fullName || currentUser.username}
            bankConfig={fnbBankConfig}
            onUpdateBankConfig={setFnbBankConfig}
            shareDiscountConfig={shareDiscountConfig}
            onUpdateShareDiscountConfig={handleUpdateShareDiscountConfig}
            onApplyOrderShareDiscount={handleApplyOrderShareDiscount}
            onAddTable={handleAddFnbTable}
            onDeleteTable={handleDeleteFnbTable}
            onUpdateTableStaffAssignments={handleUpdateTableStaffAssignments}
            onResolveStaffCall={handleResolveStaffCall}
            onUpdateTableStatus={handleUpdateTableStatus}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onSettleOrder={handleSettleFnbOrder}
            onOpenMenuForTable={(tableId) => {
              setSelectedMenuTableId(tableId);
              handleNavigate('customer_menu');
            }}
          />
        );
      case 'fnb_menu_inventory':
        return (
          <MenuInventoryManagerTab
            menuItems={menuItems}
            onUpdateMenuItems={setMenuItems}
            menuCategories={menuCategories}
            onAddMenuCategory={handleAddMenuCategory}
            onDeleteMenuCategory={handleDeleteMenuCategory}
            isAdmin={currentUser.role === 'admin'}
            ingredients={fnbIngredients}
            onUpdateIngredients={setFnbIngredients}
          />
        );
      case 'fnb_delivery_orders':
        return (
          <DeliveryManagementTab
            orders={fnbOrders}
            storeLocation={fnbStoreLocation}
            isAdmin={currentUser.role === 'admin'}
            canManageDelivery={
              currentUser.role === 'admin' ||
              currentUser.role === 'store_manager' ||
              currentUser.role === 'hr'
            }
            globalDriver={liveGlobalDriver}
            onUpdateStoreLocation={setFnbStoreLocation}
            onUpdateOrderDeliveryStatus={handleUpdateOrderDeliveryStatus}
            onUpdateOrderRouteCache={handleUpdateOrderRouteCache}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onPublishDriverGps={handlePublishDriverGps}
            onUpdateOrderPhones={handleUpdateOrderPhones}
            bankConfig={fnbBankConfig}
            onUpdateBankConfig={setFnbBankConfig}
            onSettleOrder={handleSettleFnbOrder}
            defaultDriverName={currentUser.fullName || currentUser.username}
            defaultDriverPhone={currentUser.phone || ''}
          />
        );

      // --- QUỲNH TEA STAFF & TIMEKEEPING ROUTES ---
      case 'quynhtea_staff':
        return (
          <QuynhTeaStaff
            data={staffRecords}
            onUpdate={setStaffRecords}
            attendanceHistory={attendanceHistory}
            onUpdateAttendanceHistory={setAttendanceHistory}
            overtimeRecords={overtimeRecords}
            onUpdateOvertime={setOvertimeRecords}
            onViewProfile={setViewingProfileStaff}
          />
        );
      case 'quynhtea_matrix_timekeeping':
        return (
          <DepartmentTimekeepingMatrix
            department={STORE_MATRIX_BUCKET}
            departmentTitle="Bếp, Quầy Bar & Phục Vụ"
            staffList={staffRecords}
            allStaff={allStaff}
            attendanceHistory={attendanceHistory}
            overtimeRecords={overtimeRecords}
            leaveRecords={leaveRecords}
            onViewProfile={setViewingProfileStaff}
            onUpdateStaffLock={handleUpdateStaffLockStatus}
          />
        );

      // --- TAB HC & NS ---
      case 'staff_list':
        return (
          <HRStaffManagement
            storeStaff={staffRecords}
            setStoreStaff={setStaffRecords}
            hrStaff={hrStaff}
            setHrStaff={setHrStaff}
            attendanceHistory={attendanceHistory}
            onUpdateAttendanceHistory={setAttendanceHistory}
            overtimeRecords={overtimeRecords}
            onUpdateOvertime={setOvertimeRecords}
            contracts={contracts}
            salarySlips={salarySlipRecords}
            payrollRecords={payrollRecords}
            announcements={announcements}
            timekeepingRecords={timekeepingRecords}
            attendanceRequests={attendanceRequests}
            onRequestCorrection={(req) => setAttendanceRequests([req, ...attendanceRequests])}
            attendanceConfirmations={attendanceConfirmations}
            onUpdateAttendanceConfirmation={setAttendanceConfirmations}
            onViewProfile={setViewingProfileStaff}
            onDeleteStaff={handleDeleteStaffCompletely}
            onUpdateStaff={handleUpdateStaffInfo}
          />
        );
      case 'hr_add_staff':
        return (
          <HRAddStaff
            storeStaff={staffRecords}
            setStoreStaff={setStaffRecords}
            hrStaff={hrStaff}
            setHrStaff={setHrStaff}
          />
        );
      case 'hr_contracts':
        return <HRContracts contracts={contracts} setContracts={setContracts} allStaff={allStaff} />;
      case 'hr_diary':
        return (
          <HRAttendanceDiary
            allStaff={allStaff}
            attendanceHistory={attendanceHistory}
            onUpdateHistory={setAttendanceHistory}
          />
        );
      case 'timekeeping':
        return (
          <HRTimekeeping
            data={timekeepingRecords}
            allStaff={allStaff}
            onUpdate={setTimekeepingRecords}
            attendanceRequests={attendanceRequests}
            onUpdateRequest={setAttendanceRequests}
            attendanceHistory={attendanceHistory}
            onViewProfile={setViewingProfileStaff}
          />
        );
      case 'hr_matrix_timekeeping':
        return (
          <DepartmentTimekeepingMatrix
            department="ALL"
            departmentTitle="Toàn Nhà Hàng - Cafe (HC & NS)"
            staffList={allStaff}
            allStaff={allStaff}
            attendanceHistory={attendanceHistory}
            overtimeRecords={overtimeRecords}
            leaveRecords={leaveRecords}
            onViewProfile={setViewingProfileStaff}
            onUpdateStaffLock={handleUpdateStaffLockStatus}
          />
        );
      case 'hr_attendance_confirm':
        return (
          <HRAttendanceConfirmation
            allStaff={allStaff}
            attendanceConfirmations={attendanceConfirmations}
            onUpdateAttendanceConfirmation={setAttendanceConfirmations}
            salarySlips={salarySlipRecords}
            onUpdateSalarySlips={setSalarySlipRecords}
            salaryConfigs={salaryConfigs}
            onViewProfile={setViewingProfileStaff}
            userRole={currentUser?.role}
          />
        );
      case 'hr_overtime':
        return (
          <HROvertime
            allStaff={allStaff}
            overtimeRecords={overtimeRecords}
            onUpdateOvertime={setOvertimeRecords}
          />
        );
      case 'hr_leave_register':
        return (
          <LeaveRegistrationWorkbench
            allStaff={allStaff}
            leaveRecords={leaveRecords}
            onAddLeaveRecord={handleAddLeaveRecord}
            onDeleteLeaveRecord={handleDeleteLeaveRecord}
            createdByLabel="HC & NS"
          />
        );
      case 'hr_leaves':
        return (
          <HRLeaves
            allStaff={allStaff}
            leaveRecords={leaveRecords}
            onUpdateStaffInfo={handleUpdateStaffInfo}
            onNavigateToRegister={() => setActiveItem('hr_leave_register')}
          />
        );
      case 'hr_payroll':
        return (
          <HRPayroll
            payrollRecords={payrollRecords}
            setPayrollRecords={setPayrollRecords}
            allStaff={allStaff}
            onViewProfile={setViewingProfileStaff}
          />
        );
      case 'hr_salary_table':
        return (
          <HRSalaryTable
            salarySlips={salarySlipRecords}
            allStaff={allStaff}
            salaryConfigs={salaryConfigs}
            currentUser={currentUser}
            salarySecurity={salarySecurity}
            onViewProfile={setViewingProfileStaff}
          />
        );
      case 'hr_salary_slip':
        return (
          <HRSalarySlip
            salarySlips={salarySlipRecords}
            setSalarySlips={setSalarySlipRecords}
            allStaff={allStaff}
            salaryConfigs={salaryConfigs}
            setSalaryConfigs={setSalaryConfigs}
            attendanceConfirmations={attendanceConfirmations}
            currentUser={currentUser}
            salarySecurity={salarySecurity}
          />
        );
      case 'hr_assets':
        return <HRAssets data={hrAssets} onUpdate={setHrAssets} />;
      case 'hr_documents':
        return <HRDocuments data={documentRecords} onUpdate={setDocumentRecords} />;
      case 'hr_training':
        return <HRTraining data={trainingRecords} onUpdate={setTrainingRecords} />;
      case 'hr_backup':
        return (
          <BackupRestore
            moduleName="HC & NS"
            language={language}
            staffRecords={staffRecords}
            hrStaff={hrStaff}
            onRestoreStaff={(storeStaffList, hr) => {
              setStaffRecords(storeStaffList);
              setHrStaff(hr);
            }}
            attendanceHistory={attendanceHistory}
            onRestoreAttendance={setAttendanceHistory}
            leaveRecords={leaveRecords}
            onRestoreLeaves={setLeaveRecords}
            customData={{
              HR_TIMEKEEPING: { data: timekeepingRecords, setter: setTimekeepingRecords },
              HR_ATT_CONFIRM: { data: attendanceConfirmations, setter: setAttendanceConfirmations },
              HR_OVERTIME: { data: overtimeRecords, setter: setOvertimeRecords },
              HR_CONTRACTS: { data: contracts, setter: setContracts },
              HR_PAYROLLS: { data: payrollRecords, setter: setPayrollRecords },
              HR_SLIPS: { data: salarySlipRecords, setter: setSalarySlipRecords },
              HR_SALARY_CONFIGS: { data: salaryConfigs, setter: setSalaryConfigs },
              HR_ANN_GRP: { data: announcements, setter: setAnnouncements },
              HR_ASSETS: { data: hrAssets, setter: setHrAssets },
              HR_TRAINING: { data: trainingRecords, setter: setTrainingRecords },
              HR_DOCS: { data: documentRecords, setter: setDocumentRecords },
              HR_ATT_REQ: { data: attendanceRequests, setter: setAttendanceRequests },
              QUYNH_TEA_STAFF: { data: staffRecords, setter: setStaffRecords },
              HR_STAFF: { data: hrStaff, setter: setHrStaff },
            }}
          />
        );

      // --- TAB AN NINH ---
      case 'security_gate_log':
        return (
          <SecurityGateControl
            allStaff={allStaff}
            logs={securityLogs}
            onRecordScan={handleRecordSecurityScan}
            onUpdateDirection={handleUpdateSecurityDirection}
            recordedByLabel={currentUser.fullName || currentUser.username}
          />
        );

      // --- TAB KHÁCH HÀNG (ADMIN) ---
      case 'admin_customers':
        if (currentUser.role !== 'admin') {
          return (
            <div className="p-12 text-center text-rose-400 font-bold text-xs uppercase tracking-wider">
              Chỉ Quản trị viên (Admin) mới có quyền truy cập Quản lý khách hàng.
            </div>
          );
        }
        return (
          <AdminCustomerManagementTab
            users={userAccounts}
            orders={fnbOrders}
            storeLocation={fnbStoreLocation}
            currentUser={currentUser}
            onUpdateUsers={(nextUsers) => {
              setUserAccounts(nextUsers);
              window.setTimeout(() => void performSync(true), 250);
            }}
            onRenameCustomerUsername={handleRenameCustomerUsername}
            onHashCustomerPassword={hashCustomerPassword}
          />
        );

      // --- TAB ADMIN ---
      case 'users':
      case 'admin_salary_security':
      case 'admin_app_downloads':
        return (
          <AdminUserManagement
            users={userAccounts}
            onUpdateUsers={setUserAccounts}
            currentUser={currentUser}
            salarySecurity={salarySecurity}
            onUpdateSalarySecurity={setSalarySecurity}
            installerLinks={installerLinks}
            onUpdateInstallerLinks={setInstallerLinks}
            initialTab={
              id === 'admin_salary_security'
                ? 'security'
                : id === 'admin_app_downloads'
                ? 'downloads'
                : 'users'
            }
          />
        );

      default:
        return (
          <div className="p-20 text-center text-slate-500 font-bold uppercase tracking-widest text-xs">
            Mô đun {id} đang được thiết lập
          </div>
        );
    }
  };

  if (currentUser.role === 'staff') {
    const loggedStaffRecord = allStaff.find(
      (s) =>
        s.employeeId.trim().toLowerCase() ===
        (currentUser.employeeId || currentUser.username).trim().toLowerCase()
    );
    if (loggedStaffRecord && staffNeedsFirstPinChange(loggedStaffRecord)) {
      return (
        <StaffPinGateScreen
          staff={loggedStaffRecord}
          mode="force_change"
          contextLabel="Đăng Nhập Bằng Mã Nhân Viên"
          onSuccessChangePin={(newPin) => {
            handleUpdateStaffInfo({
              ...loggedStaffRecord,
              securityPin: newPin,
              mustChangePin: false,
              pinUpdatedAt: new Date().toLocaleString('vi-VN'),
              pinUpdatedBy: loggedStaffRecord.employeeId,
            });
          }}
          onBackToLogin={handleLogout}
        />
      );
    }
  }

  const isQrcodeKioskAccount =
    currentUser.role === 'qrcode' || currentUser.role === 'payment_kiosk';

  return (
    <div className="flex flex-col h-dvh bg-slate-100 dark:bg-[#090f1a] overflow-hidden text-slate-900 dark:text-slate-100 relative safe-area-inset-shell">
      {!isQrcodeKioskAccount && (
        <TopBar
          currentUser={currentUser}
          activeTabLabel={currentTab ? translations[language][currentTab.label] || currentTab.label : ''}
          activeItemLabel={currentItem ? translations[language][currentItem.label] || currentItem.label : ''}
          toggleSidebar={() => {
            if (typeof window !== 'undefined' && window.innerWidth < 768) {
              setIsSidebarOpen((prev) => !prev);
            } else {
              setIsSidebarCollapsed((prev) => !prev);
            }
          }}
          isSidebarOpen={
            typeof window !== 'undefined' && window.innerWidth < 768
              ? isSidebarOpen
              : !isSidebarCollapsed
          }
          isSyncing={isSyncing}
          onSync={() => performSync(true, { manual: true })}
          lastSyncTime={lastSyncTime}
          syncStatus={syncStatus}
          syncDetail={syncDetail}
          onOpenQR={() => setShowAppQR(true)}
          onLogout={handleLogout}
          hideOnMobile={
            (currentUser.role === 'staff' && activeItem.toLowerCase() !== 'home_announcements') ||
            currentUser.role === 'customer' ||
            currentUser.role === 'guest'
          }
        />
      )}
      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden w-full min-w-0">
        {!isQrcodeKioskAccount && (
          <Sidebar
            tabs={visibleTabs}
            activeTabId={activeTab}
            activeItemId={activeItem}
            onTabChange={(id) => {
              setActiveTab(id);
            }}
            onItemClick={(id) => {
              setActiveItem(id);
            }}
            language={language}
            userRole={currentUser?.role}
            isOpen={isSidebarOpen}
            setIsOpen={setIsSidebarOpen}
            isCollapsed={isSidebarCollapsed}
            setIsCollapsed={setIsSidebarCollapsed}
            onOpenDownload={() => setShowAppDownloadModal(true)}
            onLogout={handleLogout}
          />
        )}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          <main className="flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden relative bg-transparent custom-scrollbar">{renderContent()}</main>
          <AdminContactFooter
            variant="bar"
            className={
              currentUser.role === 'customer' ||
              currentUser.role === 'guest' ||
              activeItem === 'customer_menu'
                ? 'hidden sm:block'
                : ''
            }
          />
        </div>
      </div>

      {/* Modal Hồ Sơ Nhân Viên khi nhấn vào nhân viên bất kỳ */}
      {viewingProfileStaff && (() => {
        const resolvedStaff =
          allStaff.find((s) => s.employeeId === viewingProfileStaff.employeeId) || viewingProfileStaff;
        return (
          <EmployeeProfile
            isModal
            onClose={() => setViewingProfileStaff(null)}
            currentUser={{
              username: resolvedStaff.employeeId,
              fullName: resolvedStaff.fullName,
              role: 'staff',
              employeeId: resolvedStaff.employeeId,
              department: resolvedStaff.department || DEFAULT_STORE_DEPARTMENT,
            }}
            staffInfo={resolvedStaff}
            allStaff={allStaff}
            contracts={contracts}
            salarySlips={salarySlipRecords}
            payrollRecords={payrollRecords}
            overtimeRecords={overtimeRecords}
            announcements={announcements}
            timekeepingRecords={timekeepingRecords}
            attendanceRequests={attendanceRequests}
            onRequestCorrection={(req) => setAttendanceRequests([req, ...attendanceRequests])}
            attendanceConfirmations={attendanceConfirmations}
            onUpdateAttendanceConfirmation={setAttendanceConfirmations}
            salaryConfigs={salaryConfigs}
            leaveRecords={leaveRecords}
            onAddLeaveRecord={handleAddLeaveRecord}
            onDeleteLeaveRecord={handleDeleteLeaveRecord}
            onUpdateStaffInfo={handleUpdateStaffInfo}
            onUpdateAvatar={(newUrl) => handleUpdateStaffInfo({ ...resolvedStaff, avatarUrl: newUrl })}
            viewerHasSalaryAccess={
              canUserAccessSalarySlip(currentUser, salarySecurity) ||
              Boolean(
                currentUser.employeeId &&
                  currentUser.employeeId.trim().toLowerCase() ===
                    resolvedStaff.employeeId.trim().toLowerCase()
              )
            }
            canManageQr={currentUser.role !== 'staff'}
            canManualAttendance={
              currentUser.role === 'admin' ||
              currentUser.role === 'hr' ||
              currentUser.role === 'store_manager'
            }
          />
        );
      })()}

      <PWAPrompt installerLinks={installerLinks} />
      <AppQRModal isOpen={showAppQR} onClose={() => setShowAppQR(false)} />
      <AppDownloadModal
        isOpen={showAppDownloadModal}
        onClose={() => setShowAppDownloadModal(false)}
        links={installerLinks}
      />

      {publicInvoiceId && (() => {
        const targetOrder = fnbOrders.find(
          (o) =>
            o.orderNumber.trim().toLowerCase() === publicInvoiceId.trim().toLowerCase() ||
            o.id.trim().toLowerCase() === publicInvoiceId.trim().toLowerCase()
        );
        if (!targetOrder) return null;
        return (
          <FnbReceiptModal
            isOpen={true}
            invoiceNumber={targetOrder.orderNumber}
            tableName={targetOrder.tableName}
            customerName={targetOrder.customerName}
            customerPhone={targetOrder.customerPhone}
            cashierName={targetOrder.cashierName}
            items={targetOrder.items}
            subtotal={targetOrder.subtotal}
            discount={targetOrder.discount}
            initialCashTendered={targetOrder.cashTendered}
            isPaid={targetOrder.status === 'PAID'}
            paidAt={targetOrder.paidAt || targetOrder.createdAt}
            paidMethod={targetOrder.paymentMethod}
            transferRef={targetOrder.transferRef}
            bankConfig={{
              ...fnbBankConfig,
              bankShortName: targetOrder.bankShortName || fnbBankConfig.bankShortName,
              accountNumber: targetOrder.accountNumber || fnbBankConfig.accountNumber,
            }}
            shareDiscountConfig={shareDiscountConfig}
            onApplyShareDiscount={
              targetOrder.status !== 'PAID'
                ? (_, nextTotalDiscount, platform) =>
                    handleApplyOrderShareDiscount(targetOrder.id, nextTotalDiscount, platform)
                : undefined
            }
            onClose={() => {
              updatePublicInvoiceUrl(false);
              setPublicInvoiceId(null);
            }}
          />
        );
      })()}

      {showSyncRepairModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 text-slate-800 dark:text-slate-200 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Kiểm tra kết nối Vercel Database (Turso)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {syncDetail || 'Không thể kết nối tới /api/sync.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSyncRepairModal(false)}
                className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 cursor-pointer"
              >
                Đóng
              </button>
            </div>

            <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Địa chỉ Web Vercel của nhà hàng - cafe (tùy chọn — dùng khi mở qua app cài đặt hoặc link xem trước tĩnh)
              </label>
              <input
                type="url"
                value={serverUrlInput}
                onChange={(e) => setServerUrlInput(e.target.value)}
                placeholder="https://ten-du-an.vercel.app (để trống nếu đang mở trực tiếp trên web chính)"
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            {serverTestFeedback && (
              <p className="text-xs rounded-lg bg-sky-50 dark:bg-slate-950 border border-sky-200 dark:border-slate-800 px-3 py-2 text-sky-700 dark:text-cyan-300 leading-relaxed">
                {serverTestFeedback}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isTestingServerUrl}
                onClick={async () => {
                  setIsTestingServerUrl(true);
                  setServerTestFeedback(null);
                  try {
                    setConfiguredApiBaseUrl(serverUrlInput);
                    const healthUrl = resolveApiUrl('/api/health');
                    const res = await fetch(healthUrl, { cache: 'no-store' });
                    const rawText = await res.text();
                    const trimmedText = rawText.trim();
                    if (trimmedText.startsWith('<')) {
                      setServerTestFeedback(
                        'Đường dẫn hiện tại chỉ phục vụ giao diện tĩnh (không có máy chủ API /api/health). Hãy mở bằng link Vercel chính thức hoặc nhập https://ten-du-an.vercel.app vào ô phía trên.'
                      );
                      return;
                    }
                    let data: {
                      ok?: boolean;
                      provider?: string;
                      databaseHost?: string;
                      slicesCount?: number;
                      error?: string;
                    } = {};
                    try {
                      data = trimmedText ? JSON.parse(trimmedText) : {};
                    } catch {
                      data = {};
                    }
                    if (res.ok && data.ok) {
                      setServerTestFeedback(
                        `Kết nối thành công (${data.provider === 'turso' ? 'Vercel Turso' : 'Local SQLite'} · ${data.slicesCount ?? 0} bảng dữ liệu). Đang đồng bộ lại...`
                      );
                      await performSync(false);
                      setShowSyncRepairModal(false);
                    } else {
                      setServerTestFeedback(data.error || `Máy chủ trả về mã ${res.status}`);
                    }
                  } catch (err) {
                    setServerTestFeedback(
                      err instanceof Error ? err.message : 'Không thể kết nối tới máy chủ.'
                    );
                  } finally {
                    setIsTestingServerUrl(false);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {isTestingServerUrl ? 'Đang kiểm tra...' : 'Kiểm tra & Đồng bộ lại'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
