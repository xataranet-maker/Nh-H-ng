export interface GeoPoint {
  lat: number;
  lng: number;
  displayName: string;
}

export interface DeliveryStepPayload {
  instruction: string;
  streetName: string;
  distanceMeters: number;
  durationSeconds: number;
  maneuverType: string;
  maneuverModifier?: string;
}

export interface DeliveryRouteResponse {
  origin: { address: string; lat: number; lng: number };
  destination: { address: string; lat: number; lng: number };
  distanceKm: number;
  durationMinutes: number;
  geometry: Array<[number, number]>;
  steps: DeliveryStepPayload[];
  roadSummary: string;
  mode: 'osrm-live' | 'estimated';
  note?: string;
}

const geocodeCache = new Map<string, GeoPoint>();

const VIETNAM_GEO_FALLBACK: Array<{ keywords: string[]; lat: number; lng: number; label: string }> = [
  { keywords: ['trang tien', 'hoan kiem'], lat: 21.0245, lng: 105.8576, label: 'Hoàn Kiếm, Hà Nội' },
  { keywords: ['lieu giai', 'ba dinh', 'kim ma'], lat: 21.0369, lng: 105.8147, label: 'Ba Đình, Hà Nội' },
  { keywords: ['dong da', 'thai ha', 'chua boc', 'xa dan'], lat: 21.0124, lng: 105.8266, label: 'Đống Đa, Hà Nội' },
  { keywords: ['hai ba trung', 'pho hue', 'bach mai', 'minh khai'], lat: 21.0079, lng: 105.8548, label: 'Hai Bà Trưng, Hà Nội' },
  { keywords: ['cau giay', 'xuan thuy', 'trung hoa', 'tran duy hung'], lat: 21.0313, lng: 105.7924, label: 'Cầu Giấy, Hà Nội' },
  { keywords: ['tay ho', 'lac long quan', 'xuan dieu'], lat: 21.0697, lng: 105.8226, label: 'Tây Hồ, Hà Nội' },
  { keywords: ['thanh xuan', 'nguyen trai', 'le van luong'], lat: 20.9951, lng: 105.8065, label: 'Thanh Xuân, Hà Nội' },
  { keywords: ['ha dong', 'quang trung'], lat: 20.9718, lng: 105.7785, label: 'Hà Đông, Hà Nội' },
  { keywords: ['long bien', 'ngoc lam'], lat: 21.0442, lng: 105.8871, label: 'Long Biên, Hà Nội' },
  { keywords: ['my dinh', 'nam tu liem'], lat: 21.0195, lng: 105.7647, label: 'Nam Từ Liêm, Hà Nội' },
  { keywords: ['hoang mai', 'giai phong', 'linh dam'], lat: 20.9756, lng: 105.8442, label: 'Hoàng Mai, Hà Nội' },
  { keywords: ['ha noi', 'hanoi'], lat: 21.0285, lng: 105.8542, label: 'Hà Nội' },
  { keywords: ['quan 1', 'le thanh ton', 'nguyen hue', 'ben thanh'], lat: 10.7769, lng: 106.7009, label: 'Quận 1, TP. Hồ Chí Minh' },
  { keywords: ['quan 3', 'vo van tan', 'nam ky khoi nghia'], lat: 10.7844, lng: 106.6844, label: 'Quận 3, TP. Hồ Chí Minh' },
  { keywords: ['quan 5', 'tran hung dao'], lat: 10.7559, lng: 106.6669, label: 'Quận 5, TP. Hồ Chí Minh' },
  { keywords: ['quan 7', 'phu my hung', 'nguyen van linh'], lat: 10.7339, lng: 106.7219, label: 'Quận 7, TP. Hồ Chí Minh' },
  { keywords: ['binh thanh', 'dien bien phu'], lat: 10.8087, lng: 106.7128, label: 'Bình Thạnh, TP. Hồ Chí Minh' },
  { keywords: ['phu nhuan', 'phan xich long'], lat: 10.7995, lng: 106.6812, label: 'Phú Nhuận, TP. Hồ Chí Minh' },
  { keywords: ['tan binh', 'cong hoa'], lat: 10.8012, lng: 106.6525, label: 'Tân Bình, TP. Hồ Chí Minh' },
  { keywords: ['thu duc', 'thao dien'], lat: 10.8229, lng: 106.7575, label: 'TP. Thủ Đức, TP. Hồ Chí Minh' },
  { keywords: ['ho chi minh', 'sai gon', 'tphcm', 'tp hcm'], lat: 10.7769, lng: 106.7009, label: 'TP. Hồ Chí Minh' },
  { keywords: ['da nang', 'hai chau', 'son tra'], lat: 16.0544, lng: 108.2022, label: 'Đà Nẵng' },
  { keywords: ['hai phong', 'ngo quyen', 'le chan'], lat: 20.8449, lng: 106.6881, label: 'Hải Phòng' },
  { keywords: ['can tho', 'ninh kieu'], lat: 10.0452, lng: 105.7469, label: 'Cần Thơ' },
  { keywords: ['bac ninh', 'tu son', 'yen phong', 'que vo'], lat: 21.1861, lng: 106.0763, label: 'Bắc Ninh' },
  { keywords: ['binh duong', 'thu dau mot', 'di an'], lat: 10.9804, lng: 106.6519, label: 'Bình Dương' },
  { keywords: ['bien hoa', 'dong nai'], lat: 10.9574, lng: 106.8427, label: 'Biên Hòa, Đồng Nai' },
  { keywords: ['da lat', 'lam dong'], lat: 11.9404, lng: 108.4583, label: 'Đà Lạt' },
  { keywords: ['nha trang', 'khanh hoa'], lat: 12.2388, lng: 109.1967, label: 'Nha Trang' },
  { keywords: ['hue', 'thua thien hue'], lat: 16.4637, lng: 107.5909, label: 'Huế' },
];

