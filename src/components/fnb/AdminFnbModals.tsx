import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Plus,
  UtensilsCrossed,
  Coffee,
  Landmark,
  CheckCircle2,
  Search,
  Minus,
  Image as ImageIcon,
  Upload,
  FolderPlus,
  Trash2,
  Link2,
  UserCog,
  Sparkles,
  RotateCcw,
  Share2,
  Gift,
} from 'lucide-react';
import {
  FnbOrderItem,
  FnbTableRecord,
  FnbTableZone,
  MenuCategory,
  MenuCategoryRecord,
  MenuItemRecord,
  ShareDiscountConfig,
  StaffRecord,
  TableStaffAssignmentMap,
} from '../../types';
import { normalizeShareDiscountConfig } from '../../lib/shareDiscount';
import {
  BANK_DIRECTORY,
  buildVietQrPayload,
  FnbBankConfig,
  normalizeFnbBankConfig,
} from '../../lib/vietQr';
import {
  compressMenuImageFile,
  createMenuCategoryId,
  DEFAULT_MENU_CATEGORIES,
  FNB_PRESET_IMAGES,
  isMenuItemSoldOut,
  sanitizeMenuImageUrl,
} from '../../data/fnbData';

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

interface AdminAddTableModalProps {
  isOpen: boolean;
  existingCount: number;
  staffList: StaffRecord[];
  onClose: () => void;
  onSave: (table: FnbTableRecord) => void;
}

