import { handleApiCors } from '../lib/cors.ts';
import {
  hashCustomerPasswordServer,
  verifyCustomerPasswordServer,
} from '../lib/customerAuth.ts';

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
    const action = String(body.action || '').toUpperCase();

    if (action === 'HASH') {
      const passwordHash = hashCustomerPasswordServer(String(body.password || ''));
      return res.status(200).json({ success: true, passwordHash });
    }

    if (action === 'VERIFY') {
      const valid = verifyCustomerPasswordServer(
        String(body.password || ''),
        String(body.passwordHash || '')
      );
      return res.status(200).json({ success: true, valid });
    }

    return res.status(400).json({ success: false, error: `Unsupported action: ${action}` });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Customer auth operation failed';
    return res.status(400).json({ success: false, error: message });
  }
}
