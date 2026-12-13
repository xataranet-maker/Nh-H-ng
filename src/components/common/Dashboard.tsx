import React, { useState, useMemo, useEffect } from 'react';
import {
  StaffRecord,
  AttendanceRecord,
  OvertimeRecord,
  HRAnnouncement,
  UserAccount,
  LeaveRegistrationRecord,
  AttendanceCorrectionRequest,
  MachineSwipeRecord,
  MenuItemRecord,
  MenuCategoryRecord,
  FnbTableRecord,
  FnbOrderRecord,
  FnbOrderItem,
  FnbIngredientRecord,
  FnbStaffCallRecord,
  FnbStoreLocationConfig,
  ShareDiscountConfig,
  TableStaffAssignmentMap,
} from '../../types';
import { DEFAULT_MENU_CATEGORIES, INITIAL_MENU_ITEMS, isMenuItemSoldOut } from '../../data/fnbData';
import { FnbPaymentModal } from '../fnb/FnbPaymentModal';
import { FnbReceiptModal } from '../fnb/FnbReceiptModal';
import { BestsellerChartSection } from '../fnb/BestsellerChartSection';
import { StaffCallAlertBanner } from '../fnb/StaffCallAlertBanner';
import { LiveOrderTrackingSection } from '../fnb/LiveOrderTrackingSection';
import { LiveDriverBeacon } from '../../lib/liveDeliveryTracking';
import { loadStoreLocationConfig } from '../../lib/storeLocation';
import {
  AdminAddItemToTableModal,
  AdminAddMenuItemModal,
  AdminAddTableModal,
  AdminAssignTableStaffModal,
  AdminBankSettingsModal,
  AdminManageCategoriesModal,
  AdminShareDiscountModal,
} from '../fnb/AdminFnbModals';
import { FnbBankConfig, loadFnbBankConfig } from '../../lib/vietQr';
import { useSyncedShareDiscountConfig } from '../../lib/shareDiscount';
import {
  getEmployeeProfileMatrixData,
  MATRIX_UPDATED_EVENT,
  parseBackupDateToIso,
} from '../../lib/matrixTimekeeping';
import { DEFAULT_STORE_DEPARTMENT } from '../../lib/departments';
import {
  buildComparisonRowForEmployeeDay,
  getMachineSwipeStorageKey,
} from '../hr/HRTimekeeping';
import {
  Coffee,
  ChefHat,
  UtensilsCrossed,
  Users,
  ArrowUpRight,
  CalendarDays,
  Plus,
  ClipboardCheck,
  Sun,
  Moon,
  CheckCircle2,
  UserX,
  Receipt,
  Banknote,
  QrCode,
  Search,
  Landmark,
  Trash2,
  FolderPlus,
  CreditCard,
  UserCog,
  X,
  BellRing,
  Share2,
} from 'lucide-react';
import {
  markPaymentStationPaid,
  PaymentStationCheckoutDoc,
  publishPaymentStationCheckout,
} from '../../lib/paymentStation';

interface DashboardProps {
  storeStaff: StaffRecord[];
  hrStaff: StaffRecord[];
  allStaffData: StaffRecord[];
  attendanceHistory: AttendanceRecord[];
  overtimeRecords: OvertimeRecord[];
  leaveRecords?: LeaveRegistrationRecord[];
  attendanceRequests?: AttendanceCorrectionRequest[];
  announcements: HRAnnouncement[];
  menuItems?: MenuItemRecord[];
  menuCategories?: MenuCategoryRecord[];
  fnbTables?: FnbTableRecord[];
  tableStaffAssignments?: TableStaffAssignmentMap;
  staffCalls?: FnbStaffCallRecord[];
  fnbOrders?: FnbOrderRecord[];
  fnbIngredients?: FnbIngredientRecord[];
  bankConfig?: FnbBankConfig;
  onUpdateBankConfig?: (cfg: FnbBankConfig) => void;
  shareDiscountConfig?: ShareDiscountConfig;
  onUpdateShareDiscountConfig?: (cfg: ShareDiscountConfig) => void;
  onApplyTableShareDiscount?: (
    tableId: string,
    nextTotalDiscount: number,
    platform?: string
  ) => void;
  onAddTable?: (table: FnbTableRecord) => void;
  onDeleteTable?: (tableId: string) => void;
  onUpdateTableStaffAssignments?: (updates: TableStaffAssignmentMap) => void;
  onResolveStaffCall?: (callId: string, nextStatus: 'ACKNOWLEDGED' | 'DONE') => void;
  onAddMenuItem?: (item: MenuItemRecord) => void;
  onAddMenuCategory?: (category: MenuCategoryRecord) => void;
  onDeleteMenuCategory?: (categoryId: string) => void;
  onAddItemToTableOrder?: (payload: {
    tableId: string;
    tableName: string;
    staff?: StaffRecord;
    item: FnbOrderItem;
    seedItems?: FnbOrderItem[];
  }) => void;
  onNavigate: (id: string) => void;
  onAddPlan: (p: any) => void;
  onViewProfile?: (staff: StaffRecord) => void;
  onPayEmployeeTable?: (payload: {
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
  }) => void;
  onReopenEmployeeTable?: (payload: {
    tableId: string;
    tableName: string;
    staff?: StaffRecord;
    items: FnbOrderItem[];
  }) => void;
  onOpenMenuForTable?: (tableId: string) => void;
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
  currentUser: UserAccount;
}

