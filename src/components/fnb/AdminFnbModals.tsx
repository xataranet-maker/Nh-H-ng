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
} from 'lucide-react';
import {
  FnbOrderItem,
  FnbTableRecord,
  FnbTableZone,
  MenuCategory,
  MenuItemRecord,
  StaffRecord,
} from '../../types';
import {
  BANK_DIRECTORY,
  buildVietQrPayload,
  FnbBankConfig,
  normalizeFnbBankConfig,
} from '../../lib/vietQr';
import { isMenuItemSoldOut } from '../../data/fnbData';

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

  useEffect(() => {
    if (!isOpen) return;
    setName(`Bàn ${String(existingCount + 1).padStart(2, '0')}`);
    setZone('SÂN VƯỜN');
    setSeats(4);
    setAssignedStaffId('');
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
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <UtensilsCrossed className="w-4 h-4 text-amber-400" />
            <span>Thêm Bàn Mới (Admin)</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Tên bàn / Số bàn *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Bàn VIP 01, Bàn Sân Thượng 02..."
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-white focus:outline-none focus:border-amber-400"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Khu vực
              </label>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value as FnbTableZone)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-white focus:outline-none focus:border-amber-400"
              >
                <option value="SÂN VƯỜN">SÂN VƯỜN</option>
                <option value="MÁY LẠNH">MÁY LẠNH</option>
                <option value="QUẦY BAR">QUẦY BAR</option>
                <option value="MANG VỀ">MANG VỀ</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Số chỗ ngồi
              </label>
              <input
                type="number"
                min={1}
                max={30}
                disabled={zone === 'MANG VỀ'}
                value={zone === 'MANG VỀ' ? 0 : seats}
                onChange={(e) => setSeats(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 font-mono text-white disabled:opacity-50 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Nhân viên phụ trách bàn (tùy chọn)
            </label>
            <select
              value={assignedStaffId}
              onChange={(e) => setAssignedStaffId(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-white focus:outline-none focus:border-amber-400"
            >
              <option value="">-- Khách vãng lai / Tự do --</option>
              {staffList.map((s) => (
                <option key={s.employeeId} value={s.employeeId}>
                  {s.fullName} ({s.employeeId})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold cursor-pointer"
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

interface AdminAddMenuItemModalProps {
  isOpen: boolean;
  existingMenuCount: number;
  onClose: () => void;
  onSave: (item: MenuItemRecord) => void;
}

export const AdminAddMenuItemModal: React.FC<AdminAddMenuItemModalProps> = ({
  isOpen,
  existingMenuCount,
  onClose,
  onSave,
}) => {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MenuCategory>('COFFEE');
  const [price, setPrice] = useState<number>(45000);
  const [stockQuantity, setStockQuantity] = useState<number>(25);
  const [prepMinutes, setPrepMinutes] = useState<number>(5);
  const [description, setDescription] = useState('');
  const [supportsDrinkOptions, setSupportsDrinkOptions] = useState<boolean>(true);
  const [isSignature, setIsSignature] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setCode(`MON-${String(existingMenuCount + 1).padStart(3, '0')}`);
    setName('');
    setCategory('COFFEE');
    setPrice(45000);
    setStockQuantity(25);
    setPrepMinutes(5);
    setDescription('');
    setSupportsDrinkOptions(true);
    setIsSignature(false);
  }, [isOpen, existingMenuCount]);

  if (!isOpen) return null;

  const handleCategoryChange = (nextCategory: MenuCategory) => {
    setCategory(nextCategory);
    setSupportsDrinkOptions(nextCategory === 'COFFEE' || nextCategory === 'TEA');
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
      supportsDrinkOptions,
      isSignature,
      stockQuantity: cleanStock,
      soldQuantity: 0,
      isAvailable: cleanStock > 0,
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
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Coffee className="w-4 h-4 text-cyan-400" />
            <span>Thêm Món Mới Vào Thực Đơn (Admin)</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto custom-scrollbar">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Mã món
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 font-mono text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Tên món / Đồ uống *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Matcha Latte Kem Muối, Cơm Tấm Sườn Bì..."
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-white focus:outline-none focus:border-cyan-400"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Nhóm món
              </label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as MenuCategory)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-white focus:outline-none focus:border-cyan-400"
              >
                <option value="COFFEE">Cà Phê</option>
                <option value="TEA">Trà &amp; Trà Sữa</option>
                <option value="FOOD">Món Chính</option>
                <option value="PASTRY">Bánh Ngọt</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Đơn giá (VNĐ) *
              </label>
              <input
                type="number"
                min={1000}
                step={1000}
                value={price}
                onChange={(e) => setPrice(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 font-mono font-bold text-amber-300 focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Số lượng bán *
              </label>
              <input
                type="number"
                min={0}
                value={stockQuantity}
                onChange={(e) => setStockQuantity(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 font-mono font-bold text-emerald-300 focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Thời gian (phút)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={prepMinutes}
                onChange={(e) => setPrepMinutes(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 font-mono text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              Mô tả thành phần / hương vị
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả ngắn hiển thị trên Menu khách chọn món..."
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={supportsDrinkOptions}
                onChange={(e) => setSupportsDrinkOptions(e.target.checked)}
                className="accent-cyan-500"
              />
              <span>Hỗ trợ chọn Size (S/M/L), % Đường &amp; Đá</span>
            </label>
            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isSignature}
                onChange={(e) => setIsSignature(e.target.checked)}
                className="accent-amber-500"
              />
              <span>Đánh dấu Món Đặc Trưng (Signature)</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold cursor-pointer"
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

  useEffect(() => {
    if (!isOpen) return;
    const inDir = BANK_DIRECTORY.some((b) => b.bin === bankConfig.bankBin);
    setIsCustomBank(!inDir);
    setSelectedBin(inDir ? bankConfig.bankBin : 'CUSTOM');
    setCustomBin(bankConfig.bankBin);
    setBankShortName(bankConfig.bankShortName);
    setAccountNumber(bankConfig.accountNumber);
    setAccountName(bankConfig.accountName);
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
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Landmark className="w-4 h-4 text-emerald-400" />
            <span>Cấu Hình Tài Khoản Ngân Hàng Nhận VietQR (Admin)</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto custom-scrollbar space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
            <div className="sm:col-span-7 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Ngân hàng nhận tiền *
                </label>
                <select
                  value={isCustomBank ? 'CUSTOM' : selectedBin}
                  onChange={(e) => handleSelectBankChange(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-white focus:outline-none focus:border-emerald-400"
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
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Tên viết tắt ngân hàng *
                    </label>
                    <input
                      type="text"
                      value={bankShortName}
                      onChange={(e) => setBankShortName(e.target.value)}
                      placeholder="VD: TPBank, VIB..."
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-white focus:outline-none focus:border-emerald-400"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      Mã BIN NAPAS (6 số) *
                    </label>
                    <input
                      type="text"
                      value={customBin}
                      onChange={(e) => setCustomBin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                      placeholder="VD: 970423"
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 font-mono text-white focus:outline-none focus:border-emerald-400"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Số tài khoản ngân hàng *
                </label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value.replace(/\s+/g, ''))}
                  placeholder="Nhập số tài khoản nhận thanh toán..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono font-bold text-cyan-300 focus:outline-none focus:border-emerald-400"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Tên chủ tài khoản (IN HOA KHÔNG DẤU) *
                </label>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value.toUpperCase())}
                  placeholder="VD: NGUYEN VAN A hoặc LA VA CA PHE"
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 font-semibold text-white focus:outline-none focus:border-emerald-400"
                  required
                />
              </div>
            </div>

            <div className="sm:col-span-5 rounded-xl bg-slate-950 border border-slate-800 p-4 flex flex-col items-center text-center space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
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
              <div className="text-[11px] font-bold text-white">{bankShortName}</div>
              <div className="text-[11px] font-mono text-cyan-300">{accountNumber || '---'}</div>
              <div className="text-[10px] text-slate-400">{accountName || '---'}</div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold cursor-pointer"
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
  onClose: () => void;
  onAddItem: (item: FnbOrderItem) => void;
}

export const AdminAddItemToTableModal: React.FC<AdminAddItemToTableModalProps> = ({
  isOpen,
  tableName,
  menuItems,
  onClose,
  onAddItem,
}) => {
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
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-amber-400" />
              <span>Thêm Món Vào {tableName}</span>
            </h3>
            {addedToast && (
              <p className="text-[11px] text-emerald-400 font-semibold mt-0.5">{addedToast}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-800 flex flex-wrap items-center gap-2 shrink-0 bg-slate-950/60">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên món, mã món..."
              className="w-full rounded-xl bg-slate-900 border border-slate-800 pl-8 pr-3 py-1.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'ALL', label: 'Tất cả' },
                { id: 'COFFEE', label: 'Cà phê' },
                { id: 'TEA', label: 'Trà' },
                { id: 'FOOD', label: 'Món ăn' },
                { id: 'PASTRY', label: 'Bánh' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCatFilter(cat.id)}
                className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                  catFilter === cat.id
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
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
                      ? 'bg-slate-950/45 border-rose-500/25 opacity-75'
                      : 'bg-slate-950/90 border-slate-800'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-white flex items-center gap-2 flex-wrap">
                      <span className="truncate">{item.name}</span>
                      <span className="text-[10px] font-mono text-slate-500">{item.code}</span>
                      {soldOut ? (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold">
                          Đã bán hết
                        </span>
                      ) : typeof maxQty === 'number' ? (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono">
                          Còn {maxQty}
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[11px] font-mono font-bold text-amber-300 mt-0.5">
                      {formatVnd(price)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!soldOut && item.supportsDrinkOptions && (
                      <div className="flex items-center gap-0.5 bg-slate-900 border border-slate-800 rounded-lg p-0.5">
                        {(['S', 'M', 'L'] as const).map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setSizes((p) => ({ ...p, [item.id]: sz }))}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                              (size || 'M') === sz
                                ? 'bg-cyan-500 text-slate-950'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    )}

                    {!soldOut && (
                      <div className="inline-flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setQuantities((p) => ({
                              ...p,
                              [item.id]: Math.max(1, (p[item.id] || 1) - 1),
                            }))
                          }
                          className="w-6 h-6 rounded flex items-center justify-center text-slate-300 hover:bg-slate-800 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-center font-mono font-bold text-white">{qty}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setQuantities((p) => ({
                              ...p,
                              [item.id]: Math.min(maxQty ?? 99, (p[item.id] || 1) + 1),
                            }))
                          }
                          className="w-6 h-6 rounded flex items-center justify-center text-slate-300 hover:bg-slate-800 cursor-pointer"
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
                          ? 'bg-rose-950/70 border border-rose-500/40 text-rose-300'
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

        <div className="px-5 py-3 bg-slate-950 border-t border-slate-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  );
};
