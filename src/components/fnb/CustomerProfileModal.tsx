import React, { useEffect, useState } from 'react';
import {
  User,
  Phone,
  MapPin,
  Navigation,
  Search,
  Save,
  X,
  Loader2,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import { UserAccount } from '../../types';
import { resolveApiUrl } from '../../lib/apiBase';
import { loadStoreLocationConfig } from '../../lib/storeLocation';
import { CustomerLocationMapPicker } from './CustomerLocationMapPicker';

interface CustomerProfileModalProps {
  isOpen: boolean;
  customer: UserAccount;
  onClose: () => void;
  onSaveProfile: (payload: {
    fullName: string;
    phone: string;
    address: string;
    lat?: number;
    lng?: number;
    locationNote?: string;
  }) => Promise<{ ok: boolean; error?: string; user?: UserAccount }>;
}

export const CustomerProfileModal: React.FC<CustomerProfileModalProps> = ({
  isOpen,
  customer,
  onClose,
  onSaveProfile,
}) => {
  const storeLoc = loadStoreLocationConfig();
  const [fullName, setFullName] = useState(customer.fullName || '');
  const [phone, setPhone] = useState(customer.phone || customer.username || '');
  const [address, setAddress] = useState(customer.address || '');
  const [locationNote, setLocationNote] = useState(customer.locationNote || '');
  const [lat, setLat] = useState<number | undefined>(customer.lat);
  const [lng, setLng] = useState<number | undefined>(customer.lng);
  const [isLocating, setIsLocating] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFullName(customer.fullName || '');
      setPhone(customer.phone || customer.username || '');
      setAddress(customer.address || '');
      setLocationNote(customer.locationNote || '');
      setLat(customer.lat);
      setLng(customer.lng);
      setError(null);
      setGeoNotice(null);
    }
  }, [isOpen, customer]);

  if (!isOpen) return null;

  const reverseLookupAddress = async (targetLat: number, targetLng: number, overwrite: boolean) => {
    try {
      const res = await fetch(resolveApiUrl('/api/delivery-route'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REVERSE_GEOCODE',
          lat: targetLat,
          lng: targetLng,
        }),
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        success?: boolean;
        point?: { displayName?: string };
      };
      if (json.success && json.point?.displayName) {
        if (overwrite || !address.trim()) {
          setAddress(json.point.displayName);
        }
      }
    } catch {
      // ignore network reverse geocode failure; lat/lng are still preserved
    }
  };

  const handleGetGps = () => {
    setError(null);
    setGeoNotice(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Thiết bị hoặc trình duyệt hiện tại không hỗ trợ định vị GPS.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        setLat(nextLat);
        setLng(nextLng);
        await reverseLookupAddress(nextLat, nextLng, true);
        setIsLocating(false);
        setGeoNotice(`Đã cập nhật vị trí GPS (${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}).`);
      },
      (geoErr) => {
        setIsLocating(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setError('Bạn đã từ chối quyền vị trí. Hãy cấp quyền GPS hoặc chọn trực tiếp trên bản đồ.');
        } else {
          setError('Không thể lấy tín hiệu GPS lúc này. Bạn có thể chạm trực tiếp vào bản đồ để ghim vị trí.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  };

  const handleGeocodeAddress = async () => {
    const cleanAddr = address.trim();
    if (cleanAddr.length < 4) {
      setError('Vui lòng nhập địa chỉ trước khi tìm trên bản đồ.');
      return;
    }
    setError(null);
    setGeoNotice(null);
    setIsGeocoding(true);
    try {
      const res = await fetch(resolveApiUrl('/api/delivery-route'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'GEOCODE', address: cleanAddr }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        point?: { lat: number; lng: number };
        error?: string;
      };
      if (res.ok && json.success && json.point) {
        setLat(json.point.lat);
        setLng(json.point.lng);
        setGeoNotice(
          `Đã ghim bản đồ theo địa chỉ (${json.point.lat.toFixed(5)}, ${json.point.lng.toFixed(5)}).`
        );
      } else {
        setError(json.error || 'Không tìm thấy tọa độ cho địa chỉ này.');
      }
    } catch {
      setError('Không thể kết nối máy chủ định vị lúc này.');
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleMapClickChange = (nextLat: number, nextLng: number) => {
    setLat(nextLat);
    setLng(nextLng);
    setGeoNotice(`Đã chọn ghim mới: ${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}`);
    if (!address.trim()) {
      void reverseLookupAddress(nextLat, nextLng, true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Vui lòng nhập họ và tên hợp lệ.');
      return;
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 12) {
      setError('Số điện thoại phải gồm 9–12 chữ số.');
      return;
    }
    if (address.trim().length < 5) {
      setError('Vui lòng nhập địa chỉ giao hàng chi tiết.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await onSaveProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        lat,
        lng,
        locationNote: locationNote.trim() || undefined,
      });
      if (!res.ok) {
        setError(res.error || 'Không thể lưu thay đổi thông tin.');
        return;
      }
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[135] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#0b1324] border border-cyan-500/40 shadow-2xl overflow-hidden text-xs max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-sky-700 dark:text-cyan-300 shrink-0">
              <Compass className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Thông Tin &amp; Vị Trí Khách Hàng
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                Cập nhật số điện thoại, địa chỉ và ghim vị trí giao hàng chính xác
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3.5 overflow-y-auto custom-scrollbar">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/75 border border-rose-500/45 text-rose-800 dark:text-rose-200 text-xs font-medium">
              {error}
            </div>
          )}

          {geoNotice && (
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-500/45 text-emerald-800 dark:text-emerald-200 text-[11px] font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{geoNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Họ và tên *
              </label>
              <div className="relative flex items-center bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-cyan-400 rounded-xl">
                <User className="w-4 h-4 text-slate-500 ml-3 shrink-0" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Họ tên khách hàng"
                  className="w-full bg-transparent px-3 py-2.5 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Số điện thoại *
              </label>
              <div className="relative flex items-center bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-cyan-400 rounded-xl">
                <Phone className="w-4 h-4 text-slate-500 ml-3 shrink-0" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="VD: 0912345678"
                  className="w-full bg-transparent px-3 py-2.5 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none font-mono"
                  required
                />
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Địa chỉ giao hàng *
              </label>
              <button
                type="button"
                onClick={handleGeocodeAddress}
                disabled={isGeocoding}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 dark:text-cyan-300 hover:text-cyan-200 cursor-pointer disabled:opacity-50"
              >
                {isGeocoding ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Search className="w-3 h-3" />
                )}
                <span>Tìm trên bản đồ</span>
              </button>
            </div>
            <div className="relative flex items-start bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-within:border-cyan-400 rounded-xl">
              <MapPin className="w-4 h-4 text-amber-400 ml-3 mt-2.5 shrink-0" />
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành phố"
                className="w-full bg-transparent px-3 py-2 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none resize-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ghi chú vị trí giao (tùy chọn)
            </label>
            <input
              type="text"
              value={locationNote}
              onChange={(e) => setLocationNote(e.target.value)}
              placeholder="VD: Cổng phụ đối diện công viên, gọi khi tới sảnh..."
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:border-cyan-400 px-3 py-2 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-slate-700 dark:text-slate-300">
                Vị trí GPS:{' '}
                <span className="font-mono font-semibold text-sky-700 dark:text-cyan-300 tabular-nums">
                  {typeof lat === 'number' && typeof lng === 'number'
                    ? `${lat.toFixed(6)}, ${lng.toFixed(6)}`
                    : 'Chưa ghim tọa độ'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleGetGps}
                disabled={isLocating}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-800 dark:text-emerald-200 font-bold text-[11px] cursor-pointer disabled:opacity-50"
              >
                {isLocating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Navigation className="w-3.5 h-3.5" />
                )}
                <span>Lấy vị trí GPS hiện tại</span>
              </button>
            </div>

            <CustomerLocationMapPicker
              lat={lat}
              lng={lng}
              storeLat={storeLoc.lat}
              storeLng={storeLoc.lng}
              storeName={storeLoc.storeName}
              customerLabel={fullName.trim() || 'Vị trí của bạn'}
              heightClass="h-48 sm:h-56"
              onChangeLocation={handleMapClickChange}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold inline-flex items-center gap-2 shadow-lg cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Lưu Thông Tin &amp; Vị Trí</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
