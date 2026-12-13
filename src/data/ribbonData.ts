import { RibbonTab } from '../types';
import {
  Package,
  Users,
  Timer,
  FileText,
  CalendarDays,
  LayoutDashboard,
  Megaphone,
  Clock,
  ScrollText,
  Plane,
  Banknote,
  UserPlus,
  StickyNote,
  GraduationCap,
  ClipboardCheck,
  UserCheck,
  HardDriveDownload,
  CalendarCheck2,
  ShieldCheck,
  CalendarPlus,
  Wallet,
  QrCode,
  ScanLine,
  Download,
  Coffee,
  UtensilsCrossed,
  ChefHat,
  Truck,
  CreditCard,
} from 'lucide-react';

export const ribbonData: RibbonTab[] = [
  {
    id: 'home',
    label: 'HOME',
    allowedRoles: ['admin', 'store_manager', 'hr', 'report_viewer', 'user', 'staff', 'view_all', 'qrcode'],
    groups: [
      {
        id: 'home_overview',
        label: 'TỔNG QUAN',
        items: [
          { id: 'dashboard_home', label: 'BÁO CÁO TỔNG HỢP', icon: LayoutDashboard, isLarge: true, color: 'text-amber-600 dark:text-amber-400' },
          { id: 'personal_profile', label: 'HỒ SƠ CÁ NHÂN', icon: UserCheck, isLarge: true, color: 'text-sky-600 dark:text-cyan-500' },
          { id: 'qr_attendance_kiosk', label: 'MÃ QR CHẤM CÔNG', icon: QrCode, isLarge: true, color: 'text-emerald-600 dark:text-emerald-400' },
          { id: 'payment_kiosk', label: 'TRẠM THANH TOÁN', icon: CreditCard, isLarge: true, color: 'text-amber-600 dark:text-amber-300', allowedRoles: ['admin', 'store_manager', 'hr', 'report_viewer', 'view_all'] },
          { id: 'admin_qr_login_scanner', label: 'QUÉT ĐĂNG NHẬP', icon: ScanLine, isLarge: true, color: 'text-sky-600 dark:text-cyan-400', allowedRoles: ['admin'] },
          { id: 'catalog_brochure', label: 'CATALOG ỨNG DỤNG', icon: FileText, isLarge: true, color: 'text-amber-600 dark:text-amber-400' },
          { id: 'home_announcements', label: 'THÔNG BÁO', icon: Megaphone, isLarge: true, color: 'text-red-600 dark:text-red-500' },
        ],
      },
    ],
  },
  {
    id: 'fnb_menu',
    label: 'MENU CHỌN MÓN',
    allowedRoles: ['admin', 'store_manager', 'hr', 'report_viewer', 'view_all', 'user', 'staff', 'guest', 'customer'],
    groups: [
      {
        id: 'menu_customer_group',
        label: 'KHÁCH HÀNG ĐẶT MÓN',
        items: [
          { id: 'customer_menu', label: 'THỰC ĐƠN CHỌN MÓN', icon: Coffee, isLarge: true, color: 'text-amber-600 dark:text-amber-400' },
        ],
      },
      {
        id: 'menu_ops_group',
        label: 'VẬN HÀNH NHÀ HÀNG & QUẦY BAR',
        allowedRoles: ['admin', 'store_manager', 'hr', 'report_viewer', 'view_all'],
        items: [
          { id: 'fnb_tables_orders', label: 'QUẢN LÝ BÀN & BẾP', icon: ChefHat, isLarge: true, color: 'text-emerald-600 dark:text-emerald-400', allowedRoles: ['admin', 'store_manager', 'hr', 'report_viewer', 'view_all'] },
          { id: 'fnb_menu_inventory', label: 'THỰC ĐƠN & KHO', icon: UtensilsCrossed, isLarge: true, color: 'text-sky-600 dark:text-cyan-400', allowedRoles: ['admin', 'store_manager', 'hr', 'view_all'] },
        ],
      },
    ],
  },
  {
    id: 'payment_station',
    label: 'THANH TOÁN',
    allowedRoles: ['admin', 'store_manager', 'hr', 'report_viewer', 'view_all', 'payment_kiosk'],
    groups: [
      {
        id: 'payment_station_group',
        label: 'TRẠM THANH TOÁN & HÓA ĐƠN QR',
        items: [
          { id: 'payment_kiosk', label: 'TRẠM THANH TOÁN', icon: CreditCard, isLarge: true, color: 'text-amber-600 dark:text-amber-400' },
        ],
      },
    ],
  },
  {
    id: 'delivery',
    label: 'QUẢN LÝ GIAO ĐƠN',
    allowedRoles: ['admin', 'store_manager', 'hr', 'report_viewer', 'view_all', 'delivery'],
    groups: [
      {
        id: 'delivery_ops_group',
        label: 'GIAO HÀNG & BẢN ĐỒ',
        items: [
          { id: 'fnb_delivery_orders', label: 'QUẢN LÝ GIAO ĐƠN', icon: Truck, isLarge: true, color: 'text-sky-600 dark:text-cyan-400' },
        ],
      },
    ],
  },
  {
    id: 'hr_admin',
    label: 'HC & NS',
    allowedRoles: ['admin', 'hr', 'report_viewer', 'view_all'],
    groups: [
      {
        id: 'hr_staff_mgmt',
        label: 'QUẢN LÝ NHÂN SỰ',
        items: [
          { id: 'staff_list', label: 'DS NHÂN VIÊN', icon: Users, isLarge: true, color: 'text-blue-600 dark:text-blue-400' },
          { id: 'hr_add_staff', label: 'THÊM MỚI', icon: UserPlus, isLarge: true, color: 'text-emerald-600 dark:text-emerald-400' },
          { id: 'hr_contracts', label: 'HỢP ĐỒNG', icon: FileText, isLarge: true, color: 'text-indigo-600 dark:text-indigo-400' },
          { id: 'hr_diary', label: 'NHẬT KÝ Đ.DANH', icon: StickyNote, isLarge: true, color: 'text-purple-600 dark:text-purple-400' },
        ],
      },
      {
        id: 'hr_timekeeping_grp',
        label: 'CHẤM CÔNG & LƯƠNG',
        items: [
          { id: 'timekeeping', label: 'DỮ LIỆU CÔNG', icon: Clock, isLarge: true, color: 'text-blue-600 dark:text-blue-400' },
          { id: 'hr_matrix_timekeeping', label: 'BẢNG CÔNG MA TRẬN', icon: CalendarDays, isLarge: true, color: 'text-amber-600 dark:text-amber-400' },
          { id: 'hr_attendance_confirm', label: 'XÁC NHẬN CÔNG', icon: CalendarCheck2, isLarge: true, color: 'text-sky-600 dark:text-cyan-400' },
          { id: 'hr_overtime', label: 'ĐK TĂNG CA', icon: Timer, isLarge: false, color: 'text-orange-600 dark:text-orange-400' },
          { id: 'hr_leave_register', label: 'ĐĂNG KÝ PHÉP', icon: CalendarPlus, isLarge: true, color: 'text-sky-600 dark:text-cyan-400' },
          { id: 'hr_leaves', label: 'NGHỈ PHÉP', icon: Plane, isLarge: false, color: 'text-sky-600 dark:text-cyan-400' },
          { id: 'hr_payroll', label: 'BẢNG CÔNG', icon: ClipboardCheck, isLarge: false, color: 'text-emerald-600 dark:text-emerald-400' },
          { id: 'hr_salary_table', label: 'BẢNG LƯƠNG', icon: Wallet, isLarge: true, color: 'text-emerald-600 dark:text-emerald-400' },
          { id: 'hr_salary_slip', label: 'PHIẾU LƯƠNG', icon: Banknote, isLarge: true, color: 'text-emerald-600 dark:text-emerald-400' },
        ],
      },
      {
        id: 'hr_admin_ops',
        label: 'HÀNH CHÍNH',
        items: [
          { id: 'hr_assets', label: 'TÀI SẢN', icon: Package, isLarge: true, color: 'text-amber-600 dark:text-amber-400' },
          { id: 'hr_documents', label: 'CÔNG VĂN', icon: ScrollText, isLarge: true, color: 'text-teal-600 dark:text-teal-400' },
          { id: 'hr_training', label: 'ĐÀO TẠO', icon: GraduationCap, isLarge: true, color: 'text-blue-600 dark:text-blue-400' },
          { id: 'hr_backup', label: 'SAO LƯU', icon: HardDriveDownload, isLarge: true, color: 'text-teal-600 dark:text-teal-400' },
        ],
      },
    ],
  },
  {
    id: 'security',
    label: 'AN NINH',
    allowedRoles: ['admin', 'hr', 'security'],
    groups: [
      {
        id: 'security_gate',
        label: 'KIỂM SOÁT CỔNG',
        items: [
          { id: 'security_gate_log', label: 'KIỂM SOÁT RA / VÀO', icon: ShieldCheck, isLarge: true, color: 'text-sky-600 dark:text-cyan-400' },
        ],
      },
    ],
  },
  {
    id: 'customers',
    label: 'KHÁCH HÀNG',
    allowedRoles: ['admin'],
    groups: [
      {
        id: 'customer_mgmt_group',
        label: 'QUẢN LÝ KHÁCH HÀNG & VỊ TRÍ',
        items: [
          { id: 'admin_customers', label: 'QUẢN LÝ KHÁCH HÀNG', icon: Users, isLarge: true, color: 'text-amber-600 dark:text-amber-400' },
        ],
      },
    ],
  },
  {
    id: 'admin',
    label: 'ADMIN',
    allowedRoles: ['admin'],
    groups: [
      {
        id: 'admin_users',
        label: 'HỆ THỐNG',
        items: [
          { id: 'users', label: 'TÀI KHOẢN', icon: Users, isLarge: true, color: 'text-blue-600 dark:text-blue-400' },
          { id: 'admin_salary_security', label: 'BẢO MẬT LƯƠNG', icon: ShieldCheck, isLarge: true, color: 'text-emerald-600 dark:text-emerald-400' },
          { id: 'admin_app_downloads', label: 'LINK TẢI APP', icon: Download, isLarge: true, color: 'text-sky-600 dark:text-cyan-400' },
        ],
      },
    ],
  },
];