function normalizeSearch(input: string): string {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function fallbackGeocodeVietnam(address: string): GeoPoint {
  const norm = normalizeSearch(address);
  for (const entry of VIETNAM_GEO_FALLBACK) {
    if (entry.keywords.some((kw) => norm.includes(kw))) {
      const h = deterministicHash(norm);
      const latOffset = ((h % 97) - 48) * 0.00018;
      const lngOffset = (((h >> 7) % 97) - 48) * 0.00018;
      return {
        lat: Number((entry.lat + latOffset).toFixed(6)),
        lng: Number((entry.lng + lngOffset).toFixed(6)),
        displayName: address,
      };
    }
  }
  const h = deterministicHash(norm || 'vietnam');
  const latOffset = ((h % 120) - 60) * 0.00035;
  const lngOffset = (((h >> 8) % 120) - 60) * 0.00035;
  return {
    lat: Number((21.0285 + latOffset).toFixed(6)),
    lng: Number((105.8542 + lngOffset).toFixed(6)),
    displayName: address,
  };
}

function buildAddressCandidates(address: string): string[] {
  const clean = address.trim();
  const candidates: string[] = [];
  if (clean) candidates.push(clean);

  // Strip leading house number e.g. "54 Liễu Giai, Ba Đình, Hà Nội" -> "Liễu Giai, Ba Đình, Hà Nội"
  const withoutHouseNum = clean.replace(/^\s*(số\s+)?\d+[\w\/\-]*\s+/i, '').trim();
  if (withoutHouseNum && withoutHouseNum !== clean) {
    candidates.push(withoutHouseNum);
  }

  // Try comma-separated suffixes (last 3 segments, last 2 segments)
  const parts = clean
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 3) {
    candidates.push(parts.slice(-3).join(', '));
  }
  if (parts.length >= 2) {
    candidates.push(parts.slice(-2).join(', '));
  }

  return Array.from(new Set(candidates));
}

