import React, { useMemo, useState } from 'react';
import {
  Users,
  Search,
  MapPin,
  Phone,
  Plus,
  Edit3,
  Trash2,
  KeyRound,
  Navigation,
  ShoppingBag,
  X,
  Save,
  Loader2,
  CheckCircle2,
  Compass,
  ExternalLink,
} from 'lucide-react';
import {
  FnbOrderRecord,
  FnbStoreLocationConfig,
  UserAccount,
} from '../../types';
import { resolveApiUrl } from '../../lib/apiBase';
import { CustomerLocationMapPicker } from '../fnb/CustomerLocationMapPicker';

interface AdminCustomerManagementTabProps {
  users: UserAccount[];
  orders: FnbOrderRecord[];
  storeLocation: FnbStoreLocationConfig;
  currentUser: UserAccount;
  onUpdateUsers: (nextUsers: UserAccount[]) => void;
  onRenameCustomerUsername?: (oldUsername: string, newUsername: string) => void;
  onHashCustomerPassword: (password: string) => Promise<string>;
}

type CustomerFilterKind = 'ALL' | 'WITH_GPS' | 'NO_GPS' | 'HAS_ORDERS';

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

const normalizePhoneKey = (raw: string): string => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 9) return digits;
  return String(raw || '').trim().toLowerCase();
};

