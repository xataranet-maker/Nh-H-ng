import { handleApiCors } from '../lib/cors.ts';
import {
  computeDeliveryRouteServer,
  geocodeAddressServer,
  reverseGeocodeServer,
} from '../lib/deliveryRouting.ts';

interface ApiRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end?: () => void;
}

function parseBody(rawBody: unknown): Record<string, unknown> {
  if (!rawBody) return {};
  if (typeof rawBody === 'string') {
    try {
      return JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof rawBody === 'object') {
    return rawBody as Record<string, unknown>;
  }
  return {};
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (handleApiCors(req, res)) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  try {
    const body = parseBody(req.body);
    const action = String(body.action || 'ROUTE').toUpperCase();

    if (action === 'GEOCODE') {
      const address = String(body.address || '').trim();
      if (!address) {
        return res.status(400).json({ success: false, error: 'Thiếu địa chỉ cần định vị' });
      }
      const point = await geocodeAddressServer(address);
      return res.status(200).json({ success: true, point });
    }

    if (action === 'REVERSE_GEOCODE') {
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        return res.status(400).json({ success: false, error: 'Tọa độ GPS không hợp lệ' });
      }
      const point = await reverseGeocodeServer(lat, lng);
      return res.status(200).json({ success: true, point });
    }

    if (action === 'ROUTE') {
      const storeAddress = String(body.storeAddress || '').trim();
      const customerAddress = String(body.customerAddress || '').trim();
      if (!customerAddress) {
        return res.status(400).json({ success: false, error: 'Thiếu địa chỉ giao hàng' });
      }
      const route = await computeDeliveryRouteServer({
        storeAddress,
        storeLat: typeof body.storeLat === 'number' ? body.storeLat : undefined,
        storeLng: typeof body.storeLng === 'number' ? body.storeLng : undefined,
        customerAddress,
        customerLat: typeof body.customerLat === 'number' ? body.customerLat : undefined,
        customerLng: typeof body.customerLng === 'number' ? body.customerLng : undefined,
      });
      return res.status(200).json({ success: true, route });
    }

    return res.status(400).json({ success: false, error: `Unsupported action: ${action}` });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Delivery routing failed';
    return res.status(500).json({ success: false, error: message });
  }
}