export const AdminAddTableModal: React.FC<AdminAddTableModalProps> = ({
  isOpen,
  existingCount,
  staffList,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [zone, setZone] = useState<FnbTableZone>('SÂN VƯỜN');
  const [seats, setSeats] = useState<number>(4);
  const [assignedStaffId, setAssignedStaffId] = useState<string>('');

  const wasOpenRef = React.useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setName(`Bàn ${String(existingCount + 1).padStart(2, '0')}`);
      setZone('SÂN VƯỜN');
      setSeats(4);
      setAssignedStaffId('');
    }
  }, [isOpen, existingCount]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    const assignedStaff = staffList.find((s) => s.employeeId === assignedStaffId);
    onSave({
      id: `TBL-${Date.now().toString(36).toUpperCase()}`,
      name: cleanName,
      zone,
      seats: zone === 'MANG VỀ' ? 0 : Math.max(1, Number(seats) || 4),
      status: 'AVAILABLE',
      createdByAdmin: true,
      assignedStaffId: assignedStaff?.employeeId,
      assignedStaffName: assignedStaff?.fullName,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#0b1324] border border-amber-500/40 shadow-2xl overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <UtensilsCrossed className="w-4 h-4 text-amber-400" />
            <span>Thêm Bàn Mới (Admin)</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tên bàn / Số bàn *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Bàn VIP 01, Bàn Sân Thượng 02..."
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Khu vực
              </label>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value as FnbTableZone)}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
              >
                <option value="SÂN VƯỜN">SÂN VƯỜN</option>
                <option value="MÁY LẠNH">MÁY LẠNH</option>
                <option value="QUẦY BAR">QUẦY BAR</option>
                <option value="MANG VỀ">MANG VỀ</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Số chỗ ngồi
              </label>
              <input
                type="number"
                min={1}
                max={30}
                disabled={zone === 'MANG VỀ'}
                value={zone === 'MANG VỀ' ? 0 : seats}
                onChange={(e) => setSeats(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white disabled:opacity-50 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nhân viên phụ trách bàn (tùy chọn)
            </label>
            <select
              value={assignedStaffId}
              onChange={(e) => setAssignedStaffId(e.target.value)}
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
            >
              <option value="">-- Khách vãng lai / Tự do --</option>
              {staffList.map((s) => (
                <option key={s.employeeId} value={s.employeeId}>
                  {s.fullName} ({s.employeeId})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm Bàn</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface MenuImagePickerProps {
  value?: string;
  onChange: (nextUrl?: string) => void;
}

export const MenuImagePicker: React.FC<MenuImagePickerProps> = ({ value, onChange }) => {
  const [urlDraft, setUrlDraft] = useState(value || '');
  const [uploading, setUploading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const nextVal = value || '';
    setUrlDraft((prev) => (prev === nextVal ? prev : nextVal));
    setImgError(null);
  }, [value]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImgError(null);
    setUploading(true);
    try {
      const compressed = await compressMenuImageFile(file);
      onChange(compressed);
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Không thể tải ảnh lên.');
    } finally {
      setUploading(false);
    }
  };

  const handleApplyUrl = (nextRaw: string) => {
    setUrlDraft(nextRaw);
    setImgError(null);
    const trimmed = nextRaw.trim();
    if (!trimmed) {
      onChange(undefined);
      return;
    }
    const safe = sanitizeMenuImageUrl(trimmed);
    if (safe) {
      onChange(safe);
    }
  };

  const safePreview = sanitizeMenuImageUrl(value);

  return (
    <div className="rounded-xl bg-slate-50 dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
          <span>Ảnh minh họa món ăn / đồ uống</span>
        </span>
        {safePreview && (
          <button
            type="button"
            onClick={() => {
              setUrlDraft('');
              onChange(undefined);
            }}
            className="text-[11px] text-rose-600 dark:text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
          >
            Xóa ảnh
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-start">
        <div className="w-full sm:w-28 h-24 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex items-center justify-center shrink-0">
          {safePreview ? (
            <img
              src={safePreview}
              alt="Ảnh minh họa món"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center gap-1 text-slate-500 text-[10px]">
              <ImageIcon className="w-5 h-5" />
              <span>Chưa có ảnh</span>
            </div>
          )}
        </div>

        <div className="flex-1 w-full space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-sky-800 dark:text-cyan-200 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Đang xử lý ảnh...' : 'Tải ảnh từ máy'}</span>
            </button>
            <span className="text-[10px] text-slate-500">Hỗ trợ JPG, PNG, WebP (tự nén nhẹ)</span>
          </div>

          <div className="relative flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus-within:border-cyan-400 rounded-lg">
            <Link2 className="w-3.5 h-3.5 text-slate-500 ml-2.5 shrink-0" />
            <input
              type="text"
              value={urlDraft.startsWith('data:image/') ? '' : urlDraft}
              onChange={(e) => handleApplyUrl(e.target.value)}
              placeholder={
                urlDraft.startsWith('data:image/')
                  ? 'Đã chọn ảnh tải lên từ máy (hoặc dán link ảnh khác)'
                  : 'Hoặc dán đường dẫn URL ảnh (https://...)'
              }
              className="w-full bg-transparent px-2.5 py-1.5 text-[11px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] text-slate-500 mr-0.5">Ảnh mẫu:</span>
            {FNB_PRESET_IMAGES.map((preset) => {
              const active = value === preset.url;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setUrlDraft(preset.url);
                    setImgError(null);
                    onChange(preset.url);
                  }}
                  className={`inline-flex items-center gap-1 pr-2 pl-0.5 py-0.5 rounded-lg border text-[10px] font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-amber-800 dark:text-amber-200'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded object-cover"
                  />
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {imgError && (
        <div className="text-[11px] text-rose-700 dark:text-rose-300 font-medium">{imgError}</div>
      )}
    </div>
  );
};

interface AdminManageCategoriesModalProps {
  isOpen: boolean;
  categories: MenuCategoryRecord[];
  onClose: () => void;
  onAddCategory: (category: MenuCategoryRecord) => void;
  onDeleteCategory?: (categoryId: string) => void;
}

export const AdminManageCategoriesModal: React.FC<AdminManageCategoriesModalProps> = ({
  isOpen,
  categories,
  onClose,
  onAddCategory,
  onDeleteCategory,
}) => {
  const [name, setName] = useState('');
  const [supportsDrinkOptions, setSupportsDrinkOptions] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const wasOpenRef = React.useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setName('');
      setSupportsDrinkOptions(true);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError('Vui lòng nhập tên nhóm món (tối thiểu 2 ký tự).');
      return;
    }
    const exists = categories.some(
      (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (exists) {
      setError('Nhóm món này đã tồn tại trong thực đơn.');
      return;
    }
    onAddCategory({
      id: createMenuCategoryId(cleanName),
      name: cleanName,
      supportsDrinkOptions,
      createdByAdmin: true,
    });
    setName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#0b1324] border border-amber-500/40 shadow-2xl overflow-hidden text-xs max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-amber-400" />
            <span>Quản Lý Nhóm Món Thực Đơn (Admin)</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar">
          <form onSubmit={handleCreate} className="space-y-3 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="font-bold text-amber-700 dark:text-amber-300 text-[11px] uppercase tracking-wider">
              Tạo nhóm món mới
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tên nhóm món *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Sinh Tố & Nước Ép, Đá Xay, Ăn Vặt..."
                className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
                required
              />
            </div>

            <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={supportsDrinkOptions}
                onChange={(e) => setSupportsDrinkOptions(e.target.checked)}
                className="accent-cyan-500"
              />
              <span>Mặc định bật chọn Size (S/M/L), % Đường &amp; Đá</span>
            </label>

            {error && <div className="text-[11px] text-rose-700 dark:text-rose-300 font-medium">{error}</div>}

            <button
              type="submit"
              className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm Nhóm Món</span>
            </button>
          </form>

          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
              Danh sách nhóm món hiện có ({categories.length})
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto custom-scrollbar pr-1">
              {categories.map((cat) => {
                const isCustom =
                  cat.createdByAdmin ||
                  !DEFAULT_MENU_CATEGORIES.some((d) => d.id === cat.id);
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">{cat.name}</div>
                      <div className="text-[10px] text-slate-600 dark:text-slate-400">
                        {cat.supportsDrinkOptions ? 'Có Size/Đường/Đá' : 'Món ăn / Bánh'} ·{' '}
                        {isCustom ? 'Admin tạo' : 'Mặc định'}
                      </div>
                    </div>
                    {isCustom && onDeleteCategory && (
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat.id)}
                        className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-rose-100 dark:hover:bg-rose-950 text-slate-600 dark:text-slate-400 hover:text-rose-300 cursor-pointer shrink-0"
                        title="Xóa nhóm món tùy chỉnh"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface AdminAddMenuItemModalProps {
  isOpen: boolean;
  existingMenuCount: number;
  menuCategories?: MenuCategoryRecord[];
  onAddMenuCategory?: (category: MenuCategoryRecord) => void;
  onClose: () => void;
  onSave: (item: MenuItemRecord) => void;
}

export const AdminAddMenuItemModal: React.FC<AdminAddMenuItemModalProps> = ({
  isOpen,
  existingMenuCount,
  menuCategories,
  onAddMenuCategory,
  onClose,
  onSave,
}) => {
  const categories =
    menuCategories && menuCategories.length > 0 ? menuCategories : DEFAULT_MENU_CATEGORIES;

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MenuCategory>(categories[0]?.id || 'COFFEE');
  const [price, setPrice] = useState<number>(45000);
  const [stockQuantity, setStockQuantity] = useState<number>(25);
  const [prepMinutes, setPrepMinutes] = useState<number>(5);
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [supportsDrinkOptions, setSupportsDrinkOptions] = useState<boolean>(true);
  const [isSignature, setIsSignature] = useState<boolean>(false);

  // Inline create new category state
  const [showNewCatForm, setShowNewCatForm] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIsDrink, setNewCatIsDrink] = useState(true);

  const wasOpenRef = React.useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setCode(`MON-${String(existingMenuCount + 1).padStart(3, '0')}`);
      setName('');
      setCategory(categories[0]?.id || 'COFFEE');
      setPrice(45000);
      setStockQuantity(25);
      setPrepMinutes(5);
      setDescription('');
      setImageUrl(undefined);
      setSupportsDrinkOptions(Boolean(categories[0]?.supportsDrinkOptions ?? true));
      setIsSignature(false);
      setShowNewCatForm(false);
      setNewCatName('');
    }
  }, [isOpen, existingMenuCount, categories]);

  if (!isOpen) return null;

  const handleCategoryChange = (nextCategory: MenuCategory) => {
    setCategory(nextCategory);
    const matched = categories.find((c) => c.id === nextCategory);
    if (matched && typeof matched.supportsDrinkOptions === 'boolean') {
      setSupportsDrinkOptions(matched.supportsDrinkOptions);
    } else {
      setSupportsDrinkOptions(nextCategory === 'COFFEE' || nextCategory === 'TEA');
    }
  };

  const handleCreateInlineCategory = () => {
    const clean = newCatName.trim();
    if (!clean || !onAddMenuCategory) return;
    const existing = categories.find(
      (c) => c.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      handleCategoryChange(existing.id);
      setShowNewCatForm(false);
      setNewCatName('');
      return;
    }
    const created: MenuCategoryRecord = {
      id: createMenuCategoryId(clean),
      name: clean,
      supportsDrinkOptions: newCatIsDrink,
      createdByAdmin: true,
    };
    onAddMenuCategory(created);
    setCategory(created.id);
    setSupportsDrinkOptions(newCatIsDrink);
    setShowNewCatForm(false);
    setNewCatName('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || price <= 0) return;

    const cleanPrice = Math.round(price);
    const cleanStock = Math.max(0, Math.round(Number(stockQuantity) || 0));
    onSave({
      id: `menu-${Date.now().toString(36)}`,
      code: code.trim() || `MON-${existingMenuCount + 1}`,
      name: cleanName,
      category,
      price: cleanPrice,
      sizePrices: supportsDrinkOptions
        ? {
            S: Math.max(10000, cleanPrice - 6000),
            M: cleanPrice,
            L: cleanPrice + 10000,
          }
        : undefined,
      prepMinutes: Math.max(1, Number(prepMinutes) || 5),
      description: description.trim() || 'Món mới được bổ sung vào thực đơn quán.',
      imageUrl: sanitizeMenuImageUrl(imageUrl),
      supportsDrinkOptions,
      isSignature,
      stockQuantity: cleanStock,
      soldQuantity: 0,
      isAvailable: cleanStock > 0,
      createdAt: Date.now(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#0b1324] border border-cyan-500/40 shadow-2xl overflow-hidden text-xs max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Coffee className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <span>Thêm Món Mới Vào Thực Đơn (Admin)</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto custom-scrollbar">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mã món
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tên món / Đồ uống *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Matcha Latte Kem Muối, Cơm Tấm Sườn Bì..."
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Nhóm món
                </label>
                {onAddMenuCategory && (
                  <button
                    type="button"
                    onClick={() => setShowNewCatForm((v) => !v)}
                    className="text-[10px] font-bold text-amber-700 dark:text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    + Nhóm mới
                  </button>
                )}
              </div>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as MenuCategory)}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Đơn giá (VNĐ) *
              </label>
              <input
                type="number"
                min={1000}
                step={1000}
                value={price}
                onChange={(e) => setPrice(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 font-mono font-bold text-amber-700 dark:text-amber-300 focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Số lượng bán *
              </label>
              <input
                type="number"
                min={0}
                value={stockQuantity}
                onChange={(e) => setStockQuantity(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 font-mono font-bold text-emerald-700 dark:text-emerald-300 focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Thời gian (phút)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={prepMinutes}
                onChange={(e) => setPrepMinutes(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          {showNewCatForm && onAddMenuCategory && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 p-3 space-y-2">
              <div className="text-[11px] font-bold text-amber-800 dark:text-amber-200">
                Tạo nhanh nhóm món mới
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Tên nhóm (VD: Sinh Tố, Đá Xay, Ăn Vặt...)"
                  className="flex-1 min-w-[160px] rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
                />
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newCatIsDrink}
                    onChange={(e) => setNewCatIsDrink(e.target.checked)}
                    className="accent-cyan-500"
                  />
                  <span>Đồ uống</span>
                </label>
                <button
                  type="button"
                  onClick={handleCreateInlineCategory}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                >
                  Tạo nhóm
                </button>
              </div>
            </div>
          )}

          <MenuImagePicker value={imageUrl} onChange={setImageUrl} />

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Mô tả thành phần / hương vị
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả ngắn hiển thị trên Menu khách chọn món..."
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={supportsDrinkOptions}
                onChange={(e) => setSupportsDrinkOptions(e.target.checked)}
                className="accent-cyan-500"
              />
              <span>Hỗ trợ chọn Size (S/M/L), % Đường &amp; Đá</span>
            </label>
            <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isSignature}
                onChange={(e) => setIsSignature(e.target.checked)}
                className="accent-amber-500"
              />
              <span>Đánh dấu Món Đặc Trưng (Signature)</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow"
            >
              <Plus className="w-4 h-4" />
              <span>Lưu Vào Thực Đơn</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface AdminBankSettingsModalProps {
  isOpen: boolean;
  bankConfig: FnbBankConfig;
  onClose: () => void;
  onSave: (config: FnbBankConfig) => void;
}

export const AdminBankSettingsModal: React.FC<AdminBankSettingsModalProps> = ({
  isOpen,
  bankConfig,
  onClose,
  onSave,
}) => {
  const [selectedBin, setSelectedBin] = useState<string>(bankConfig.bankBin);
  const [isCustomBank, setIsCustomBank] = useState<boolean>(false);
  const [customBin, setCustomBin] = useState<string>(bankConfig.bankBin);
  const [bankShortName, setBankShortName] = useState<string>(bankConfig.bankShortName);
  const [accountNumber, setAccountNumber] = useState<string>(bankConfig.accountNumber);
  const [accountName, setAccountName] = useState<string>(bankConfig.accountName);
  const [previewQr, setPreviewQr] = useState<string>('');

  const wasOpenRef = React.useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      const inDir = BANK_DIRECTORY.some((b) => b.bin === bankConfig.bankBin);
      setIsCustomBank(!inDir);
      setSelectedBin(inDir ? bankConfig.bankBin : 'CUSTOM');
      setCustomBin(bankConfig.bankBin);
      setBankShortName(bankConfig.bankShortName);
      setAccountNumber(bankConfig.accountNumber);
      setAccountName(bankConfig.accountName);
    }
  }, [isOpen, bankConfig]);

  const activeBin = isCustomBank ? customBin.replace(/\D/g, '') || '970422' : selectedBin;

  const previewPayload = useMemo(
    () =>
      buildVietQrPayload({
        bankBin: activeBin,
        accountNumber,
        amount: 50000,
        memo: 'TEST VIETQR',
      }),
    [activeBin, accountNumber]
  );

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    QRCode.toDataURL(previewPayload, {
      width: 180,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setPreviewQr(url);
      })
      .catch(() => {
        if (active) setPreviewQr('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, previewPayload]);

  if (!isOpen) return null;

  const handleSelectBankChange = (val: string) => {
    if (val === 'CUSTOM') {
      setIsCustomBank(true);
      setSelectedBin('CUSTOM');
      return;
    }
    setIsCustomBank(false);
    setSelectedBin(val);
    const found = BANK_DIRECTORY.find((b) => b.bin === val);
    if (found) {
      setBankShortName(found.shortName);
      setCustomBin(found.bin);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeFnbBankConfig({
      bankBin: activeBin,
      bankShortName,
      accountNumber,
      accountName,
    });
    onSave(normalized);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#0b1324] border border-emerald-500/40 shadow-2xl overflow-hidden text-xs max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Landmark className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Cấu Hình Tài Khoản Ngân Hàng Nhận VietQR (Admin)</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto custom-scrollbar space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
            <div className="sm:col-span-7 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ngân hàng nhận tiền *
                </label>
                <select
                  value={isCustomBank ? 'CUSTOM' : selectedBin}
                  onChange={(e) => handleSelectBankChange(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-400"
                >
                  {BANK_DIRECTORY.map((b) => (
                    <option key={b.bin} value={b.bin}>
                      {b.shortName} - {b.name} ({b.bin})
                    </option>
                  ))}
                  <option value="CUSTOM">Ngân hàng khác (tự nhập tên &amp; mã BIN)</option>
                </select>
              </div>

              {isCustomBank && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tên viết tắt ngân hàng *
                    </label>
                    <input
                      type="text"
                      value={bankShortName}
                      onChange={(e) => setBankShortName(e.target.value)}
                      placeholder="VD: TPBank, VIB..."
                      className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-400"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Mã BIN NAPAS (6 số) *
                    </label>
                    <input
                      type="text"
                      value={customBin}
                      onChange={(e) => setCustomBin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                      placeholder="VD: 970423"
                      className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white focus:outline-none focus:border-emerald-400"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Số tài khoản ngân hàng *
                </label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value.replace(/\s+/g, ''))}
                  placeholder="Nhập số tài khoản nhận thanh toán..."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-sm font-mono font-bold text-sky-700 dark:text-cyan-300 focus:outline-none focus:border-emerald-400"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tên chủ tài khoản (IN HOA KHÔNG DẤU) *
                </label>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value.toUpperCase())}
                  placeholder="VD: NGUYEN VAN A hoặc LA VA CA PHE"
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-400"
                  required
                />
              </div>
            </div>

            <div className="sm:col-span-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 flex flex-col items-center text-center space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300 font-bold">
                Xem Trước Mã VietQR
              </div>
              <div className="p-2 rounded-xl bg-white border-2 border-emerald-400/50">
                {previewQr ? (
                  <img src={previewQr} alt="VietQR Preview" className="w-36 h-36 object-contain" />
                ) : (
                  <div className="w-36 h-36 flex items-center justify-center text-slate-500">
                    ...
                  </div>
                )}
              </div>
              <div className="text-[11px] font-bold text-slate-900 dark:text-white">{bankShortName}</div>
              <div className="text-[11px] font-mono text-sky-700 dark:text-cyan-300">{accountNumber || '---'}</div>
              <div className="text-[10px] text-slate-600 dark:text-slate-400">{accountName || '---'}</div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Lưu Thông Tin Ngân Hàng</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface AdminAddItemToTableModalProps {
  isOpen: boolean;
  tableName: string;
  menuItems: MenuItemRecord[];
  menuCategories?: MenuCategoryRecord[];
  onClose: () => void;
  onAddItem: (item: FnbOrderItem) => void;
}

export const AdminAddItemToTableModal: React.FC<AdminAddItemToTableModalProps> = ({
  isOpen,
  tableName,
  menuItems,
  menuCategories,
  onClose,
  onAddItem,
}) => {
  const categories =
    menuCategories && menuCategories.length > 0 ? menuCategories : DEFAULT_MENU_CATEGORIES;
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'ALL' | MenuCategory>('ALL');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [sizes, setSizes] = useState<Record<string, 'S' | 'M' | 'L'>>({});
  const [addedToast, setAddedToast] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSearch('');
    setCatFilter('ALL');
    setQuantities({});
    setSizes({});
    setAddedToast(null);
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (catFilter !== 'ALL' && item.category !== catFilter) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q);
    });
  }, [menuItems, catFilter, search]);

  if (!isOpen) return null;

  const handleQuickAdd = (item: MenuItemRecord) => {
    if (isMenuItemSoldOut(item)) {
      setAddedToast(`Món "${item.name}" hiện tại đã bán hết, vui lòng chọn món khác!`);
      window.setTimeout(() => setAddedToast(null), 2800);
      return;
    }
    const maxQty =
      typeof item.stockQuantity === 'number' ? Math.max(1, item.stockQuantity) : 99;
    const qty = Math.min(maxQty, quantities[item.id] || 1);
    const size = item.supportsDrinkOptions ? sizes[item.id] || 'M' : undefined;
    const unitPrice =
      size && item.sizePrices?.[size] ? item.sizePrices[size]! : item.price;
    onAddItem({
      id: `adm-item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      menuItemId: item.id,
      name: item.name,
      category: item.category,
      unitPrice,
      quantity: qty,
      size,
    });
    setAddedToast(`Đã thêm ${qty}x ${item.name} vào ${tableName}`);
    window.setTimeout(() => setAddedToast(null), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#0b1324] border border-amber-500/40 shadow-2xl overflow-hidden text-xs max-h-[88dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-amber-400" />
              <span>Thêm Món Vào {tableName}</span>
            </h3>
            {addedToast && (
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">{addedToast}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 shrink-0 bg-slate-50 dark:bg-slate-950/60">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên món, mã món..."
              className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 pl-8 pr-3 py-1.5 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'ALL', label: 'Tất cả' },
              ...categories.map((c) => ({ id: c.id, label: c.name })),
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCatFilter(cat.id)}
                className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                  catFilter === cat.id
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 overflow-y-auto custom-scrollbar space-y-2 flex-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-slate-500">Không có món phù hợp.</div>
          ) : (
            filtered.map((item) => {
              const soldOut = isMenuItemSoldOut(item);
              const maxQty =
                typeof item.stockQuantity === 'number' ? item.stockQuantity : undefined;
              const qty = Math.min(maxQty ?? 99, quantities[item.id] || 1);
              const size = item.supportsDrinkOptions ? sizes[item.id] || 'M' : undefined;
              const price =
                size && item.sizePrices?.[size] ? item.sizePrices[size]! : item.price;

              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                    soldOut
                      ? 'bg-slate-50 dark:bg-slate-950/45 border-rose-500/25 opacity-75'
                      : 'bg-slate-50 dark:bg-slate-950/90 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                      <span className="truncate">{item.name}</span>
                      <span className="text-[10px] font-mono text-slate-500">{item.code}</span>
                      {soldOut ? (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                          Đã bán hết
                        </span>
                      ) : typeof maxQty === 'number' ? (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono">
                          Còn {maxQty}
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[11px] font-mono font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                      {formatVnd(price)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!soldOut && item.supportsDrinkOptions && (
                      <div className="flex items-center gap-0.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-0.5">
                        {(['S', 'M', 'L'] as const).map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setSizes((p) => ({ ...p, [item.id]: sz }))}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                              (size || 'M') === sz
                                ? 'bg-cyan-500 text-slate-950'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    )}

                    {!soldOut && (
                      <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setQuantities((p) => ({
                              ...p,
                              [item.id]: Math.max(1, (p[item.id] || 1) - 1),
                            }))
                          }
                          className="w-6 h-6 rounded flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-center font-mono font-bold text-slate-900 dark:text-white">{qty}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setQuantities((p) => ({
                              ...p,
                              [item.id]: Math.min(maxQty ?? 99, (p[item.id] || 1) + 1),
                            }))
                          }
                          className="w-6 h-6 rounded flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleQuickAdd(item)}
                      className={`px-3 py-1.5 rounded-lg font-extrabold inline-flex items-center gap-1 cursor-pointer ${
                        soldOut
                          ? 'bg-rose-50 dark:bg-rose-950/70 border border-rose-500/40 text-rose-700 dark:text-rose-300'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{soldOut ? 'Hết món' : 'Thêm'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-bold cursor-pointer"
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  );
};

export interface DashboardTableSummary {
  tableId: string;
  tableName: string;
  zoneLabel: string;
  assignedStaffId?: string;
  assignedStaffName?: string;
  isCustomAdminTable?: boolean;
  isOccupied?: boolean;
}

interface AdminAssignTableStaffModalProps {
  isOpen: boolean;
  posTables: FnbTableRecord[];
  dashboardTables?: DashboardTableSummary[];
  staffList: StaffRecord[];
  defaultTab?: 'POS' | 'DASHBOARD';
  onClose: () => void;
  onSaveAssignments: (updates: TableStaffAssignmentMap) => void;
}

export const AdminAssignTableStaffModal: React.FC<AdminAssignTableStaffModalProps> = ({
  isOpen,
  posTables,
  dashboardTables = [],
  staffList,
  defaultTab = 'POS',
  onClose,
  onSaveAssignments,
}) => {
  const hasDashboardTab = dashboardTables.length > 0;
  const [activeTab, setActiveTab] = useState<'POS' | 'DASHBOARD'>(defaultTab);
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<'ALL' | FnbTableZone>('ALL');
  const [assignFilter, setAssignFilter] = useState<'ALL' | 'ASSIGNED' | 'UNASSIGNED'>('ALL');
  const [draftStaffIds, setDraftStaffIds] = useState<Record<string, string>>({});

  const wasOpenRef = React.useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setActiveTab(defaultTab === 'DASHBOARD' && hasDashboardTab ? 'DASHBOARD' : 'POS');
      setSearch('');
      setZoneFilter('ALL');
      setAssignFilter('ALL');

      const initial: Record<string, string> = {};
      posTables.forEach((t) => {
        initial[t.id] = t.assignedStaffId || '';
      });
      dashboardTables.forEach((d) => {
        if (!(d.tableId in initial)) {
          initial[d.tableId] = d.assignedStaffId || '';
        }
      });
      setDraftStaffIds(initial);
    }
  }, [isOpen, defaultTab, hasDashboardTab, posTables, dashboardTables]);

  const sortedStaff = useMemo(
    () =>
      [...staffList].sort((a, b) =>
        a.fullName.localeCompare(b.fullName, 'vi', { sensitivity: 'base' })
      ),
    [staffList]
  );

  const staffById = useMemo(() => {
    const map = new Map<string, StaffRecord>();
    staffList.forEach((s) => map.set(s.employeeId, s));
    return map;
  }, [staffList]);

  const currentRows = useMemo(() => {
    if (activeTab === 'DASHBOARD' && hasDashboardTab) {
      return dashboardTables.map((d) => ({
        id: d.tableId,
        name: d.tableName,
        subLabel: d.zoneLabel,
        zone: '' as string,
        statusLabel: d.isOccupied ? 'Đang phục vụ' : 'Trống · Chờ khách',
        isOccupied: Boolean(d.isOccupied),
        isServiceChannel: false,
      }));
    }
    return posTables.map((t) => ({
      id: t.id,
      name: t.name,
      subLabel: `${t.zone}${t.seats > 0 ? ` · ${t.seats} chỗ` : ' · Mang về / Giao'}`,
      zone: t.zone,
      statusLabel:
        t.status === 'OCCUPIED'
          ? 'Đang phục vụ'
          : t.status === 'PAYING'
          ? 'Chờ thanh toán'
          : t.status === 'RESERVED'
          ? 'Đã đặt trước'
          : 'Trống',
      isOccupied: t.status === 'OCCUPIED' || t.status === 'PAYING',
      isServiceChannel: t.id === 'DELIVERY' || t.id === 'TAKEAWAY',
    }));
  }, [activeTab, hasDashboardTab, dashboardTables, posTables]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return currentRows.filter((row) => {
      const assignedId = draftStaffIds[row.id] || '';
      const assignedStaff = assignedId ? staffById.get(assignedId) : undefined;
      if (activeTab === 'POS' && zoneFilter !== 'ALL' && row.zone !== zoneFilter) {
        return false;
      }
      if (assignFilter === 'ASSIGNED' && !assignedId) return false;
      if (assignFilter === 'UNASSIGNED' && assignedId) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.subLabel.toLowerCase().includes(q) ||
        row.id.toLowerCase().includes(q) ||
        (assignedStaff?.fullName || '').toLowerCase().includes(q) ||
        (assignedStaff?.employeeId || '').toLowerCase().includes(q)
      );
    });
  }, [currentRows, draftStaffIds, staffById, activeTab, zoneFilter, assignFilter, search]);

  if (!isOpen) return null;

  const assignedCount = currentRows.filter((r) => Boolean(draftStaffIds[r.id])).length;

  const handleSetRowStaff = (tableId: string, staffId: string) => {
    setDraftStaffIds((prev) => ({
      ...prev,
      [tableId]: staffId,
    }));
  };

  const handleAutoDistribute = () => {
    if (sortedStaff.length === 0) return;
    setDraftStaffIds((prev) => {
      const next = { ...prev };
      let cursor = 0;
      currentRows.forEach((row) => {
        if (row.isServiceChannel) return;
        const picked = sortedStaff[cursor % sortedStaff.length];
        next[row.id] = picked.employeeId;
        cursor += 1;
      });
      return next;
    });
  };

  const handleClearTabAssignments = () => {
    setDraftStaffIds((prev) => {
      const next = { ...prev };
      currentRows.forEach((row) => {
        next[row.id] = '';
      });
      return next;
    });
  };

  const handleSave = () => {
    const updates: TableStaffAssignmentMap = {};
    Object.entries(draftStaffIds).forEach(([tableId, staffId]) => {
      if (!staffId) {
        updates[tableId] = null;
      } else {
        const st = staffById.get(staffId);
        if (st) {
          updates[tableId] = {
            staffId: st.employeeId,
            staffName: st.fullName,
          };
        }
      }
    });
    onSaveAssignments(updates);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl bg-[#0b1324] border border-cyan-500/40 shadow-2xl overflow-hidden text-xs max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCog className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
              <span>Cấu Hình Nhân Viên Phụ Trách Theo Bàn (Admin)</span>
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Phân công nhân viên chịu trách nhiệm phục vụ và tính tiền cho từng bàn trong quán.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs + Filters */}
        <div className="p-3.5 sm:p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2.5 shrink-0">
          {hasDashboardTab && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('POS')}
                  className={`px-3 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer transition-colors ${
                    activeTab === 'POS'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Bàn Nhà Hàng &amp; Bar ({posTables.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('DASHBOARD')}
                  className={`px-3 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer transition-colors ${
                    activeTab === 'DASHBOARD'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Bàn Trang Chủ ({dashboardTables.length})
                </button>
              </div>

              <div className="text-[11px] font-mono text-sky-700 dark:text-cyan-300">
                Đã phân công: <strong>{assignedCount}</strong> / {currentRows.length} bàn
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên bàn, khu vực hoặc nhân viên..."
                className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 pl-8 pr-3 py-1.5 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleAutoDistribute}
                disabled={sortedStaff.length === 0}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500 hover:text-slate-950 disabled:opacity-40 border border-cyan-500/40 text-sky-800 dark:text-cyan-200 font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                title="Tự động chia đều nhân viên lần lượt cho các bàn"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Phân đều tự động</span>
              </button>
              <button
                type="button"
                onClick={handleClearTabAssignments}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-rose-100 dark:hover:bg-rose-950/60 border border-slate-300 dark:border-slate-700 hover:border-rose-500/40 text-slate-700 dark:text-slate-300 hover:text-rose-200 font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                title="Xóa toàn bộ phân công ở danh sách đang xem"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Xóa hết</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {activeTab === 'POS' ? (
              <div className="flex flex-wrap gap-1">
                {(['ALL', 'SÂN VƯỜN', 'MÁY LẠNH', 'QUẦY BAR', 'MANG VỀ'] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoneFilter(z)}
                    className={`px-2 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer ${
                      zoneFilter === z
                        ? 'bg-amber-500/20 border-amber-400 text-amber-800 dark:text-amber-200'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {z === 'ALL' ? 'Tất cả khu' : z}
                  </button>
                ))}
              </div>
            ) : (
              <span className="text-[11px] text-slate-600 dark:text-slate-400">
                Chọn nhân viên phụ trách cho từng thẻ bàn hiển thị trên Trang chủ
              </span>
            )}

            <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-0.5 text-[10.5px]">
              {(
                [
                  { id: 'ALL', label: 'Tất cả' },
                  { id: 'ASSIGNED', label: 'Đã phân công' },
                  { id: 'UNASSIGNED', label: 'Chưa phân công' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAssignFilter(f.id)}
                  className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                    assignFilter === f.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Table Assignment List */}
        <div className="p-3.5 sm:p-4 overflow-y-auto custom-scrollbar space-y-2 flex-1">
          {filteredRows.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              Không tìm thấy bàn nào phù hợp bộ lọc.
            </div>
          ) : (
            filteredRows.map((row) => {
              const selectedStaffId = draftStaffIds[row.id] || '';
              const selectedStaff = selectedStaffId ? staffById.get(selectedStaffId) : undefined;

              return (
                <div
                  key={row.id}
                  className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors ${
                    selectedStaff
                      ? 'bg-slate-50 dark:bg-slate-950/90 border-cyan-500/35'
                      : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-700 dark:text-amber-300 font-mono font-bold text-[11px]">
                        {row.name}
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400">{row.subLabel}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                          row.isOccupied
                            ? 'bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-300'
                            : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {row.statusLabel}
                      </span>
                    </div>
                    {selectedStaff ? (
                      <div className="text-[11px] text-sky-700 dark:text-cyan-300 mt-1">
                        Đang phụ trách: <strong>{selectedStaff.fullName}</strong> (
                        {selectedStaff.employeeId}
                        {selectedStaff.workUnit ? ` · ${selectedStaff.workUnit}` : ''})
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 mt-1">
                        Chưa phân công nhân viên phụ trách (tự do)
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 sm:w-72 shrink-0">
                    <select
                      value={selectedStaffId}
                      onChange={(e) => handleSetRowStaff(row.id, e.target.value)}
                      className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400 cursor-pointer"
                    >
                      <option value="">-- Chưa phân công (Tự do) --</option>
                      {sortedStaff.map((s) => (
                        <option key={s.employeeId} value={s.employeeId}>
                          {s.fullName} ({s.employeeId})
                          {s.workUnit ? ` · ${s.workUnit}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] text-slate-600 dark:text-slate-400">
            Đã phân công <strong className="text-sky-700 dark:text-cyan-300">{assignedCount}</strong> /{' '}
            {currentRows.length} bàn
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Lưu Cấu Hình</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface AdminShareDiscountModalProps {
  isOpen: boolean;
  config: ShareDiscountConfig;
  onClose: () => void;
  onSave: (config: ShareDiscountConfig) => void;
}

export const AdminShareDiscountModal: React.FC<AdminShareDiscountModalProps> = ({
  isOpen,
  config,
  onClose,
  onSave,
}) => {
  const [enabled, setEnabled] = useState<boolean>(config.enabled);
  const [discountInput, setDiscountInput] = useState<string>(String(config.discountPerShare));
  const [maxSharesInput, setMaxSharesInput] = useState<string>(String(config.maxSharesPerOrder));
  const [promoTitle, setPromoTitle] = useState<string>(config.promoTitle || '');
  const [shareMessage, setShareMessage] = useState<string>(config.shareMessage || '');

  const wasOpenRef = React.useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setEnabled(config.enabled);
      setDiscountInput(String(config.discountPerShare));
      setMaxSharesInput(String(config.maxSharesPerOrder));
      setPromoTitle(config.promoTitle || 'Chia sẻ trang QUỲNH TEA lên Mạng Xã Hội');
      setShareMessage(
        config.shareMessage ||
          'Đồ uống ngon & không gian cực chill tại QUỲNH TEA! Đặt món ngay để nhận ưu đãi giảm giá trực tiếp vào hóa đơn.'
      );
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const parsedDiscount = Math.max(0, Number(discountInput.replace(/\D/g, '')) || 0);
  const parsedMaxShares = Math.max(
    0,
    Math.min(20, Math.floor(Number(maxSharesInput.replace(/\D/g, '')) || 0))
  );
  const maxTotalPreview =
    parsedMaxShares > 0 ? parsedDiscount * parsedMaxShares : parsedDiscount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeShareDiscountConfig({
      enabled,
      discountPerShare: parsedDiscount,
      maxSharesPerOrder: parsedMaxShares,
      promoTitle,
      shareMessage,
    });
    onSave(normalized);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#0b1324] border border-pink-500/40 shadow-2xl overflow-hidden text-xs max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Share2 className="w-4 h-4 text-pink-400" />
            <span>Cấu Hình Chia Sẻ Trang Giảm Giá Đơn (Admin)</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-4">
          {/* Enable/Disable Switch */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Gift className="w-4 h-4 text-pink-400" />
                <span>Bật ưu đãi chia sẻ trang lên mạng xã hội</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                Mỗi lần khách chia sẻ lên Facebook, Zalo, Threads, Telegram sẽ được trừ tiền trực tiếp vào hóa đơn.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEnabled((prev) => !prev)}
              className={`px-3.5 py-1.5 rounded-full font-extrabold text-[11px] transition-colors cursor-pointer shrink-0 border ${
                enabled
                  ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {enabled ? 'ĐANG BẬT' : 'ĐANG TẮT'}
            </button>
          </div>

          {/* Discount Amount Per Share */}
          <div className="space-y-2">
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              Số tiền giảm mỗi lần chia sẻ lên mạng xã hội (VNĐ) *
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value.replace(/\D/g, ''))}
              placeholder="VD: 10000"
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-pink-500/40 px-3.5 py-2.5 text-base font-mono font-extrabold text-amber-700 dark:text-amber-300 focus:outline-none focus:border-pink-400"
              required
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-slate-600 dark:text-slate-400 mr-1">Chọn nhanh:</span>
              {[5000, 10000, 15000, 20000, 30000, 50000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setDiscountInput(String(amt))}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold cursor-pointer ${
                    parsedDiscount === amt
                      ? 'bg-pink-500/20 border-pink-400 text-pink-800 dark:text-pink-200'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  -{formatVnd(amt)}
                </button>
              ))}
            </div>
          </div>

          {/* Max Shares Per Order */}
          <div className="space-y-2">
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              Số lượt chia sẻ được giảm tối đa trên mỗi đơn (0 = Không giới hạn)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={maxSharesInput}
              onChange={(e) => setMaxSharesInput(e.target.value.replace(/\D/g, '').slice(0, 2))}
              placeholder="VD: 3"
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-sm font-mono font-bold text-sky-700 dark:text-cyan-300 focus:outline-none focus:border-cyan-400"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { val: 1, label: '1 lần / đơn' },
                { val: 2, label: '2 lần / đơn' },
                { val: 3, label: '3 lần / đơn' },
                { val: 5, label: '5 lần / đơn' },
                { val: 0, label: 'Không giới hạn' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setMaxSharesInput(String(opt.val))}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    parsedMaxShares === opt.val
                      ? 'bg-cyan-500/20 border-cyan-400 text-sky-800 dark:text-cyan-200'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Title & Message */}
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tiêu đề hiển thị cho khách
              </label>
              <input
                type="text"
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
                placeholder="VD: Chia sẻ trang QUỲNH TEA lên Mạng Xã Hội"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-pink-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nội dung đính kèm khi khách chia sẻ link quán
              </label>
              <textarea
                rows={2}
                value={shareMessage}
                onChange={(e) => setShareMessage(e.target.value)}
                placeholder="Nội dung giới thiệu quán khi khách bấm chia sẻ..."
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-pink-400 resize-none"
              />
            </div>
          </div>

          {/* Live Customer Preview */}
          <div className="rounded-xl bg-gradient-to-r from-pink-950/50 via-slate-900 to-amber-950/40 border border-pink-500/35 p-3.5 space-y-1">
            <div className="text-[10px] uppercase tracking-wider font-extrabold text-pink-700 dark:text-pink-300">
              Xem trước trên Menu &amp; Hóa đơn khách hàng
            </div>
            {enabled && parsedDiscount > 0 ? (
              <div className="text-xs text-slate-900 dark:text-slate-100 leading-relaxed">
                <strong>{promoTitle || 'Chia sẻ trang lên Mạng Xã Hội'}</strong>: Mỗi lần chia sẻ giảm{' '}
                <strong className="text-amber-700 dark:text-amber-300">-{formatVnd(parsedDiscount)}</strong> trực tiếp vào hóa đơn
                {parsedMaxShares > 0
                  ? ` (Tối đa ${parsedMaxShares} lần/đơn · Giảm tới ${formatVnd(maxTotalPreview)}).`
                  : ' (Không giới hạn số lượt chia sẻ).'}
              </div>
            ) : (
              <div className="text-xs text-slate-600 dark:text-slate-400 italic">
                Chương trình giảm giá khi chia sẻ hiện đang tắt hoặc mức giảm = 0đ.
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-amber-500 hover:from-pink-400 hover:to-amber-400 text-slate-950 font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Lưu Cấu Hình Giảm Giá</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