export const Dashboard: React.FC<DashboardProps> = ({
  allStaffData,
  leaveRecords = [],
  attendanceRequests = [],
  menuItems = [],
  menuCategories,
  fnbTables = [],
  tableStaffAssignments = {},
  staffCalls = [],
  fnbOrders = [],
  fnbIngredients = [],
  bankConfig,
  onUpdateBankConfig,
  shareDiscountConfig,
  onUpdateShareDiscountConfig,
  onApplyTableShareDiscount,
  onAddTable,
  onDeleteTable,
  onUpdateTableStaffAssignments,
  onResolveStaffCall,
  onAddMenuItem,
  onAddMenuCategory,
  onDeleteMenuCategory,
  onAddItemToTableOrder,
  onNavigate,
  onAddPlan,
  onPayEmployeeTable,
  onOpenMenuForTable,
  storeLocation,
  globalDriver,
  onUpdateOrderPhones,
  onUpdateOrderCoords,
  currentUser,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const resolvedStoreLocation = useMemo(
    () => storeLocation || loadStoreLocationConfig(),
    [storeLocation]
  );
  const activeBankConfig = useMemo(() => bankConfig || loadFnbBankConfig(), [bankConfig]);
  const activeShareConfig = useSyncedShareDiscountConfig(shareDiscountConfig);
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [targetDept, setTargetDept] = useState('Bếp & Quầy Bar');
  const [model, setModel] = useState('');
  const [content, setContent] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [tableStatusFilter, setTableStatusFilter] = useState<'ALL' | 'OCCUPIED' | 'AVAILABLE'>('ALL');
  const [tableSearch, setTableSearch] = useState('');
  const [showAddTableModal, setShowAddTableModal] = useState(false);
  const [showAssignTableStaffModal, setShowAssignTableStaffModal] = useState(false);
  const [editingTableStaffId, setEditingTableStaffId] = useState<string | null>(null);
  const [showAddMenuModal, setShowAddMenuModal] = useState(false);
  const [showManageCategoriesModal, setShowManageCategoriesModal] = useState(false);
  const [showBankSettingsModal, setShowBankSettingsModal] = useState(false);
  const [showShareDiscountModal, setShowShareDiscountModal] = useState(false);
  const [addingItemForTable, setAddingItemForTable] = useState<{
    tableId: string;
    tableName: string;
    staff?: StaffRecord;
    seedItems?: FnbOrderItem[];
  } | null>(null);
  const [payingTableRow, setPayingTableRow] = useState<{
    tableId: string;
    tableName: string;
    staff?: StaffRecord;
    items: FnbOrderItem[];
    rawSubtotal: number;
    discount: number;
    subtotal: number;
    initialMethod: 'CASH' | 'VIETQR';
  } | null>(null);
  const [activeStationCheckout, setActiveStationCheckout] =
    useState<PaymentStationCheckoutDoc | null>(null);
  const [viewingSavedOrder, setViewingSavedOrder] = useState<FnbOrderRecord | null>(null);
  const [savedInvoiceSearch, setSavedInvoiceSearch] = useState('');

  const savedPaidInvoices = useMemo(() => {
    const q = savedInvoiceSearch.trim().toLowerCase();
    return fnbOrders
      .filter((o) => o.status === 'PAID')
      .filter((o) => {
        if (!q) return true;
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.tableName.toLowerCase().includes(q) ||
          (o.customerName || '').toLowerCase().includes(q) ||
          (o.cashierName || '').toLowerCase().includes(q) ||
          (o.transferRef || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [fnbOrders, savedInvoiceSearch]);

  const employeeTableRows = useMemo(() => {
    const catalog = menuItems.length > 0 ? menuItems : INITIAL_MENU_ITEMS;
    const empRows = allStaffData.map((staff, idx) => {
      const tableId = `EMP-${staff.employeeId}`;
      const tableName = `Bàn ${String(idx + 1).padStart(2, '0')}`;
      const hasOverride = Object.prototype.hasOwnProperty.call(tableStaffAssignments, tableId);
      const override = hasOverride ? tableStaffAssignments[tableId] : undefined;
      const resolvedStaff: StaffRecord | undefined = hasOverride
        ? override
          ? allStaffData.find((s) => s.employeeId === override.staffId)
          : undefined
        : staff;

      const activeOrders = fnbOrders.filter(
        (o) => o.tableId === tableId && o.status !== 'PAID' && o.status !== 'CANCELLED'
      );
      const paidOrders = fnbOrders.filter(
        (o) => o.tableId === tableId && o.status === 'PAID'
      );

      if (activeOrders.length > 0) {
        const items = activeOrders.flatMap((o) => o.items);
        const rawSubtotal = activeOrders.reduce(
          (s, o) =>
            s +
            (o.items.length > 0
              ? o.items.reduce((is, it) => is + it.unitPrice * it.quantity, 0)
              : o.subtotal),
          0
        );
        const discount = activeOrders.reduce((s, o) => s + (o.discount || 0), 0);
        const subtotal = Math.max(0, rawSubtotal - discount);
        return {
          tableId,
          tableName,
          zoneLabel: (resolvedStaff || staff).workUnit || (resolvedStaff || staff).position,
          isCustomAdminTable: false,
          staff: resolvedStaff,
          items,
          rawSubtotal,
          discount,
          subtotal,
          isPaid: false,
          isSample: false,
          lastPaymentMethod: undefined as 'CASH' | 'VIETQR' | 'CARD' | undefined,
          lastPaidAt: undefined as string | undefined,
          lastPaidAmount: 0,
        };
      }

      if (paidOrders.length > 0) {
        const latestPaid = paidOrders[0];
        return {
          tableId,
          tableName,
          zoneLabel: (resolvedStaff || staff).workUnit || (resolvedStaff || staff).position,
          isCustomAdminTable: false,
          staff: resolvedStaff,
          items: [] as FnbOrderItem[],
          rawSubtotal: 0,
          discount: 0,
          subtotal: 0,
          isPaid: false,
          isSample: false,
          lastPaymentMethod: latestPaid.paymentMethod,
          lastPaidAt: latestPaid.paidAt,
          lastPaidAmount: latestPaid.total,
        };
      }

      // Deterministic sample items from menu catalog for this employee table
      const picks: FnbOrderItem[] = [];
      const firstMenu = catalog[(idx * 3) % catalog.length];
      const secondMenu = catalog[(idx * 3 + 4) % catalog.length];
      if (firstMenu) {
        picks.push({
          id: `sample-${staff.employeeId}-1`,
          menuItemId: firstMenu.id,
          name: firstMenu.name,
          category: firstMenu.category,
          unitPrice: firstMenu.price,
          quantity: idx % 2 === 0 ? 1 : 2,
          size: firstMenu.supportsDrinkOptions ? 'M' : undefined,
        });
      }
      if (secondMenu && secondMenu.id !== firstMenu?.id) {
        picks.push({
          id: `sample-${staff.employeeId}-2`,
          menuItemId: secondMenu.id,
          name: secondMenu.name,
          category: secondMenu.category,
          unitPrice: secondMenu.price,
          quantity: 1,
          size: secondMenu.supportsDrinkOptions ? 'L' : undefined,
        });
      }
      if (idx % 2 === 1 && catalog.length > 3) {
        const thirdMenu = catalog[(idx * 3 + 7) % catalog.length];
        if (thirdMenu && !picks.some((p) => p.menuItemId === thirdMenu.id)) {
          picks.push({
            id: `sample-${staff.employeeId}-3`,
            menuItemId: thirdMenu.id,
            name: thirdMenu.name,
            category: thirdMenu.category,
            unitPrice: thirdMenu.price,
            quantity: 1,
          });
        }
      }

      const subtotal = picks.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
      return {
        tableId,
        tableName,
        zoneLabel: (resolvedStaff || staff).workUnit || (resolvedStaff || staff).position,
        isCustomAdminTable: false,
        staff: resolvedStaff,
        items: picks,
        rawSubtotal: subtotal,
        discount: 0,
        subtotal,
        isPaid: false,
        isSample: true,
        lastPaymentMethod: undefined as 'CASH' | 'VIETQR' | 'CARD' | undefined,
        lastPaidAt: undefined as string | undefined,
        lastPaidAmount: 0,
      };
    });

    const customRows = fnbTables
      .filter((t) => t.createdByAdmin)
      .map((table) => {
        const assignedStaff = table.assignedStaffId
          ? allStaffData.find((s) => s.employeeId === table.assignedStaffId)
          : undefined;
        const activeOrders = fnbOrders.filter(
          (o) => o.tableId === table.id && o.status !== 'PAID' && o.status !== 'CANCELLED'
        );
        const paidOrders = fnbOrders.filter(
          (o) => o.tableId === table.id && o.status === 'PAID'
        );

        if (activeOrders.length > 0) {
          const items = activeOrders.flatMap((o) => o.items);
          const rawSubtotal = activeOrders.reduce(
            (s, o) =>
              s +
              (o.items.length > 0
                ? o.items.reduce((is, it) => is + it.unitPrice * it.quantity, 0)
                : o.subtotal),
            0
          );
          const discount = activeOrders.reduce((s, o) => s + (o.discount || 0), 0);
          const subtotal = Math.max(0, rawSubtotal - discount);
          return {
            tableId: table.id,
            tableName: table.name,
            zoneLabel: `${table.zone}${table.seats > 0 ? ` · ${table.seats} chỗ` : ''}`,
            isCustomAdminTable: true,
            staff: assignedStaff,
            items,
            rawSubtotal,
            discount,
            subtotal,
            isPaid: false,
            isSample: false,
            lastPaymentMethod: undefined as 'CASH' | 'VIETQR' | 'CARD' | undefined,
            lastPaidAt: undefined as string | undefined,
            lastPaidAmount: 0,
          };
        }

        const latestPaid = paidOrders[0];
        return {
          tableId: table.id,
          tableName: table.name,
          zoneLabel: `${table.zone}${table.seats > 0 ? ` · ${table.seats} chỗ` : ''}`,
          isCustomAdminTable: true,
          staff: assignedStaff,
          items: [] as FnbOrderItem[],
          rawSubtotal: 0,
          discount: 0,
          subtotal: 0,
          isPaid: false,
          isSample: false,
          lastPaymentMethod: latestPaid?.paymentMethod,
          lastPaidAt: latestPaid?.paidAt,
          lastPaidAmount: latestPaid?.total || 0,
        };
      });

    return [...customRows, ...empRows];
  }, [allStaffData, fnbOrders, fnbTables, menuItems, tableStaffAssignments]);

  const dashboardTablesForModal = useMemo(
    () =>
      employeeTableRows.map((r) => ({
        tableId: r.tableId,
        tableName: r.tableName,
        zoneLabel: r.zoneLabel,
        assignedStaffId: r.staff?.employeeId,
        assignedStaffName: r.staff?.fullName,
        isCustomAdminTable: r.isCustomAdminTable,
        isOccupied: r.items.length > 0,
      })),
    [employeeTableRows]
  );

  const filteredEmployeeTables = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return employeeTableRows.filter((row) => {
      if (tableStatusFilter === 'OCCUPIED' && row.items.length === 0) return false;
      if (tableStatusFilter === 'AVAILABLE' && row.items.length > 0) return false;
      if (!q) return true;
      return (
        row.tableName.toLowerCase().includes(q) ||
        (row.staff?.fullName || '').toLowerCase().includes(q) ||
        (row.staff?.employeeId || '').toLowerCase().includes(q) ||
        row.zoneLabel.toLowerCase().includes(q) ||
        row.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [employeeTableRows, tableStatusFilter, tableSearch]);

  const fnbMetrics = useMemo(() => {
    const paidOrders = fnbOrders.filter((o) => o.status === 'PAID');
    const customTableIds = new Set(fnbTables.filter((t) => t.createdByAdmin).map((t) => t.id));
    const activeOtherOrders = fnbOrders.filter(
      (o) =>
        !o.tableId.startsWith('EMP-') &&
        !customTableIds.has(o.tableId) &&
        o.status !== 'PAID' &&
        o.status !== 'CANCELLED'
    );
    const paidRevenue = paidOrders.reduce((s, o) => s + o.total, 0);
    const unpaidDashboardTables = employeeTableRows.filter((r) => r.items.length > 0);
    const pendingEmpRevenue = unpaidDashboardTables.reduce((s, r) => s + r.subtotal, 0);
    const pendingOtherRevenue = activeOtherOrders.reduce((s, o) => s + o.total, 0);
    const availableMenuCount = menuItems.filter((m) => !isMenuItemSoldOut(m)).length;
    const lowStockCount = fnbIngredients.filter((i) => i.quantity <= i.minStock).length;
    return {
      paidRevenue,
      pendingRevenue: pendingEmpRevenue + pendingOtherRevenue,
      activeOrderCount: unpaidDashboardTables.length + activeOtherOrders.length,
      occupiedTables: unpaidDashboardTables.length,
      totalSeatingTables: Math.max(1, employeeTableRows.length || fnbTables.length),
      availableMenuCount,
      totalMenuCount: menuItems.length,
      lowStockCount,
    };
  }, [fnbOrders, employeeTableRows, fnbTables, menuItems, fnbIngredients]);

  useEffect(() => {
    const onUpdate = () => setRefreshTick((t) => t + 1);
    window.addEventListener(MATRIX_UPDATED_EVENT, onUpdate);
    window.addEventListener('storage', onUpdate);
    return () => {
      window.removeEventListener(MATRIX_UPDATED_EVENT, onUpdate);
      window.removeEventListener('storage', onUpdate);
    };
  }, []);

  // Manpower stats
  const totalStaffCount = allStaffData.length;
  const dayShiftCount = allStaffData.filter((s) => (s.shift || 'DAY') === 'DAY').length;
  const nightShiftCount = allStaffData.filter((s) => s.shift === 'NIGHT').length;

  // Compute attendance, OT, leave, and unexplained missing swipes per employee for selected month
  const staffAnalytics = useMemo(() => {
    const swipeStorageKey = getMachineSwipeStorageKey(selectedYear, selectedMonth);
    let swipeRecords: Record<string, MachineSwipeRecord> = {};
    try {
      const savedSwipes = localStorage.getItem(swipeStorageKey);
      if (savedSwipes) {
        swipeRecords = JSON.parse(savedSwipes) || {};
      }
    } catch {
      swipeRecords = {};
    }

    const hasAnyMachineSwipesInMonth = Object.keys(swipeRecords).length > 0;
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    const todayNow = new Date();
    const isFutureMonth =
      selectedYear > todayNow.getFullYear() ||
      (selectedYear === todayNow.getFullYear() && selectedMonth > todayNow.getMonth() + 1);
    const isCurrentMonth =
      selectedYear === todayNow.getFullYear() && selectedMonth === todayNow.getMonth() + 1;
    const maxCheckDay = isFutureMonth
      ? 0
      : isCurrentMonth
      ? todayNow.getDate()
      : daysInMonth;

    // Group abnormal attendance requests (QT-FM-008) by normalized employeeId & ISO date
    const requestCoverageByEmp = new Map<
      string,
      Map<string, { inCovered: boolean; outCovered: boolean }>
    >();

    attendanceRequests.forEach((req) => {
      const empKey = (req.employeeId || '').trim().toLowerCase();
      if (!empKey) return;
      const parsedDate = parseBackupDateToIso(req.date);
      const dateIso = parsedDate ? parsedDate.iso : (req.date || '').trim();
      if (!dateIso) return;

      let empMap = requestCoverageByEmp.get(empKey);
      if (!empMap) {
        empMap = new Map();
        requestCoverageByEmp.set(empKey, empMap);
      }
      const prev = empMap.get(dateIso) || { inCovered: false, outCovered: false };
      const hasExplicitChecks =
        req.checkInChecked === true || req.checkOutChecked === true;
      const coversIn = hasExplicitChecks ? Boolean(req.checkInChecked) : true;
      const coversOut = hasExplicitChecks ? Boolean(req.checkOutChecked) : true;
      empMap.set(dateIso, {
        inCovered: prev.inCovered || coversIn,
        outCovered: prev.outCovered || coversOut,
      });
    });

    const map = new Map<
      string,
      {
        staff: StaffRecord;
        totalOt: number;
        totalLeaveDays: number;
        missingSwipeCount: number;
        explainedSwipeCount: number;
        missingDetails: Array<{ day: number; label: string }>;
        workedDays: number;
        isWorking: boolean;
        isResigned: boolean;
      }
    >();

    const monthPrefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;

    allStaffData.forEach((staff) => {
      const normEmpId = staff.employeeId.trim().toLowerCase();
      const dept = staff.department || DEFAULT_STORE_DEPARTMENT;
      const matrixData = getEmployeeProfileMatrixData(
        staff.employeeId,
        dept,
        selectedYear,
        selectedMonth,
        staff
      );

      let staffOt = 0;
      let staffWorked = 0;
      let matrixLeaveDays = 0;
      let unexplainedMissingSwipes = 0;
      let explainedMissingSwipes = 0;
      const missingDetails: Array<{ day: number; label: string }> = [];

      const empReqMap = requestCoverageByEmp.get(normEmpId);
      const daysMap = matrixData.days || {};

      for (let day = 1; day <= daysInMonth; day++) {
        const entry = daysMap[day];
        if (entry) {
          const ot =
            (entry.otDayHours || 0) +
            (entry.otNightHours || 0) +
            (entry.otSundayHours || 0) +
            (entry.otSundayNightHours || 0) +
            (entry.otHolidayHours || 0) +
            (entry.otHolidayNightHours || 0);
          staffOt += ot;

          const totalHrsForLeave = (entry.regularHours || 0) + ot;
          const hasTimesForLeave = Boolean(
            entry.inTime &&
              entry.inTime.trim().includes(':') &&
              entry.outTime &&
              entry.outTime.trim().includes(':')
          );

          if ((entry.regularHours || 0) > 0 || ot > 0) {
            staffWorked += 1;
          }

          if (totalHrsForLeave === 0 && !hasTimesForLeave) {
            if (
              entry.status === 'Nghỉ phép' ||
              entry.status === 'Nghỉ ốm' ||
              entry.status === 'Nghỉ cưới' ||
              entry.status === 'Nghỉ tang' ||
              entry.status === 'FAMILY' ||
              entry.status === 'Vắng mặt' ||
              entry.status === 'Nghỉ KL'
            ) {
              matrixLeaveDays += 1;
            } else if ((entry.status as string) === 'Nghỉ nửa phép') {
              matrixLeaveDays += 0.5;
            }
          } else if (
            ((entry.status as string) === 'Nghỉ nửa phép' ||
              (entry.status === 'Nghỉ phép' &&
                totalHrsForLeave > 0 &&
                totalHrsForLeave <= 4 &&
                ot === 0 &&
                (entry.leaveRecordId !== undefined || String(entry.note || '').includes('Nghỉ nửa phép'))))
          ) {
            matrixLeaveDays += 0.5;
          }
        }

        const swipeRec = swipeRecords[`${normEmpId}_${day}`];
        if (day <= maxCheckDay || Boolean(swipeRec)) {
          const row = buildComparisonRowForEmployeeDay({
            staff,
            day,
            selectedYear,
            selectedMonth,
            bcEntry: entry,
            holidayMap: matrixData.holidays,
            swipeRecord: swipeRec,
          });

          if (row.hasBcWork) {
            let rawMissingIn = false;
            let rawMissingOut = false;

            if (hasAnyMachineSwipesInMonth) {
              rawMissingIn =
                row.discrepancyType === 'MISSING_IN' || row.discrepancyType === 'MISSING_BOTH';
              rawMissingOut =
                row.discrepancyType === 'MISSING_OUT' || row.discrepancyType === 'MISSING_BOTH';
            } else {
              // Fallback when no machine swipe log uploaded: count explicit incomplete BC punch days
              const hasOneSideOnly = Boolean(row.bcInTime) !== Boolean(row.bcOutTime);
              if (hasOneSideOnly || row.bcStatus === 'Thiếu giờ') {
                rawMissingIn = !row.bcInTime;
                rawMissingOut = !row.bcOutTime;
              }
            }

            if (rawMissingIn || rawMissingOut) {
              const reqCov = empReqMap?.get(row.dateIso);
              const unexpIn = rawMissingIn && !reqCov?.inCovered;
              const unexpOut = rawMissingOut && !reqCov?.outCovered;

              const expCount =
                (rawMissingIn && reqCov?.inCovered ? 1 : 0) +
                (rawMissingOut && reqCov?.outCovered ? 1 : 0);
              explainedMissingSwipes += expCount;

              if (unexpIn && unexpOut) {
                unexplainedMissingSwipes += 2;
                missingDetails.push({ day, label: `${day}/${selectedMonth} (thiếu vào & ra)` });
              } else if (unexpIn) {
                unexplainedMissingSwipes += 1;
                missingDetails.push({ day, label: `${day}/${selectedMonth} (thiếu vào)` });
              } else if (unexpOut) {
                unexplainedMissingSwipes += 1;
                missingDetails.push({ day, label: `${day}/${selectedMonth} (thiếu ra)` });
              }
            }
          }
        }
      }

      // Count leaves from leaveRecords for this employee in selectedMonth
      const empLeaves = leaveRecords.filter((r) => {
        const matchEmp =
          r.employeeId.trim().toLowerCase() === normEmpId ||
          r.fullName.trim().toLowerCase() === staff.fullName.trim().toLowerCase();
        if (!matchEmp) return false;
        const parsedFrom = parseBackupDateToIso(r.fromDate);
        const fromIso = parsedFrom ? parsedFrom.iso : r.fromDate || '';
        return fromIso.startsWith(monthPrefix);
      });

      const leaveFromRecords = empLeaves.reduce((sum, r) => sum + (Number(r.days) || 1), 0);
      const isLockedOrOff =
        staff.attendance === 'Đã nghỉ việc' ||
        (staff.attendance as string) === 'Đã thôi việc' ||
        (staff.attendance as string) === 'Nghỉ chế độ' ||
        Boolean(staff.isLocked);

      map.set(staff.employeeId, {
        staff,
        totalOt: Math.round(staffOt * 10) / 10,
        totalLeaveDays: Math.max(leaveFromRecords, matrixLeaveDays),
        missingSwipeCount: unexplainedMissingSwipes,
        explainedSwipeCount: explainedMissingSwipes,
        missingDetails,
        workedDays: staffWorked,
        isWorking:
          !isLockedOrOff &&
          (staffWorked > 0 || staff.attendance === 'Đúng giờ' || staff.attendance === 'PRESENT'),
        isResigned: isLockedOrOff,
      });
    });

    return Array.from(map.values());
  }, [allStaffData, selectedYear, selectedMonth, leaveRecords, attendanceRequests, refreshTick]);

  const presentCount = staffAnalytics.filter((s) => s.workedDays > 0 || s.isWorking).length;
  const leaveCount = totalStaffCount - presentCount;

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!model.trim() || !content.trim()) return;
    onAddPlan({
      id: Date.now(),
      targetDept,
      model,
      content,
      status: 'PENDING',
      timestamp: new Date().toLocaleString('vi-VN'),
      sender: currentUser.fullName,
    });
    setModel('');
    setContent('');
    setShowPlanModal(false);
  };

  return (
    <div className="px-2 py-3 sm:p-5 lg:p-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto text-xs">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="w-full md:w-auto text-center md:text-left">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white flex flex-wrap items-center justify-center md:justify-start gap-2">
            <span>TỔNG QUAN NHÀ HÀNG, TRÀ &amp; CAFE · HC &amp; NS</span>
            <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/10 text-sky-600 dark:text-cyan-400 border border-cyan-500/20 font-mono">
              THÁNG {selectedMonth}/{selectedYear}
            </span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Điều hành quầy Bar, Bếp, Menu khách đặt món và báo cáo tổng hợp nhân lực, ngày công, tăng ca.
          </p>
        </div>

        <div className="w-full md:w-auto flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('customer_menu')}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-sm transition-all cursor-pointer whitespace-nowrap"
          >
            <Coffee className="w-3.5 h-3.5" />
            <span>Mở Menu Chọn Món</span>
          </button>

          {/* Month / Year picker */}
          <div className="flex items-center justify-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5">
            <CalendarDays className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="bg-transparent text-slate-900 dark:text-white font-bold focus:outline-hidden cursor-pointer"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                  Tháng {m}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent text-sky-700 dark:text-cyan-300 font-bold focus:outline-hidden cursor-pointer ml-1"
            >
              {[2025, 2026, 2027].map((y) => (
                <option key={y} value={y} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                  {y}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowPlanModal(true)}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo Kế Hoạch / Lịch Ca</span>
          </button>
        </div>
      </div>

      {/* Real-time Table Staff Call Alert Banner with Chime + Speech */}
      <StaffCallAlertBanner
        staffCalls={staffCalls}
        contextLabel="TRANG CHỦ"
        onResolveCall={onResolveStaffCall}
      />

      {/* 0. F&B LIVE OPERATIONS (NHÀ HÀNG, TRÀ & CAFE) - 2 CARDS PER ROW */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
        <div
          onClick={() => onNavigate('fnb_tables_orders')}
          className="p-3 sm:p-4 rounded-xl bg-white/95 dark:bg-[#0a1222]/85 shadow-sm backdrop-blur-md border border-amber-500/25 hover:border-amber-400/60 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider leading-tight">
              Doanh Thu &amp; Tạm Tính
            </span>
            <div className="p-1.5 sm:p-2 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
              <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 sm:mt-2.5 text-base sm:text-xl font-bold font-mono text-amber-700 dark:text-amber-300 tabular-nums truncate">
            {(fnbMetrics.paidRevenue + fnbMetrics.pendingRevenue).toLocaleString('vi-VN')}đ
          </div>
          <div className="mt-1.5 text-[10px] text-slate-600 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
            <span className="truncate">Đã thu: {fnbMetrics.paidRevenue.toLocaleString('vi-VN')}đ</span>
            <span className="text-amber-700 dark:text-amber-300 group-hover:underline flex items-center gap-0.5 shrink-0">
              POS Thu Ngân <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('fnb_tables_orders')}
          className="p-3 sm:p-4 rounded-xl bg-white/95 dark:bg-[#0a1222]/85 shadow-sm backdrop-blur-md border border-emerald-500/25 hover:border-emerald-400/60 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider leading-tight">
              Bàn Đang Phục Vụ
            </span>
            <div className="p-1.5 sm:p-2 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
              <ChefHat className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 sm:mt-2.5 text-base sm:text-xl font-bold font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
            {fnbMetrics.occupiedTables} / {fnbMetrics.totalSeatingTables}{' '}
            <span className="text-[11px] sm:text-xs font-sans text-slate-600 dark:text-slate-400">bàn</span>
          </div>
          <div className="mt-1.5 text-[10px] text-slate-600 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
            <span className="truncate">{fnbMetrics.activeOrderCount} đơn đang chờ bar/bếp</span>
            <span className="text-emerald-700 dark:text-emerald-300 group-hover:underline flex items-center gap-0.5 shrink-0">
              Màn hình Bếp <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('customer_menu')}
          className="p-3 sm:p-4 rounded-xl bg-white/95 dark:bg-[#0a1222]/85 shadow-sm backdrop-blur-md border border-cyan-500/25 hover:border-cyan-400/60 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider leading-tight">
              Menu Khách Chọn Món
            </span>
            <div className="p-1.5 sm:p-2 rounded-lg bg-cyan-500/15 text-sky-700 dark:text-cyan-300 shrink-0">
              <Coffee className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 sm:mt-2.5 text-base sm:text-xl font-bold font-mono text-sky-700 dark:text-cyan-300 tabular-nums">
            {fnbMetrics.availableMenuCount} / {fnbMetrics.totalMenuCount}{' '}
            <span className="text-[11px] sm:text-xs font-sans text-slate-600 dark:text-slate-400">món</span>
          </div>
          <div className="mt-1.5 text-[10px] text-slate-600 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
            <span className="truncate">Cafe · Trà · Món Âu · Bánh</span>
            <span className="text-sky-700 dark:text-cyan-300 group-hover:underline flex items-center gap-0.5 shrink-0">
              Đặt món <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('fnb_menu_inventory')}
          className="p-3 sm:p-4 rounded-xl bg-white/95 dark:bg-[#0a1222]/85 shadow-sm backdrop-blur-md border border-slate-200 dark:border-slate-800 hover:border-purple-400/50 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider leading-tight">
              Kho Nguyên Liệu Bar/Bếp
            </span>
            <div className="p-1.5 sm:p-2 rounded-lg bg-purple-500/15 text-purple-700 dark:text-purple-300 shrink-0">
              <UtensilsCrossed className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2 sm:mt-2.5 text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
            {fnbIngredients.length}{' '}
            <span className="text-[11px] sm:text-xs font-sans text-slate-600 dark:text-slate-400">mặt hàng</span>
          </div>
          <div className="mt-1.5 text-[10px] text-slate-600 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
            <span className={`truncate ${fnbMetrics.lowStockCount > 0 ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}`}>
              {fnbMetrics.lowStockCount > 0 ? `${fnbMetrics.lowStockCount} nguyên liệu sắp hết` : 'Định mức tồn kho ổn định'}
            </span>
            <span className="text-purple-700 dark:text-purple-300 group-hover:underline flex items-center gap-0.5 shrink-0">
              Quản lý kho <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>
        </div>
      </div>

      {/* 0A-LIVE. THEO DÕI ĐƠN HÀNG & VỊ TRÍ GIAO HÀNG THỜI GIAN THỰC */}
      <LiveOrderTrackingSection
        mode="dashboard"
        orders={fnbOrders}
        storeLocation={resolvedStoreLocation}
        globalDriver={globalDriver}
        canUpdateDriverPhone={true}
        canUpdateCustomerPhone={true}
        onUpdateOrderPhones={onUpdateOrderPhones}
        onUpdateOrderCoords={onUpdateOrderCoords}
        onOpenDeliveryTab={() => onNavigate('fnb_delivery_orders')}
        onOpenKitchenTab={() => onNavigate('fnb_tables_orders')}
      />

      {/* 0B. SƠ ĐỒ BÀN PHỤC VỤ & THANH TOÁN (MỖI BÀN TƯƠNG ỨNG 1 NHÂN VIÊN + BÀN ADMIN THÊM) */}
      <section className="rounded-2xl bg-white/95 dark:bg-[#0a1222]/85 shadow-sm backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 sm:p-5 space-y-3.5 sm:space-y-4">
        <div className="flex flex-col gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="text-center lg:text-left">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white uppercase tracking-wider flex flex-wrap items-center justify-center lg:justify-start gap-2">
                <UtensilsCrossed className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Danh Sách Bàn Khách Đặt Món (Theo Nhân Viên)</span>
                <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-[11px] font-mono">
                  {employeeTableRows.length} Bàn · {allStaffData.length} Nhân Viên
                </span>
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                Hiển thị chi tiết từng bàn, các món khách đặt kèm đơn giá, tổng số tiền cần thanh toán và thanh toán Tiền mặt / Chuyển khoản QR Ngân hàng.
              </p>
            </div>

            {/* Admin Actions + Current Bank Pill */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] flex items-center justify-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-slate-600 dark:text-slate-400">TK nhận:</span>
                <span className="font-bold text-slate-900 dark:text-white">{activeBankConfig.bankShortName}</span>
                <span className="font-mono text-sky-700 dark:text-cyan-300">{activeBankConfig.accountNumber}</span>
              </div>

              {isAdmin && (
                <>
                  {onAddTable && (
                    <button
                      type="button"
                      onClick={() => setShowAddTableModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer shadow whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Thêm Bàn</span>
                    </button>
                  )}
                  {onUpdateTableStaffAssignments && (
                    <button
                      type="button"
                      onClick={() => setShowAssignTableStaffModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500 hover:text-white border border-indigo-400/50 text-indigo-800 dark:text-indigo-200 font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer shadow whitespace-nowrap transition-colors"
                      title="Cấu hình nhân viên phụ trách theo từng bàn"
                    >
                      <UserCog className="w-3.5 h-3.5" />
                      <span>Phân Công NV Bàn</span>
                    </button>
                  )}
                  {onAddMenuCategory && (
                    <button
                      type="button"
                      onClick={() => setShowManageCategoriesModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-amber-500/40 text-amber-700 dark:text-amber-300 font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer shadow whitespace-nowrap"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>Nhóm Món</span>
                    </button>
                  )}
                  {onAddMenuItem && (
                    <button
                      type="button"
                      onClick={() => setShowAddMenuModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer shadow whitespace-nowrap"
                    >
                      <Coffee className="w-3.5 h-3.5" />
                      <span>Thêm Món</span>
                    </button>
                  )}
                  {onUpdateBankConfig && (
                    <button
                      type="button"
                      onClick={() => setShowBankSettingsModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/45 text-emerald-700 dark:text-emerald-300 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Landmark className="w-3.5 h-3.5" />
                      <span>Ngân Hàng &amp; STK</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowShareDiscountModal(true)}
                    className="px-3 py-1.5 rounded-lg bg-pink-500/20 hover:bg-pink-500 hover:text-slate-950 border border-pink-400/50 text-pink-800 dark:text-pink-200 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                    title="Cấu hình số tiền giảm hóa đơn mỗi lần khách chia sẻ trang lên Mạng Xã Hội"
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
                </>
              )}

              <button
                type="button"
                onClick={() => onNavigate('payment_kiosk')}
                className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 hover:text-slate-950 border border-amber-400/50 text-amber-800 dark:text-amber-200 font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                title="Mở màn hình Tab Thanh Toán & Hiển thị mã QR cho khách"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Tab Thanh Toán</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Tìm bàn, tên NV, món..."
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg pl-8 pr-3 py-2 sm:py-1.5 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-1 text-[11px] w-full sm:w-auto">
              {(
                [
                  { id: 'ALL', label: `Tất cả (${employeeTableRows.length})` },
                  {
                    id: 'OCCUPIED',
                    label: `Đang phục vụ (${employeeTableRows.filter((r) => r.items.length > 0).length})`,
                  },
                  {
                    id: 'AVAILABLE',
                    label: `Bàn trống chờ khách (${employeeTableRows.filter((r) => r.items.length === 0).length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTableStatusFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap flex items-center justify-center ${
                    tableStatusFilter === tab.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredEmployeeTables.length === 0 ? (
          <div className="py-10 text-center text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            Không tìm thấy bàn nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
            {filteredEmployeeTables.map((row) => (
              <article
                key={row.tableId}
                className={`rounded-xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-all ${
                  row.items.length > 0
                    ? 'bg-slate-50 dark:bg-slate-950/85 border-amber-500/35 hover:border-amber-400/70'
                    : 'bg-slate-50 dark:bg-slate-950/75 border-emerald-500/30 hover:border-emerald-400/70'
                }`}
              >
                <div className="space-y-3">
                  {/* Table Header + Assigned Staff */}
                  <div className="space-y-2 pb-2.5 border-b border-slate-200 dark:border-slate-800/80">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-700 dark:text-amber-300 font-mono font-extrabold text-xs">
                            {row.tableName}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white text-sm truncate">
                            {row.staff ? row.staff.fullName : 'Chưa phân công NV'}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-600 dark:text-slate-400 mt-1 truncate font-mono">
                          {row.staff
                            ? `${row.staff.employeeId} · ${row.zoneLabel}`
                            : `${row.zoneLabel} · Khách tự do`}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        {(() => {
                          const pendingCall = staffCalls.find(
                            (c) => c.tableId === row.tableId && c.status === 'PENDING'
                          );
                          return pendingCall ? (
                            <button
                              type="button"
                              onClick={() => onResolveStaffCall?.(pendingCall.id, 'DONE')}
                              className="px-2 py-0.5 rounded-full bg-cyan-500 text-slate-950 text-[10px] font-extrabold inline-flex items-center gap-1 animate-pulse cursor-pointer shadow"
                              title="Nhấn để xác nhận đã tiếp nhận phục vụ bàn này"
                            >
                              <BellRing className="w-3 h-3" />
                              <span>Đang gọi NV</span>
                            </button>
                          ) : null;
                        })()}
                        {row.items.length > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                            Đang phục vụ
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                            Bàn trống · Chờ khách
                          </span>
                        )}

                        {isAdmin && onUpdateTableStaffAssignments && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingTableStaffId((prev) =>
                                prev === row.tableId ? null : row.tableId
                              )
                            }
                            className={`p-1 rounded-md border cursor-pointer transition-colors ${
                              editingTableStaffId === row.tableId
                                ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                                : 'bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border-slate-300 dark:border-slate-700 text-sky-700 dark:text-cyan-300 hover:text-cyan-200'
                            }`}
                            title="Phân công / Đổi nhân viên phụ trách bàn này"
                          >
                            <UserCog className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {isAdmin && row.isCustomAdminTable && onDeleteTable && row.items.length === 0 && (
                          <button
                            type="button"
                            onClick={() => onDeleteTable(row.tableId)}
                            className="p-1 rounded-md bg-white dark:bg-slate-900 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-slate-200 dark:border-slate-800 hover:border-rose-500/40 text-slate-600 dark:text-slate-400 hover:text-rose-300 cursor-pointer"
                            title="Xóa bàn này"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isAdmin &&
                      onUpdateTableStaffAssignments &&
                      editingTableStaffId === row.tableId && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <select
                            value={row.staff?.employeeId || ''}
                            onChange={(e) => {
                              const pickedId = e.target.value;
                              const pickedStaff = allStaffData.find(
                                (s) => s.employeeId === pickedId
                              );
                              onUpdateTableStaffAssignments({
                                [row.tableId]: pickedStaff
                                  ? {
                                      staffId: pickedStaff.employeeId,
                                      staffName: pickedStaff.fullName,
                                    }
                                  : null,
                              });
                              setEditingTableStaffId(null);
                            }}
                            className="flex-1 rounded-lg bg-white dark:bg-slate-900 border border-cyan-500/50 px-2.5 py-1.5 text-[11px] text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400 cursor-pointer"
                          >
                            <option value="">-- Chưa phân công (Tự do) --</option>
                            {allStaffData.map((s) => (
                              <option key={s.employeeId} value={s.employeeId}>
                                {s.fullName} ({s.employeeId})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setEditingTableStaffId(null)}
                            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                            title="Đóng"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                  </div>

                  {/* Ordered Items with Explicit Unit Price */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                      <span>Món khách đặt &amp; Đơn giá</span>
                      <span>Thành tiền</span>
                    </div>
                    {row.items.length === 0 ? (
                      <div className="py-5 px-3 rounded-lg border border-dashed border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/10 text-center text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                        {row.lastPaidAt ? (
                          <>
                            <div className="text-emerald-700 dark:text-emerald-300 font-semibold">
                              Đã hoàn tất thanh toán ({row.lastPaidAmount.toLocaleString('vi-VN')}đ
                              {row.lastPaymentMethod
                                ? ` · ${row.lastPaymentMethod === 'CASH' ? 'Tiền mặt' : 'QR Bank'}`
                                : ''}
                              )
                            </div>
                            <div className="text-[10px] text-slate-600 dark:text-slate-400">
                              Bàn đã tự động trở về trạng thái trống chờ khách mới.
                            </div>
                          </>
                        ) : (
                          <span>
                            Bàn trống đang chờ khách. Nhấn &ldquo;+ Thêm món&rdquo; hoặc &ldquo;Mở Menu đặt&rdquo; khi có khách mới.
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-0.5">
                        {row.items.map((item) => {
                          const tpPerUnit = (item.toppings || []).reduce(
                            (s, t) => s + Math.max(0, Number(t.price) || 0),
                            0
                          );
                          const hasTpPrice =
                            item.toppings &&
                            item.toppings.length > 0 &&
                            tpPerUnit > 0 &&
                            item.unitPrice >= tpPerUnit;
                          const baseUnit = hasTpPrice ? item.unitPrice - tpPerUnit : item.unitPrice;
                          return (
                            <div
                              key={item.id}
                              className="p-2 rounded-lg bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800/80 flex items-start justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                                  <span className="font-mono font-bold text-sky-700 dark:text-cyan-300 mr-1.5">
                                    {item.quantity}x
                                  </span>
                                  <span>{item.name}</span>
                                </div>
                                <div className="text-[10px] text-slate-600 dark:text-slate-400 font-mono mt-0.5">
                                  {hasTpPrice ? 'Giá món:' : 'Đơn giá:'}{' '}
                                  {baseUnit.toLocaleString('vi-VN')}đ
                                  {item.size ? ` · Size ${item.size}` : ''}
                                </div>
                                {item.toppings && item.toppings.length > 0 && (
                                  <div className="text-[10px] text-amber-700 dark:text-amber-300 font-mono mt-0.5 leading-snug">
                                    + Topping:{' '}
                                    {item.toppings
                                      .map((t) =>
                                        t.price > 0
                                          ? `${t.name} (+${t.price.toLocaleString('vi-VN')}đ)`
                                          : t.name
                                      )
                                      .join(', ')}
                                  </div>
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums block">
                                  {(item.unitPrice * item.quantity).toLocaleString('vi-VN')}đ
                                </span>
                                {hasTpPrice && (
                                  <span className="text-[9px] font-mono text-amber-300/90 tabular-nums">
                                    (TP +{(tpPerUnit * item.quantity).toLocaleString('vi-VN')}đ)
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Total Due + Cash / Bank QR Payment Actions */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5">
                  <div className="space-y-1">
                    {row.items.length > 0 && row.discount > 0 && (
                      <div className="flex items-center justify-between text-[11px] text-pink-700 dark:text-pink-300">
                        <span>Giảm chia sẻ MXH:</span>
                        <span className="font-mono font-bold tabular-nums">
                          -{row.discount.toLocaleString('vi-VN')}đ
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-400 font-semibold">
                        {row.items.length > 0 ? 'Tổng tiền cần thanh toán' : 'Trạng thái bàn'}
                      </span>
                      <span
                        className={`text-base font-extrabold font-mono tabular-nums ${
                          row.items.length > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-600 dark:text-emerald-400 text-xs'
                        }`}
                      >
                        {row.items.length > 0
                          ? `${row.subtotal.toLocaleString('vi-VN')}đ`
                          : 'Sẵn sàng đón khách'}
                      </span>
                    </div>
                  </div>

                  {row.items.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={row.subtotal <= 0 && row.rawSubtotal <= 0}
                        onClick={() => {
                          setPayingTableRow({
                            tableId: row.tableId,
                            tableName: row.tableName,
                            staff: row.staff,
                            items: row.items,
                            rawSubtotal: row.rawSubtotal,
                            discount: row.discount,
                            subtotal: row.subtotal,
                            initialMethod: 'CASH',
                          });
                          void publishPaymentStationCheckout({
                            tableId: row.tableId,
                            tableName: row.tableName,
                            zoneLabel: row.zoneLabel,
                            staffName: row.staff?.fullName,
                            staffId: row.staff?.employeeId,
                            customerName: row.staff
                              ? `Khách · ${row.staff.fullName}`
                              : 'Khách Tại Bàn',
                            items: row.items,
                            subtotal: row.rawSubtotal,
                            discount: row.discount,
                            paymentMethod: 'CASH',
                            bankConfig: activeBankConfig,
                            initiatedBy: currentUser.fullName || currentUser.username,
                          }).then((doc) => setActiveStationCheckout(doc));
                        }}
                        className="py-2 px-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500 hover:text-slate-950 disabled:opacity-40 disabled:cursor-not-allowed border border-emerald-500/40 text-emerald-800 dark:text-emerald-200 font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap text-center"
                      >
                        <Banknote className="w-3.5 h-3.5 shrink-0" />
                        <span>Tiền Mặt</span>
                      </button>

                      <button
                        type="button"
                        disabled={row.subtotal <= 0 && row.rawSubtotal <= 0}
                        onClick={() => {
                          setPayingTableRow({
                            tableId: row.tableId,
                            tableName: row.tableName,
                            staff: row.staff,
                            items: row.items,
                            rawSubtotal: row.rawSubtotal,
                            discount: row.discount,
                            subtotal: row.subtotal,
                            initialMethod: 'VIETQR',
                          });
                          void publishPaymentStationCheckout({
                            tableId: row.tableId,
                            tableName: row.tableName,
                            zoneLabel: row.zoneLabel,
                            staffName: row.staff?.fullName,
                            staffId: row.staff?.employeeId,
                            customerName: row.staff
                              ? `Khách · ${row.staff.fullName}`
                              : 'Khách Tại Bàn',
                            items: row.items,
                            subtotal: row.rawSubtotal,
                            discount: row.discount,
                            paymentMethod: 'VIETQR',
                            bankConfig: activeBankConfig,
                            initiatedBy: currentUser.fullName || currentUser.username,
                          }).then((doc) => setActiveStationCheckout(doc));
                        }}
                        className="py-2 px-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-cyan-500 hover:from-amber-400 hover:to-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shadow"
                      >
                        <QrCode className="w-3.5 h-3.5 shrink-0" />
                        <span>Chuyển Khoản QR</span>
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-center gap-1.5">
                    {isAdmin && onAddItemToTableOrder && (
                      <button
                        type="button"
                        onClick={() =>
                          setAddingItemForTable({
                            tableId: row.tableId,
                            tableName: row.tableName,
                            staff: row.staff,
                            seedItems: row.isSample ? row.items : undefined,
                          })
                        }
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500 hover:text-slate-950 border border-cyan-500/40 text-sky-800 dark:text-cyan-200 text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap text-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Thêm món</span>
                      </button>
                    )}
                    {onOpenMenuForTable && (
                      <button
                        type="button"
                        onClick={() => onOpenMenuForTable(row.tableId)}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap text-center"
                      >
                        <Coffee className="w-3.5 h-3.5 text-amber-400" />
                        <span>Mở Menu đặt</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Saved Complete Customer Invoices Panel */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center justify-center sm:justify-start gap-2 text-center sm:text-left">
              <div className="p-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 shrink-0">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Hóa Đơn Khách Hàng Đã Lưu Đầy Đủ ({fnbOrders.filter((o) => o.status === 'PAID').length})
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Mỗi hóa đơn khi xác nhận đã nhận đủ sẽ tự động lưu đầy đủ món, tổng tiền, khách đưa, tiền thừa, thu ngân &amp; mã giao dịch.
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={savedInvoiceSearch}
                onChange={(e) => setSavedInvoiceSearch(e.target.value)}
                placeholder="Tìm mã HĐ, bàn, khách hàng..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50"
              />
            </div>
          </div>

          {savedPaidInvoices.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 text-center text-xs text-slate-500">
              Chưa có hóa đơn đã thanh toán nào khớp tìm kiếm.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto custom-scrollbar pr-1">
              {savedPaidInvoices.map((ord) => (
                <div
                  key={ord.id}
                  className="p-3 sm:p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/45 transition-colors space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">{ord.orderNumber}</span>
                        <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                          {ord.tableName}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                        {ord.customerName || 'Khách tại bàn'}
                        {ord.cashierName ? ` · Thu ngân: ${ord.cashierName}` : ''}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                      Đã nhận đủ
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[11px] bg-white dark:bg-slate-900/75 rounded-lg p-2 border border-slate-200 dark:border-slate-800/80">
                    <div>
                      <div className="text-slate-600 dark:text-slate-400 text-[10px]">Cần TT</div>
                      <div className="font-mono font-bold text-amber-700 dark:text-amber-300">
                        {ord.total.toLocaleString('vi-VN')}đ
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-600 dark:text-slate-400 text-[10px]">Khách đưa</div>
                      <div className="font-mono font-bold text-slate-900 dark:text-white">
                        {(typeof ord.cashTendered === 'number'
                          ? ord.cashTendered
                          : ord.total
                        ).toLocaleString('vi-VN')}đ
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-600 dark:text-slate-400 text-[10px]">Tiền thừa</div>
                      <div className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                        {(typeof ord.changeAmount === 'number'
                          ? ord.changeAmount
                          : 0
                        ).toLocaleString('vi-VN')}đ
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-2 pt-1 text-[11px]">
                    <span className="text-slate-600 dark:text-slate-400 truncate max-w-full font-mono text-center">
                      {ord.paymentMethod === 'VIETQR' ? 'VietQR' : 'Tiền mặt'}
                      {ord.transferRef ? ` · ${ord.transferRef}` : ''} · {ord.paidAt || ord.createdAt}
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewingSavedOrder(ord)}
                      className="w-full py-1.5 px-3 rounded-lg bg-cyan-500/15 hover:bg-cyan-500 hover:text-slate-950 border border-cyan-500/40 text-sky-800 dark:text-cyan-200 font-bold text-[11px] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      Xem &amp; In HĐ
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 1. MANPOWER OVERVIEW STATS (NHÂN LỰC, ĐI LÀM, NGHỈ, CA SÁNG, CA CHIỀU-TỐI) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-4">
        {/* Tổng nhân lực */}
        <div
          onClick={() => onNavigate('staff_list')}
          className="p-3 sm:p-4 rounded-xl bg-white/95 dark:bg-[#0a1222]/80 shadow-sm backdrop-blur-md border border-slate-200 dark:border-slate-800 hover:border-cyan-500/40 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Tổng Nhân Lực</span>
            <div className="p-1.5 sm:p-2 rounded-lg bg-cyan-500/10 text-sky-600 dark:text-cyan-400 shrink-0">
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2.5 sm:mt-3 flex items-baseline justify-between">
            <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
              {totalStaffCount} <span className="text-xs text-slate-600 dark:text-slate-400 font-sans">NS</span>
            </div>
          </div>
          <div className="mt-2 text-[10px] text-slate-600 dark:text-slate-400 flex justify-between gap-1">
            <span className="truncate">Toàn nhà hàng &amp; cafe</span>
            <span className="text-sky-600 dark:text-cyan-400 group-hover:underline flex items-center gap-0.5 shrink-0">
              Hồ sơ <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>
        </div>

        {/* Nhân lực ca ngày */}
        <div
          onClick={() => onNavigate('hr_matrix_timekeeping')}
          className="p-3 sm:p-4 rounded-xl bg-white/95 dark:bg-[#0a1222]/80 shadow-sm backdrop-blur-md border border-slate-200 dark:border-slate-800 hover:border-amber-500/40 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Nhân Lực Ca Ngày</span>
            <div className="p-1.5 sm:p-2 rounded-lg bg-amber-500/10 text-amber-400 shrink-0">
              <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2.5 sm:mt-3 flex items-baseline justify-between">
            <div className="text-xl sm:text-2xl font-bold font-mono text-amber-700 dark:text-amber-300 tabular-nums">
              {dayShiftCount} <span className="text-xs text-slate-600 dark:text-slate-400 font-sans">NV</span>
            </div>
            <span className="text-[10px] text-amber-400 font-mono font-semibold">
              {Math.round((dayShiftCount / (totalStaffCount || 1)) * 100)}%
            </span>
          </div>
          <div className="mt-2 text-[10px] text-slate-600 dark:text-slate-400 flex justify-between gap-1">
            <span className="truncate">Ca sáng &amp; hành chính</span>
            <span className="text-amber-400 group-hover:underline shrink-0">Chi tiết</span>
          </div>
        </div>

        {/* Nhân lực ca chiều-tối / đêm */}
        <div
          onClick={() => onNavigate('hr_matrix_timekeeping')}
          className="p-3 sm:p-4 rounded-xl bg-white/95 dark:bg-[#0a1222]/80 shadow-sm backdrop-blur-md border border-slate-200 dark:border-slate-800 hover:border-purple-500/40 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Nhân Lực Ca Tối</span>
            <div className="p-1.5 sm:p-2 rounded-lg bg-purple-500/10 text-purple-400 shrink-0">
              <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2.5 sm:mt-3 flex items-baseline justify-between">
            <div className="text-xl sm:text-2xl font-bold font-mono text-purple-700 dark:text-purple-300 tabular-nums">
              {nightShiftCount} <span className="text-xs text-slate-600 dark:text-slate-400 font-sans">NV</span>
            </div>
            <span className="text-[10px] text-purple-400 font-mono font-semibold">
              {Math.round((nightShiftCount / (totalStaffCount || 1)) * 100)}%
            </span>
          </div>
          <div className="mt-2 text-[10px] text-slate-600 dark:text-slate-400 flex justify-between gap-1">
            <span className="truncate">Ca chiều-tối quán</span>
            <span className="text-purple-400 group-hover:underline shrink-0">Chi tiết</span>
          </div>
        </div>

        {/* Số nhân viên đi làm */}
        <div
          onClick={() => onNavigate('hr_matrix_timekeeping')}
          className="p-3 sm:p-4 rounded-xl bg-white/95 dark:bg-[#0a1222]/80 shadow-sm backdrop-blur-md border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Số NV Đi Làm</span>
            <div className="p-1.5 sm:p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2.5 sm:mt-3 flex items-baseline justify-between">
            <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
              {presentCount} <span className="text-xs text-slate-600 dark:text-slate-400 font-sans">NV</span>
            </div>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono font-semibold">
              {Math.round((presentCount / (totalStaffCount || 1)) * 100)}% có mặt
            </span>
          </div>
          <div className="mt-2 text-[10px] text-slate-600 dark:text-slate-400 flex justify-between gap-1">
            <span className="truncate">Có phát sinh công</span>
            <span className="text-emerald-600 dark:text-emerald-400 group-hover:underline shrink-0">Bảng công</span>
          </div>
        </div>

        {/* Số nhân viên nghỉ */}
        <div
          onClick={() => onNavigate('hr_leaves')}
          className="col-span-2 lg:col-span-1 p-3 sm:p-4 rounded-xl bg-white/95 dark:bg-[#0a1222]/80 shadow-sm backdrop-blur-md border border-slate-200 dark:border-slate-800 hover:border-rose-500/40 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Số NV Nghỉ / Vắng</span>
            <div className="p-1.5 sm:p-2 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 shrink-0">
              <UserX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="mt-2.5 sm:mt-3 flex items-baseline justify-between">
            <div className="text-xl sm:text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 tabular-nums">
              {leaveCount} <span className="text-xs text-slate-600 dark:text-slate-400 font-sans">NV</span>
            </div>
            <span className="text-[10px] text-rose-600 dark:text-rose-400 font-mono font-semibold">
              Nghỉ phép / Không lương
            </span>
          </div>
          <div className="mt-2 text-[10px] text-slate-600 dark:text-slate-400 flex justify-between gap-1">
            <span className="truncate">Quản lý phép năm</span>
            <span className="text-rose-600 dark:text-rose-400 group-hover:underline shrink-0">Đăng ký phép</span>
          </div>
        </div>
      </div>

      {/* 2. BIỂU ĐỒ CHỈ SỐ BÁN CHẠY THEO TỪNG MÓN */}
      <BestsellerChartSection
        menuItems={menuItems}
        menuCategories={menuCategories}
        fnbOrders={fnbOrders}
        onNavigate={onNavigate}
      />

      {/* 3. QUICK NAVIGATION */}
      <div className="p-3 sm:p-4 rounded-xl bg-white/95 dark:bg-[#0a1222]/80 shadow-sm backdrop-blur-md border border-slate-200 dark:border-slate-800 space-y-3.5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center justify-center sm:justify-start gap-2">
          <ClipboardCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>Truy Cập Nhanh Phân Hệ HC &amp; NS</span>
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onNavigate('staff_list')}
            className="p-3 sm:p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800/80 flex flex-col items-center justify-center text-center transition-colors cursor-pointer"
          >
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Hồ Sơ Nhân Sự</div>
            <div className="text-[10px] text-slate-600 dark:text-slate-400 mt-1">Quản lý nhân viên nhà hàng &amp; bar</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('hr_matrix_timekeeping')}
            className="p-3 sm:p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800/80 flex flex-col items-center justify-center text-center transition-colors cursor-pointer"
          >
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">Bảng Công Ma Trận HC-NS</div>
            <div className="text-[10px] text-slate-600 dark:text-slate-400 mt-1">Ma trận giờ công &amp; quẹt thẻ</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('timekeeping')}
            className="p-3 sm:p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800/80 flex flex-col items-center justify-center text-center transition-colors cursor-pointer"
          >
            <div className="text-xs font-semibold text-sky-700 dark:text-cyan-300">Dữ Liệu Công (MQT)</div>
            <div className="text-[10px] text-slate-600 dark:text-slate-400 mt-1">Đối soát máy quẹt thẻ vs bảng công</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('hr_leaves')}
            className="p-3 sm:p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800/80 flex flex-col items-center justify-center text-center transition-colors cursor-pointer"
          >
            <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">Quản Lý Đăng Ký Phép</div>
            <div className="text-[10px] text-slate-600 dark:text-slate-400 mt-1">Đơn xin phép QT-FM-007</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('hr_payroll')}
            className="p-3 sm:p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800/80 flex flex-col items-center justify-center text-center transition-colors cursor-pointer"
          >
            <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">Bảng Công &amp; Phiếu Lương</div>
            <div className="text-[10px] text-slate-600 dark:text-slate-400 mt-1">Tính lương &amp; phát hành phiếu</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('hr_announcements')}
            className="p-3 sm:p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800/80 flex flex-col items-center justify-center text-center transition-colors cursor-pointer"
          >
            <div className="text-xs font-semibold text-purple-700 dark:text-purple-300">Bản Tin &amp; Quy Định</div>
            <div className="text-[10px] text-slate-600 dark:text-slate-400 mt-1">Nội quy &amp; văn bản QUỲNH TEA</div>
          </button>
        </div>
      </div>

      {/* Modal Tạo Kế Hoạch / Lịch Ca */}
      {showPlanModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#0f172a] border border-cyan-500/40 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
                <span>Tạo Kế Hoạch / Lịch Ca Mới</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowPlanModal(false)}
                className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreatePlan} className="space-y-3">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Bộ phận nhận</label>
                <select
                  value={targetDept}
                  onChange={(e) => setTargetDept(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-200 text-xs"
                >
                  <option value="Bếp & Quầy Bar">Bếp &amp; Quầy Bar</option>
                  <option value="Toàn Nhà Hàng - Cafe">Toàn Nhà Hàng - Cafe</option>
                  <option value="Phòng HC-NS">Phòng HC-NS</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Tiêu đề kế hoạch / sự việc</label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="Ví dụ: Kế hoạch tăng ca tháng tới..."
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-200 text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-400 mb-1">Nội dung chi tiết</label>
                <textarea
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Nhập nội dung kế hoạch hoặc lịch phân ca nhân sự..."
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-2 text-slate-800 dark:text-slate-200 text-xs"
                  required
                />
              </div>

              <div className="flex justify-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowPlanModal(false)}
                  className="px-4 py-2 rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer flex items-center justify-center"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer flex items-center justify-center"
                >
                  Lưu &amp; Gửi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Payment Modal (Cash & Bank VietQR) */}
      {payingTableRow && (
        <FnbPaymentModal
          isOpen={Boolean(payingTableRow)}
          title={`Thanh Toán · ${payingTableRow.tableName}${
            payingTableRow.staff ? ` (${payingTableRow.staff.fullName})` : ''
          }`}
          subtitle={
            payingTableRow.staff
              ? `Nhân viên phụ trách: ${payingTableRow.staff.employeeId} · ${
                  payingTableRow.staff.workUnit || payingTableRow.staff.position
                }`
              : 'Khách tại bàn · Hóa đơn thanh toán trực tiếp'
          }
          invoiceNumber={`HD-${payingTableRow.tableId}`}
          tableName={payingTableRow.tableName}
          customerName={
            payingTableRow.staff
              ? `Khách · ${payingTableRow.staff.fullName}`
              : 'Khách Tại Bàn'
          }
          cashierName={currentUser.fullName || currentUser.username}
          items={payingTableRow.items}
          subtotal={payingTableRow.rawSubtotal}
          initialDiscount={payingTableRow.discount}
          transferMemo={`TT ${payingTableRow.tableName} ${
            payingTableRow.staff?.employeeId || payingTableRow.tableId
          }`}
          initialMethod={payingTableRow.initialMethod}
          bankConfig={activeBankConfig}
          onUpdateBankConfig={onUpdateBankConfig}
          shareDiscountConfig={activeShareConfig}
          onShareDiscountApplied={(_, nextTotalDiscount, platform) => {
            setPayingTableRow((prev) =>
              prev
                ? {
                    ...prev,
                    discount: nextTotalDiscount,
                    subtotal: Math.max(0, prev.rawSubtotal - nextTotalDiscount),
                  }
                : null
            );
            onApplyTableShareDiscount?.(payingTableRow.tableId, nextTotalDiscount, platform);
          }}
          canEditBank={isAdmin}
          onClose={() => setPayingTableRow(null)}
          onConfirmPayment={(method, discount, meta) => {
            const cashier = meta?.cashierName || currentUser.fullName || currentUser.username;
            onPayEmployeeTable?.({
              tableId: payingTableRow.tableId,
              tableName: payingTableRow.tableName,
              staff: payingTableRow.staff,
              items: payingTableRow.items,
              paymentMethod: method,
              discount,
              cashTendered: meta?.cashTendered,
              changeAmount: meta?.changeAmount,
              transferRef: meta?.transferRef,
              bankShortName: meta?.bankShortName || activeBankConfig.bankShortName,
              accountNumber: meta?.accountNumber || activeBankConfig.accountNumber,
              cashierName: cashier,
            });
            if (activeStationCheckout && activeStationCheckout.tableId === payingTableRow.tableId) {
              void markPaymentStationPaid(activeStationCheckout, {
                paymentMethod: method,
                discount,
                transferRef: meta?.transferRef,
                cashTendered: meta?.cashTendered,
                changeAmount: meta?.changeAmount,
                cashierName: cashier,
              });
            }
          }}
        />
      )}

      {viewingSavedOrder && (
        <FnbReceiptModal
          isOpen={Boolean(viewingSavedOrder)}
          invoiceNumber={viewingSavedOrder.orderNumber}
          tableName={viewingSavedOrder.tableName}
          customerName={viewingSavedOrder.customerName}
          customerPhone={viewingSavedOrder.customerPhone}
          cashierName={viewingSavedOrder.cashierName || currentUser.fullName || currentUser.username}
          items={viewingSavedOrder.items}
          subtotal={viewingSavedOrder.subtotal}
          discount={viewingSavedOrder.discount}
          initialCashTendered={viewingSavedOrder.cashTendered}
          isPaid={true}
          paidAt={viewingSavedOrder.paidAt || viewingSavedOrder.createdAt}
          paidMethod={viewingSavedOrder.paymentMethod}
          transferRef={viewingSavedOrder.transferRef}
          bankConfig={{
            ...activeBankConfig,
            bankShortName: viewingSavedOrder.bankShortName || activeBankConfig.bankShortName,
            accountNumber: viewingSavedOrder.accountNumber || activeBankConfig.accountNumber,
          }}
          onClose={() => setViewingSavedOrder(null)}
        />
      )}

      {/* Admin Modals: Thêm Bàn, Thêm Món, Cấu Hình Ngân Hàng & STK, Thêm Món Vào Bàn */}
      {isAdmin && onAddTable && (
        <AdminAddTableModal
          isOpen={showAddTableModal}
          existingCount={employeeTableRows.length}
          staffList={allStaffData}
          onClose={() => setShowAddTableModal(false)}
          onSave={onAddTable}
        />
      )}

      {isAdmin && onUpdateTableStaffAssignments && (
        <AdminAssignTableStaffModal
          isOpen={showAssignTableStaffModal}
          posTables={fnbTables}
          dashboardTables={dashboardTablesForModal}
          staffList={allStaffData}
          defaultTab="DASHBOARD"
          onClose={() => setShowAssignTableStaffModal(false)}
          onSaveAssignments={onUpdateTableStaffAssignments}
        />
      )}

      {isAdmin && onAddMenuItem && (
        <AdminAddMenuItemModal
          isOpen={showAddMenuModal}
          existingMenuCount={menuItems.length}
          menuCategories={menuCategories}
          onAddMenuCategory={onAddMenuCategory}
          onClose={() => setShowAddMenuModal(false)}
          onSave={onAddMenuItem}
        />
      )}

      {isAdmin && onAddMenuCategory && (
        <AdminManageCategoriesModal
          isOpen={showManageCategoriesModal}
          categories={
            menuCategories && menuCategories.length > 0
              ? menuCategories
              : DEFAULT_MENU_CATEGORIES
          }
          onClose={() => setShowManageCategoriesModal(false)}
          onAddCategory={onAddMenuCategory}
          onDeleteCategory={onDeleteMenuCategory}
        />
      )}

      {isAdmin && onUpdateBankConfig && (
        <AdminBankSettingsModal
          isOpen={showBankSettingsModal}
          bankConfig={activeBankConfig}
          onClose={() => setShowBankSettingsModal(false)}
          onSave={onUpdateBankConfig}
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

      {isAdmin && onAddItemToTableOrder && addingItemForTable && (
        <AdminAddItemToTableModal
          isOpen={Boolean(addingItemForTable)}
          tableName={addingItemForTable.tableName}
          menuItems={menuItems.length > 0 ? menuItems : INITIAL_MENU_ITEMS}
          menuCategories={menuCategories}
          onClose={() => setAddingItemForTable(null)}
          onAddItem={(item) =>
            onAddItemToTableOrder({
              tableId: addingItemForTable.tableId,
              tableName: addingItemForTable.tableName,
              staff: addingItemForTable.staff,
              item,
              seedItems: addingItemForTable.seedItems,
            })
          }
        />
      )}
    </div>
  );
};