async function fetchNominatim(query: string, scopedToVn: boolean): Promise<GeoPoint | null> {
  const params = new URLSearchParams({
    format: 'json',
    limit: '1',
    q: query,
  });
  if (scopedToVn) {
    params.set('countrycodes', 'vn');
  }
  const url = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'LaCaPheBistroApp/2.2 (delivery-routing)',
      'Accept-Language': 'vi,en',
    },
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
  const first = Array.isArray(rows) ? rows[0] : undefined;
  if (!first) return null;
  const lat = Number(first.lat);
  const lng = Number(first.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    lat,
    lng,
    displayName: first.display_name || query,
  };
}

export async function geocodeAddressServer(address: string): Promise<GeoPoint> {
  const clean = String(address || '').trim().slice(0, 300);
  if (!clean) {
    return { lat: 21.0245, lng: 105.8576, displayName: 'Hoàn Kiếm, Hà Nội' };
  }

  const cacheKey = normalizeSearch(clean);
  const cached = geocodeCache.get(cacheKey);
  if (cached) return cached;

  const candidates = buildAddressCandidates(clean);
  for (const cand of candidates) {
    try {
      const hit = await fetchNominatim(cand, true);
      if (hit) {
        geocodeCache.set(cacheKey, hit);
        return hit;
      }
    } catch {
      // try next candidate / fallback
    }
  }

  // Fallback dictionary when Nominatim fails or network restricted
  const fallback = fallbackGeocodeVietnam(clean);
  geocodeCache.set(cacheKey, fallback);
  return fallback;
}

