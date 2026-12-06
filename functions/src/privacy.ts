import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';

const FALLBACK_SALT = 'gurmat-sidhant-privacy-salt-v1';

export function getPrivacySalt(): string {
  return (
    process.env.IP_HASH_SALT ||
    process.env.GCLOUD_PROJECT ||
    process.env.FIREBASE_PROJECT_ID ||
    FALLBACK_SALT
  );
}

/**
 * Extracts client IP from standard proxy headers without ever persisting it raw.
 */
export function extractClientIp(
  req?: Partial<IncomingMessage> & { ip?: string }
): string {
  if (!req) return 'unknown';
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return String(forwarded[0]).split(',')[0].trim();
  }
  if (typeof req.ip === 'string' && req.ip.trim().length > 0) {
    return req.ip.trim();
  }
  const remote = req.socket?.remoteAddress;
  if (typeof remote === 'string' && remote.trim().length > 0) {
    return remote.trim();
  }
  return 'unknown';
}

export function hashValue(value: string, namespace: 'ip' | 'email', salt?: string): string {
  const effectiveSalt = salt ?? getPrivacySalt();
  return crypto
    .createHash('sha256')
    .update(`${effectiveSalt}:${namespace}:${value.trim().toLowerCase()}`)
    .digest('hex');
}

export function hashIp(rawIp: string, salt?: string): string {
  return hashValue(rawIp || 'unknown', 'ip', salt);
}

export function hashEmail(rawEmail: string, salt?: string): string {
  return hashValue(rawEmail.trim().toLowerCase(), 'email', salt);
}

export function shortHashPrefix(fullHash: string, length = 12): string {
  return fullHash.slice(0, length);
}