function haversineDistanceKm(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const sLat = Math.sin(dLat / 2);
  const sLng = Math.sin(dLng / 2);
  const h =
    sLat * sLat + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * sLng * sLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export const AdminCustomerManagementTab: React.FC<AdminCustomerManagementTabProps> = ({
  users,
  orders,
  storeLocation,
  currentUser,
  onUpdateUsers,
  onRenameCustomerUsername,
  onHashCustomerPassword,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKind, setFilterKind] = useState<CustomerFilterKind>('ALL');
  const [selectedUsername, setSelectedUsername] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Add / Edit Customer Modal State
  const [editorMode, setEditorMode] = useState<'create' | 'edit' | null>(null);
  const [editingOriginalUsername, setEditingOriginalUsername] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftPhone, setDraftPhone] = useState('');
  const [draftAddress, setDraftAddress] = useState('');
  const [draftLocationNote, setDraftLocationNote] = useState('');
  const [draftLat, setDraftLat] = useState<number | undefined>(undefined);
  const [draftLng, setDraftLng] = useState<number | undefined>(undefined);
  const [draftPassword, setDraftPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Password Reset Modal State
  const [passwordTarget, setPasswordTarget] = useState<UserAccount | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  // Quick inline geocode state for selected customer
  const [isQuickGeocoding, setIsQuickGeocoding] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const customerAccounts = useMemo(
    () => users.filter((u) => u.role === 'customer'),
    [users]
  );

  const customerOrdersMap = useMemo(() => {
    const map = new Map<string, FnbOrderRecord[]>();
    for (const c of customerAccounts) {
      const cUserLower = c.username.trim().toLowerCase();
      const cPhoneKey = normalizePhoneKey(c.phone || c.username);
      const matched = orders.filter((ord) => {
        if (ord.customerUsername && ord.customerUsername.trim().toLowerCase() === cUserLower) {
          return true;
        }
        if (ord.customerPhone && cPhoneKey && normalizePhoneKey(ord.customerPhone) === cPhoneKey) {
          return true;
        }
        return false;
      });
      map.set(c.username, matched);
    }
    return map;
  }, [customerAccounts, orders]);

  const metrics = useMemo(() => {
    const totalCustomers = customerAccounts.length;
    const pinnedGps = customerAccounts.filter(
      (c) =>
        typeof c.lat === 'number' &&
        Number.isFinite(c.lat) &&
        typeof c.lng === 'number' &&
        Number.isFinite(c.lng)
    ).length;

    let totalOrders = 0;
    let totalSpent = 0;
    for (const c of customerAccounts) {
      const list = customerOrdersMap.get(c.username) || [];
      totalOrders += list.length;
      totalSpent += list
        .filter((o) => o.status !== 'CANCELLED')
        .reduce((sum, o) => sum + o.total, 0);
    }

    return { totalCustomers, pinnedGps, totalOrders, totalSpent };
  }, [customerAccounts, customerOrdersMap]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customerAccounts.filter((c) => {
      const hasGps =
        typeof c.lat === 'number' &&
        Number.isFinite(c.lat) &&
        typeof c.lng === 'number' &&
        Number.isFinite(c.lng);
      const ordList = customerOrdersMap.get(c.username) || [];

      if (filterKind === 'WITH_GPS' && !hasGps) return false;
      if (filterKind === 'NO_GPS' && hasGps) return false;
      if (filterKind === 'HAS_ORDERS' && ordList.length === 0) return false;

      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q) ||
        (c.locationNote || '').toLowerCase().includes(q)
      );
    });
  }, [customerAccounts, customerOrdersMap, filterKind, searchQuery]);

  const selectedCustomer = useMemo(() => {
    if (filteredCustomers.length === 0) return null;
    if (selectedUsername) {
      const found = filteredCustomers.find(
        (c) => c.username.toLowerCase() === selectedUsername.toLowerCase()
      );
      if (found) return found;
    }
    return filteredCustomers[0];
  }, [filteredCustomers, selectedUsername]);

  const selectedCustomerOrders = useMemo(
    () => (selectedCustomer ? customerOrdersMap.get(selectedCustomer.username) || [] : []),
    [selectedCustomer, customerOrdersMap]
  );

  if (currentUser.role !== 'admin') {
    return (
      <div className="p-12 text-center text-rose-600 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
        Chỉ Quản trị viên (Admin) mới có quyền truy cập Tab Quản Lý Khách Hàng.
      </div>
    );
  }

  const openCreateModal = () => {
    setEditorMode('create');
    setEditingOriginalUsername(null);
    setDraftName('');
    setDraftPhone('');
    setDraftAddress('');
    setDraftLocationNote('');
    setDraftLat(undefined);
    setDraftLng(undefined);
    setDraftPassword('');
    setFormError(null);
  };

  const openEditModal = (customer: UserAccount) => {
    setEditorMode('edit');
    setEditingOriginalUsername(customer.username);
    setDraftName(customer.fullName || '');
    setDraftPhone(customer.phone || customer.username || '');
    setDraftAddress(customer.address || '');
    setDraftLocationNote(customer.locationNote || '');
    setDraftLat(customer.lat);
    setDraftLng(customer.lng);
    setDraftPassword('');
    setFormError(null);
  };

  const handleGeocodeDraftAddress = async () => {
    const clean = draftAddress.trim();
    if (clean.length < 4) {
      setFormError('Vui lòng nhập địa chỉ trước khi tìm tọa độ.');
      return;
    }
    setFormError(null);
    setIsGeocoding(true);
    try {
      const res = await fetch(resolveApiUrl('/api/delivery-route'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'GEOCODE', address: clean }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        point?: { lat: number; lng: number };
        error?: string;
      };
      if (res.ok && json.success && json.point) {
        setDraftLat(json.point.lat);
        setDraftLng(json.point.lng);
      } else {
        setFormError(json.error || 'Không tìm thấy tọa độ cho địa chỉ này.');
      }
    } catch {
      setFormError('Không thể kết nối máy chủ bản đồ lúc này.');
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleCaptureDraftGps = () => {
    setFormError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setFormError('Trình duyệt không hỗ trợ lấy GPS.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        setDraftLat(nextLat);
        setDraftLng(nextLng);
        try {
          const res = await fetch(resolveApiUrl('/api/delivery-route'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'REVERSE_GEOCODE', lat: nextLat, lng: nextLng }),
          });
          if (res.ok) {
            const json = (await res.json()) as {
              success?: boolean;
              point?: { displayName?: string };
            };
            if (json.success && json.point?.displayName && !draftAddress.trim()) {
              setDraftAddress(json.point.displayName);
            }
          }
        } catch {
          // ignore
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        setIsLocating(false);
        setFormError('Không thể lấy GPS hiện tại. Hãy chạm trực tiếp vào bản đồ để chọn ghim.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = draftName.trim();
    const cleanPhone = draftPhone.trim();
    const normalizedPhone = normalizePhoneKey(cleanPhone);
    const digitsOnly = cleanPhone.replace(/\D/g, '');
    const cleanAddress = draftAddress.trim();

    if (cleanName.length < 2) {
      setFormError('Vui lòng nhập họ tên khách hàng (ít nhất 2 ký tự).');
      return;
    }
    if (digitsOnly.length < 9 || digitsOnly.length > 12) {
      setFormError('Số điện thoại phải gồm 9–12 chữ số.');
      return;
    }
    if (cleanAddress.length < 5) {
      setFormError('Vui lòng nhập địa chỉ giao hàng chi tiết.');
      return;
    }

    const duplicate = users.some((u) => {
      if (
        editorMode === 'edit' &&
        editingOriginalUsername &&
        u.username.toLowerCase() === editingOriginalUsername.toLowerCase()
      ) {
        return false;
      }
      return (
        normalizePhoneKey(u.phone || u.username) === normalizedPhone ||
        u.username.trim().toLowerCase() === normalizedPhone.toLowerCase()
      );
    });
    if (duplicate) {
      setFormError('Số điện thoại này đã được sử dụng bởi tài khoản khác.');
      return;
    }

    setIsSaving(true);
    try {
      let resolvedLat = draftLat;
      let resolvedLng = draftLng;

      if (typeof resolvedLat !== 'number' || typeof resolvedLng !== 'number') {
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
              resolvedLat = json.point.lat;
              resolvedLng = json.point.lng;
            }
          }
        } catch {
          // optional geocode fallback
        }
      }

      const nowIso = new Date().toISOString();

      if (editorMode === 'create') {
        if (draftPassword.trim().length < 4) {
          setFormError('Mật khẩu tạo tài khoản khách hàng phải từ 4 ký tự.');
          setIsSaving(false);
          return;
        }
        const passwordHash = await onHashCustomerPassword(draftPassword.trim());
        const created: UserAccount = {
          username: normalizedPhone,
          passwordHash,
          fullName: cleanName,
          role: 'customer',
          phone: cleanPhone,
          address: cleanAddress,
          lat: resolvedLat,
          lng: resolvedLng,
          locationNote: draftLocationNote.trim() || undefined,
          locationUpdatedAt:
            typeof resolvedLat === 'number' && typeof resolvedLng === 'number'
              ? nowIso
              : undefined,
          createdAt: nowIso,
        };
        onUpdateUsers([created, ...users]);
        setSelectedUsername(created.username);
        setEditorMode(null);
        showToast(`Đã thêm khách hàng "${cleanName}" thành công.`);
        return;
      }

      if (editorMode === 'edit' && editingOriginalUsername) {
        const nextUsers = users.map((u) => {
          if (u.username.toLowerCase() !== editingOriginalUsername.toLowerCase()) {
            return u;
          }
          return {
            ...u,
            username: normalizedPhone,
            fullName: cleanName,
            phone: cleanPhone,
            address: cleanAddress,
            lat: resolvedLat,
            lng: resolvedLng,
            locationNote: draftLocationNote.trim() || undefined,
            locationUpdatedAt:
              typeof resolvedLat === 'number' && typeof resolvedLng === 'number'
                ? nowIso
                : u.locationUpdatedAt,
          };
        });
        onUpdateUsers(nextUsers);
        if (
          editingOriginalUsername.toLowerCase() !== normalizedPhone.toLowerCase() &&
          onRenameCustomerUsername
        ) {
          onRenameCustomerUsername(editingOriginalUsername, normalizedPhone);
        }
        setSelectedUsername(normalizedPhone);
        setEditorMode(null);
        showToast(`Đã cập nhật thông tin & vị trí cho "${cleanName}".`);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCustomer = (customer: UserAccount) => {
    if (!confirm(`Xóa tài khoản khách hàng "${customer.fullName}" (${customer.phone || customer.username})?`)) {
      return;
    }
    onUpdateUsers(
      users.filter((u) => u.username.toLowerCase() !== customer.username.toLowerCase())
    );
    if (selectedCustomer?.username === customer.username) {
      setSelectedUsername(null);
    }
    showToast(`Đã xóa khách hàng "${customer.fullName}".`);
  };

  const handleSaveResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTarget) return;
    if (resetPasswordInput.trim().length < 4) {
      setPasswordError('Mật khẩu mới phải có ít nhất 4 ký tự.');
      return;
    }
    setIsSavingPassword(true);
    setPasswordError(null);
    try {
      const passwordHash = await onHashCustomerPassword(resetPasswordInput.trim());
      onUpdateUsers(
        users.map((u) =>
          u.username.toLowerCase() === passwordTarget.username.toLowerCase()
            ? { ...u, passwordHash, password: undefined }
            : u
        )
      );
      showToast(`Đã cập nhật mật khẩu mới cho khách "${passwordTarget.fullName}".`);
      setPasswordTarget(null);
      setResetPasswordInput('');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Không thể đổi mật khẩu.');
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleQuickGeocodeSelected = async (customer: UserAccount) => {
    if (!customer.address?.trim()) {
      showToast('Khách hàng chưa có địa chỉ để định vị.');
      return;
    }
    setIsQuickGeocoding(true);
    try {
      const res = await fetch(resolveApiUrl('/api/delivery-route'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'GEOCODE', address: customer.address.trim() }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        point?: { lat: number; lng: number };
      };
      if (res.ok && json.success && json.point) {
        const nowIso = new Date().toISOString();
        onUpdateUsers(
          users.map((u) =>
            u.username.toLowerCase() === customer.username.toLowerCase()
              ? {
                  ...u,
                  lat: json.point!.lat,
                  lng: json.point!.lng,
                  locationUpdatedAt: nowIso,
                }
              : u
          )
        );
        showToast(
          `Đã định vị "${customer.fullName}" tại ${json.point.lat.toFixed(5)}, ${json.point.lng.toFixed(5)}.`
        );
      }
    } finally {
      setIsQuickGeocoding(false);
    }
  };

  const selectedHasGps =
    selectedCustomer &&
    typeof selectedCustomer.lat === 'number' &&
    Number.isFinite(selectedCustomer.lat) &&
    typeof selectedCustomer.lng === 'number' &&
    Number.isFinite(selectedCustomer.lng);

  const selectedDistanceKm =
    selectedHasGps && selectedCustomer
      ? haversineDistanceKm(
          storeLocation.lat,
          storeLocation.lng,
          selectedCustomer.lat!,
          selectedCustomer.lng!
        )
      : null;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-400 shrink-0" />
            <span>Quản Lý Khách Hàng &amp; Vị Trí Giao Hàng</span>
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Theo dõi hồ sơ khách hàng đăng ký, số điện thoại, địa chỉ và tọa độ GPS phục vụ giao tận nơi.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Khách Hàng</span>
        </button>
      </div>

      {toastMsg && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/90 border border-emerald-500/50 text-emerald-800 dark:text-emerald-200 px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 4-Column Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 px-4 py-3">
          <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">Tổng khách hàng</div>
          <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {metrics.totalCustomers}
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 px-4 py-3">
          <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">Đã ghim vị trí GPS</div>
          <div className="text-xl font-extrabold text-sky-700 dark:text-cyan-300 mt-0.5 tabular-nums">
            {metrics.pinnedGps}
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 px-4 py-3">
          <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">Đơn đã đặt</div>
          <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">
            {metrics.totalOrders}
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 px-4 py-3">
          <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">Doanh thu từ khách</div>
          <div className="text-xl font-extrabold text-amber-700 dark:text-amber-300 mt-0.5 tabular-nums">
            {formatVnd(metrics.totalSpent)}
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Customer Directory & Search */}
        <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="relative flex items-center bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-amber-400/70 rounded-xl px-3 py-2">
              <Search className="w-4 h-4 text-slate-500 mr-2 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên khách hàng, SĐT, địa chỉ, ghi chú vị trí..."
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

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-[11px]">
              {(
                [
                  { id: 'ALL', label: 'Tất cả' },
                  { id: 'WITH_GPS', label: 'Đã có GPS' },
                  { id: 'NO_GPS', label: 'Chưa ghim GPS' },
                  { id: 'HAS_ORDERS', label: 'Đã đặt đơn' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterKind(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    filterKind === tab.id
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800/80 max-h-[680px] overflow-y-auto custom-scrollbar">
            {filteredCustomers.length === 0 ? (
              <div className="py-14 px-6 text-center space-y-3">
                <Users className="w-9 h-9 text-slate-600 mx-auto" />
                <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  {customerAccounts.length === 0
                    ? 'Chưa có tài khoản khách hàng nào đăng ký.'
                    : 'Không tìm thấy khách hàng phù hợp.'}
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Khách hàng đăng ký từ Menu Chọn Món hoặc do quản trị viên thêm mới sẽ hiển thị tại đây kèm địa chỉ và tọa độ GPS.
                </p>
                {customerAccounts.length === 0 && (
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Thêm Khách Hàng Đầu Tiên</span>
                  </button>
                )}
              </div>
            ) : (
              filteredCustomers.map((c) => {
                const isSelected = selectedCustomer?.username === c.username;
                const ordList = customerOrdersMap.get(c.username) || [];
                const spent = ordList
                  .filter((o) => o.status !== 'CANCELLED')
                  .reduce((sum, o) => sum + o.total, 0);
                const hasGps =
                  typeof c.lat === 'number' &&
                  Number.isFinite(c.lat) &&
                  typeof c.lng === 'number' &&
                  Number.isFinite(c.lng);

                return (
                  <div
                    key={c.username}
                    onClick={() => setSelectedUsername(c.username)}
                    className={`p-4 transition-colors cursor-pointer space-y-2.5 ${
                      isSelected
                        ? 'bg-cyan-50 dark:bg-cyan-950/30'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-950/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                          <span className="truncate">{c.fullName}</span>
                          <span className="text-xs font-mono text-sky-700 dark:text-cyan-300 tabular-nums">
                            {c.phone || c.username}
                          </span>
                        </div>
                        <div className="text-xs text-slate-700 dark:text-slate-300 mt-1 flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                          <span>{c.address || 'Chưa cập nhật địa chỉ'}</span>
                        </div>
                        {c.locationNote && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 pl-5">
                            Ghi chú vị trí: {c.locationNote}
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
                          {formatVnd(spent)}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                          {ordList.length} đơn hàng
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                      <div className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                        {hasGps
                          ? `GPS: ${c.lat!.toFixed(5)}, ${c.lng!.toFixed(5)}`
                          : 'Chưa ghim tọa độ GPS'}
                      </div>

                      <div
                        className="flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-sky-800 dark:text-cyan-200 font-semibold transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Sửa &amp; Vị trí</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPasswordTarget(c);
                            setResetPasswordInput('');
                            setPasswordError(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-amber-700 dark:text-amber-300 font-semibold transition-colors cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>Đổi MK</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomer(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-600 text-rose-700 dark:text-rose-300 hover:text-white font-semibold transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Customer Location Map & Detail Panel */}
        <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
          {!selectedCustomer ? (
            <div className="py-12 text-center space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <Compass className="w-9 h-9 text-slate-600 mx-auto" />
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                Chọn một khách hàng để xem vị trí trên bản đồ &amp; lịch sử đơn
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                    {selectedCustomer.fullName}
                  </h3>
                  <div className="text-xs text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-2 mt-0.5">
                    <span className="inline-flex items-center gap-1 font-mono text-sky-700 dark:text-cyan-300 tabular-nums">
                      <Phone className="w-3.5 h-3.5" />
                      {selectedCustomer.phone || selectedCustomer.username}
                    </span>
                    {selectedDistanceKm !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                          Cách quán ~{selectedDistanceKm.toFixed(2)} km
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleQuickGeocodeSelected(selectedCustomer)}
                    disabled={isQuickGeocoding}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                  >
                    {isQuickGeocoding ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 dark:text-cyan-400" />
                    ) : (
                      <Navigation className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                    )}
                    <span>Định vị lại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(selectedCustomer)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Chỉnh sửa</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div>
                  <span className="text-slate-600 dark:text-slate-400">Địa chỉ: </span>
                  <span className="text-slate-900 dark:text-white font-medium">
                    {selectedCustomer.address || 'Chưa cập nhật'}
                  </span>
                </div>
                {selectedCustomer.locationNote && (
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Ghi chú vị trí: </span>
                    <span className="text-amber-800 dark:text-amber-200">{selectedCustomer.locationNote}</span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                  <span className="font-mono tabular-nums">
                    {selectedHasGps
                      ? `Tọa độ: ${selectedCustomer.lat!.toFixed(6)}, ${selectedCustomer.lng!.toFixed(6)}`
                      : 'Chưa có tọa độ GPS'}
                  </span>
                  {selectedHasGps && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${selectedCustomer.lat},${selectedCustomer.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sky-700 dark:text-cyan-300 hover:text-cyan-200 font-semibold"
                    >
                      <span>Mở Google Maps</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              <CustomerLocationMapPicker
                lat={selectedCustomer.lat}
                lng={selectedCustomer.lng}
                storeLat={storeLocation.lat}
                storeLng={storeLocation.lng}
                storeName={storeLocation.storeName}
                customerLabel={selectedCustomer.fullName}
                readOnly={true}
                heightClass="h-60"
              />

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                  <span className="inline-flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4 text-amber-400" />
                    <span>Lịch sử đơn hàng ({selectedCustomerOrders.length})</span>
                  </span>
                </div>

                {selectedCustomerOrders.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    Khách hàng này chưa phát sinh đơn hàng nào.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                    {selectedCustomerOrders.slice(0, 8).map((ord) => (
                      <div
                        key={ord.id}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/75 border border-slate-200 dark:border-slate-800 text-[11px] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {ord.orderNumber} · {ord.tableName}
                          </span>
                          <span className="font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                            {formatVnd(ord.total)}
                          </span>
                        </div>
                        <div className="text-slate-600 dark:text-slate-400 truncate">
                          {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                        </div>
                        <div className="text-slate-500 text-[10px]">{ord.createdAt}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      {editorMode && (
        <div
          className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditorMode(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-[#0b1324] border border-amber-500/40 shadow-2xl overflow-hidden text-xs max-h-[92dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400" />
                <span>
                  {editorMode === 'create'
                    ? 'Thêm Khách Hàng Mới'
                    : 'Chỉnh Sửa Thông Tin & Vị Trí Khách Hàng'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setEditorMode(null)}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveCustomer}
              className="p-5 space-y-3.5 overflow-y-auto custom-scrollbar"
            >
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/75 border border-rose-500/45 text-rose-800 dark:text-rose-200 font-medium">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Họ và tên khách hàng *
                  </label>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="VD: Nguyễn Minh Tâm"
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-amber-400 px-3 py-2 text-slate-900 dark:text-white focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Số điện thoại *
                  </label>
                  <input
                    type="tel"
                    value={draftPhone}
                    onChange={(e) => setDraftPhone(e.target.value)}
                    placeholder="VD: 0912345678"
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-amber-400 px-3 py-2 text-slate-900 dark:text-white font-mono focus:outline-none"
                    required
                  />
                </div>
              </div>

              {editorMode === 'create' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mật khẩu đăng nhập cho khách *
                  </label>
                  <input
                    type="text"
                    value={draftPassword}
                    onChange={(e) => setDraftPassword(e.target.value)}
                    placeholder="Tối thiểu 4 ký tự"
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-amber-400 px-3 py-2 text-slate-900 dark:text-white focus:outline-none"
                    required
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Địa chỉ giao hàng *
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleGeocodeDraftAddress()}
                    disabled={isGeocoding}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 dark:text-cyan-300 hover:text-cyan-200 cursor-pointer disabled:opacity-50"
                  >
                    {isGeocoding ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Search className="w-3 h-3" />
                    )}
                    <span>Tìm tọa độ từ địa chỉ</span>
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={draftAddress}
                  onChange={(e) => setDraftAddress(e.target.value)}
                  placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-amber-400 px-3 py-2 text-slate-900 dark:text-white focus:outline-none resize-none"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ghi chú vị trí (tùy chọn)
                </label>
                <input
                  type="text"
                  value={draftLocationNote}
                  onChange={(e) => setDraftLocationNote(e.target.value)}
                  placeholder="VD: Cổng bảo vệ khu B, hẻm đối diện..."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-amber-400 px-3 py-2 text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-sky-700 dark:text-cyan-300 tabular-nums">
                    {typeof draftLat === 'number' && typeof draftLng === 'number'
                      ? `Tọa độ ghim: ${draftLat.toFixed(6)}, ${draftLng.toFixed(6)}`
                      : 'Chưa có tọa độ (tự định vị khi lưu hoặc chạm bản đồ)'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCaptureDraftGps}
                    disabled={isLocating}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-800 dark:text-emerald-200 font-bold text-[11px] cursor-pointer disabled:opacity-50"
                  >
                    {isLocating ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Navigation className="w-3 h-3" />
                    )}
                    <span>Lấy GPS hiện tại</span>
                  </button>
                </div>

                <CustomerLocationMapPicker
                  lat={draftLat}
                  lng={draftLng}
                  storeLat={storeLocation.lat}
                  storeLng={storeLocation.lng}
                  storeName={storeLocation.storeName}
                  customerLabel={draftName.trim() || 'Khách hàng'}
                  heightClass="h-48"
                  onChangeLocation={(nextLat, nextLng) => {
                    setDraftLat(nextLat);
                    setDraftLng(nextLng);
                  }}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditorMode(null)}
                  className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>{editorMode === 'create' ? 'Tạo Khách Hàng' : 'Lưu Thay Đổi'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Customer Password Modal */}
      {passwordTarget && (
        <div
          className="fixed inset-0 z-[135] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPasswordTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#0b1324] border border-amber-500/40 shadow-2xl overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Đổi Mật Khẩu · {passwordTarget.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="p-1 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveResetPassword} className="p-5 space-y-3">
              {passwordError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/75 border border-rose-500/45 text-rose-800 dark:text-rose-200">
                  {passwordError}
                </div>
              )}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mật khẩu mới (tối thiểu 4 ký tự) *
                </label>
                <input
                  type="text"
                  value={resetPasswordInput}
                  onChange={(e) => setResetPasswordInput(e.target.value)}
                  placeholder="Nhập mật khẩu mới cho khách hàng"
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-amber-400 px-3 py-2 text-slate-900 dark:text-white focus:outline-none"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordTarget(null)}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSavingPassword}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold cursor-pointer"
                >
                  {isSavingPassword ? 'Đang lưu...' : 'Xác Nhận Đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
