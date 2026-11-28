import { hmacHex, safeEqual } from '../lib/sign.js';

/**
 * Verifies OpenRouter's video webhook signature: header `X-OpenRouter-Signature: t=<unix>,v1=<hex>`,
 * where v1 = HMAC-SHA256(secret, "<t>," + raw body). Rejects events older than 5 minutes.
 */
export function verifyOpenRouterSignature(rawBody: string, header: string | undefined, secret: string | undefined, nowMs = Date.now()): boolean {
  if (!secret || !header) return false;
  const parts = header.split(',').map((p) => p.trim());
  const t = parts.find((p) => p.startsWith('t='))?.slice(2);
  const sig = parts.find((p) => p.startsWith('v1='))?.slice(3);
  if (!t || !sig || !/^\d{1,12}$/.test(t)) return false;
  if (Math.abs(Math.floor(nowMs / 1000) - Number(t)) > 300) return false;
  return safeEqual(sig, hmacHex(secret, `${t},${rawBody}`));
}

export type OpenRouterVideoEvent = {
  type: 'video.generation.completed' | 'video.generation.failed' | 'video.generation.cancelled' | 'video.generation.expired';
  created_at?: string;
  data: { id: string; status: string; usage?: { cost?: number }; error?: string };
};
