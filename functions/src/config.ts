import type { Request, Response } from 'express';

export const REGION = 'asia-south1';
export const AUDIT_LOG_TTL_DAYS = 180;
export const DEFAULT_APP_URL =
  process.env.DEFAULT_APP_URL || 'https://gurmat-sidhant-dev.web.app';

const STATIC_ALLOWED_ORIGINS = [
  'https://gurmat-sidhant-dev.web.app',
  'https://gurmat-sidhant-dev.firebaseapp.com',
  'https://beta.gurmatsidhant.com',
  'https://gurmatsidhant.com',
  'https://www.gurmatsidhant.com',
  'http://localhost:4321',
  'http://127.0.0.1:4321',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
];

export function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>(STATIC_ALLOWED_ORIGINS);
  const extra = process.env.ALLOWED_ORIGINS;
  if (extra) {
    for (const entry of extra.split(',')) {
      const trimmed = entry.trim();
      if (trimmed) origins.add(trimmed);
    }
  }
  return origins;
}

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return false;
  return getAllowedOrigins().has(origin);
}

/**
 * Applies strict CORS headers for allowed origins and handles OPTIONS preflight.
 * Returns true if the request was a preflight OPTIONS request and already handled.
 */
export function applyCors(req: Request, res: Response): boolean {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Firebase-AppCheck'
  );
  res.setHeader('Access-Control-Max-Age', '3600');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return true;
  }
  return false;
}

/**
 * Validates continueUrl against allowed origins to prevent open-redirect phishing.
 */
export function resolveSafeContinueUrl(candidate?: string): string {
  const fallback = `${DEFAULT_APP_URL.replace(/\/$/, '')}/pa/account`;
  if (!candidate || typeof candidate !== 'string') {
    return fallback;
  }
  try {
    const parsed = new URL(candidate);
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      isOriginAllowed(parsed.origin)
    ) {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function computeExpiryDate(days: number = AUDIT_LOG_TTL_DAYS, nowMs: number = Date.now()): Date {
  return new Date(nowMs + days * 24 * 60 * 60 * 1000);
}