export async function reverseGeocodeServer(lat: number, lng: number): Promise<GeoPoint> {
  const safeLat = Number(lat);
  const safeLng = Number(lng);
  const fallbackLabel = `Vị trí GPS (${safeLat.toFixed(5)}, ${safeLng.toFixed(5)})`;

  try {
    const params = new URLSearchParams({
      format: 'json',
      lat: String(safeLat),
      lon: String(safeLng),
      zoom: '18',
      addressdetails: '1',
    });
    const url = `https://nominatim.openstreetmap.org/reverse?${params.toString()}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'LaCaPheBistroApp/2.2 (delivery-routing)',
        'Accept-Language': 'vi,en',
      },
      signal: AbortSignal.timeout(4500),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        display_name?: string;
        address?: Record<string, string>;
      };
      const addr = json?.address;
      if (addr) {
        const road = [addr.house_number, addr.road || addr.pedestrian || addr.residential]
          .filter(Boolean)
          .join(' ');
        const ward = addr.suburb || addr.quarter || addr.village || addr.neighbourhood || '';
        const district = addr.city_district || addr.county || addr.town || '';
        const city = addr.city || addr.state || '';
        const concise = [road, ward, district, city].filter(Boolean).join(', ');
        if (concise.trim().length >= 5) {
          return { lat: safeLat, lng: safeLng, displayName: concise };
        }
      }
      if (json?.display_name) {
        return { lat: safeLat, lng: safeLng, displayName: json.display_name };
      }
    }
  } catch {
    // Fallback to nearest city label if reverse lookup fails
  }

  let nearestLabel = fallbackLabel;
  let nearestDist = Infinity;
  for (const entry of VIETNAM_GEO_FALLBACK) {
    const d = haversineKm(safeLat, safeLng, entry.lat, entry.lng);
    if (d < nearestDist) {
      nearestDist = d;
      nearestLabel = d < 35 ? `${entry.label} (${safeLat.toFixed(4)}, ${safeLng.toFixed(4)})` : fallbackLabel;
    }
  }
  return { lat: safeLat, lng: safeLng, displayName: nearestLabel };
}

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function translateModifierVi(modifier?: string): string {
  switch (modifier) {
    case 'left':
      return 'trái';
    case 'right':
      return 'phải';
    case 'slight left':
      return 'chếch bên trái';
    case 'slight right':
      return 'chếch bên phải';
    case 'sharp left':
      return 'ngoặt trái';
    case 'sharp right':
      return 'ngoặt phải';
    case 'uturn':
      return 'quay đầu';
    default:
      return 'thẳng';
  }
}

function buildVietnameseStepInstruction(
  type: string,
  modifier: string | undefined,
  streetName: string,
  destinationAddress: string
): string {
  const roadLabel = streetName ? `đường ${streetName}` : 'tuyến đường nội bộ';
  switch (type) {
    case 'depart':
      return streetName
        ? `Xuất phát từ cửa hàng theo ${roadLabel}`
        : 'Xuất phát từ cửa hàng';
    case 'arrive':
      return `Đến địa chỉ giao hàng: ${destinationAddress}`;
    case 'turn':
      if (modifier === 'uturn') return `Quay đầu vào ${roadLabel}`;
      return `Rẽ ${translateModifierVi(modifier)} vào ${roadLabel}`;
    case 'new name':
    case 'continue':
      return streetName ? `Đi thẳng theo ${roadLabel}` : 'Tiếp tục đi thẳng';
    case 'roundabout':
    case 'rotary':
    case 'exit roundabout':
    case 'exit rotary':
      return streetName
        ? `Qua vòng xuyến, đi vào ${roadLabel}`
        : 'Đi qua vòng xuyến';
    case 'fork':
      return `Đi theo nhánh ${translateModifierVi(modifier)} vào ${roadLabel}`;
    case 'merge':
      return `Nhập làn vào ${roadLabel}`;
    case 'end of road':
      return `Cuối đường, rẽ ${translateModifierVi(modifier)} vào ${roadLabel}`;
    default:
      return streetName ? `Di chuyển theo ${roadLabel}` : 'Tiếp tục lộ trình';
  }
}

export async function computeDeliveryRouteServer(params: {
  storeAddress: string;
  storeLat?: number;
  storeLng?: number;
  customerAddress: string;
  customerLat?: number;
  customerLng?: number;
}): Promise<DeliveryRouteResponse> {
  const storeAddress = String(params.storeAddress || '').trim().slice(0, 300);
  const customerAddress = String(params.customerAddress || '').trim().slice(0, 300);

  const hasValidStoreCoords =
    typeof params.storeLat === 'number' &&
    Number.isFinite(params.storeLat) &&
    params.storeLat >= -90 &&
    params.storeLat <= 90 &&
    typeof params.storeLng === 'number' &&
    Number.isFinite(params.storeLng) &&
    params.storeLng >= -180 &&
    params.storeLng <= 180;

  const hasValidCustCoords =
    typeof params.customerLat === 'number' &&
    Number.isFinite(params.customerLat) &&
    params.customerLat >= -90 &&
    params.customerLat <= 90 &&
    typeof params.customerLng === 'number' &&
    Number.isFinite(params.customerLng) &&
    params.customerLng >= -180 &&
    params.customerLng <= 180;

  const originGeo = hasValidStoreCoords
    ? { lat: params.storeLat!, lng: params.storeLng!, displayName: storeAddress }
    : await geocodeAddressServer(storeAddress);

  const destGeo = hasValidCustCoords
    ? { lat: params.customerLat!, lng: params.customerLng!, displayName: customerAddress }
    : await geocodeAddressServer(customerAddress);

  try {
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${originGeo.lng},${originGeo.lat};${destGeo.lng},${destGeo.lat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(osrmUrl, {
      headers: {
        'User-Agent': 'LaCaPheBistroApp/2.2 (delivery-routing)',
      },
      signal: AbortSignal.timeout(6500),
    });

    if (res.ok) {
      const payload = (await res.json()) as {
        code?: string;
        routes?: Array<{
          distance: number;
          duration: number;
          geometry?: { coordinates?: Array<[number, number]> };
          legs?: Array<{
            steps?: Array<{
              distance: number;
              duration: number;
              name?: string;
              maneuver?: { type?: string; modifier?: string };
            }>;
          }>;
        }>;
      };

      const route = payload.routes?.[0];
      if (payload.code === 'Ok' && route && route.geometry?.coordinates?.length) {
        const geometry: Array<[number, number]> = route.geometry.coordinates.map(([lng, lat]) => [
          lat,
          lng,
        ]);
        const rawSteps = route.legs?.[0]?.steps || [];
        const steps: DeliveryStepPayload[] = rawSteps.map((s) => {
          const streetName = String(s.name || '').trim();
          const maneuverType = String(s.maneuver?.type || 'continue');
          const maneuverModifier = s.maneuver?.modifier ? String(s.maneuver.modifier) : undefined;
          return {
            instruction: buildVietnameseStepInstruction(
              maneuverType,
              maneuverModifier,
              streetName,
              customerAddress
            ),
            streetName: streetName || 'Đường nội bộ',
            distanceMeters: Math.max(0, Math.round(s.distance || 0)),
            durationSeconds: Math.max(0, Math.round(s.duration || 0)),
            maneuverType,
            maneuverModifier,
          };
        });

        const uniqueRoads: string[] = [];
        for (const st of steps) {
          if (
            st.streetName &&
            st.streetName !== 'Đường nội bộ' &&
            uniqueRoads[uniqueRoads.length - 1] !== st.streetName
          ) {
            uniqueRoads.push(st.streetName);
          }
        }

        const distanceKm = Number(((route.distance || 0) / 1000).toFixed(2));
        const durationMinutes = Math.max(1, Math.round((route.duration || 60) / 60));

        return {
          origin: {
            address: storeAddress || originGeo.displayName,
            lat: originGeo.lat,
            lng: originGeo.lng,
          },
          destination: {
            address: customerAddress || destGeo.displayName,
            lat: destGeo.lat,
            lng: destGeo.lng,
          },
          distanceKm,
          durationMinutes,
          geometry,
          steps,
          roadSummary:
            uniqueRoads.length > 0
              ? uniqueRoads.slice(0, 6).join(' → ')
              : `${storeAddress} → ${customerAddress}`,
          mode: 'osrm-live',
        };
      }
    }
  } catch {
    // Fall through to deterministic Haversine estimate below
  }

  // Fallback estimated route if OSRM is unavailable
  const straightKm = haversineKm(originGeo.lat, originGeo.lng, destGeo.lat, destGeo.lng);
  const estimatedKm = Number(Math.max(0.4, straightKm * 1.28).toFixed(2));
  const durationMinutes = Math.max(4, Math.round((estimatedKm / 24) * 60));
  const midLat = (originGeo.lat + destGeo.lat) / 2 + 0.0012;
  const midLng = (originGeo.lng + destGeo.lng) / 2 - 0.0012;

  return {
    origin: {
      address: storeAddress || originGeo.displayName,
      lat: originGeo.lat,
      lng: originGeo.lng,
    },
    destination: {
      address: customerAddress || destGeo.displayName,
      lat: destGeo.lat,
      lng: destGeo.lng,
    },
    distanceKm: estimatedKm,
    durationMinutes,
    geometry: [
      [originGeo.lat, originGeo.lng],
      [midLat, midLng],
      [destGeo.lat, destGeo.lng],
    ],
    steps: [
      {
        instruction: `Xuất phát từ cửa hàng (${storeAddress})`,
        streetName: storeAddress,
        distanceMeters: Math.round((estimatedKm * 1000) / 2),
        durationSeconds: Math.round((durationMinutes * 60) / 2),
        maneuverType: 'depart',
      },
      {
        instruction: `Di chuyển đến địa chỉ khách hàng: ${customerAddress}`,
        streetName: customerAddress,
        distanceMeters: Math.round((estimatedKm * 1000) / 2),
        durationSeconds: Math.round((durationMinutes * 60) / 2),
        maneuverType: 'arrive',
      },
    ],
    roadSummary: `${storeAddress} → ${customerAddress}`,
    mode: 'estimated',
    note: 'Tuyến đường ước lượng theo khoảng cách thực tế khi máy chủ định tuyến ngoại tuyến.',
  };
}
