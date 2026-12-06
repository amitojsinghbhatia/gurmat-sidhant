import { Firestore, Timestamp } from 'firebase-admin/firestore';
import { AUDIT_LOG_TTL_DAYS, computeExpiryDate } from './config';
import { shortHashPrefix } from './privacy';

export type AuditEventType =
  | 'link_requested'
  | 'link_sent'
  | 'link_rate_limited'
  | 'sign_in_success'
  | 'sign_out'
  | 'account_deleted';

export interface AuditLogInput {
  eventType: AuditEventType;
  uid?: string | null;
  emailHashPrefix?: string | null;
  ipHash: string;
  status: 'ok' | 'rate_limited' | 'dev_fallback' | 'error';
  provider?: string | null;
  nowMs?: number;
}

export interface StoredAuditLog {
  eventType: AuditEventType;
  uid: string | null;
  emailHashPrefix: string | null;
  ipHash: string;
  ipHashPrefix: string;
  status: 'ok' | 'rate_limited' | 'dev_fallback' | 'error';
  provider: string | null;
  createdAt: Timestamp;
  expiresAt: Timestamp;
}

export async function writeAuditLog(
  db: Firestore,
  input: AuditLogInput
): Promise<string> {
  const nowMs = input.nowMs ?? Date.now();
  const doc: StoredAuditLog = {
    eventType: input.eventType,
    uid: input.uid ?? null,
    emailHashPrefix: input.emailHashPrefix ?? null,
    ipHash: input.ipHash,
    ipHashPrefix: shortHashPrefix(input.ipHash, 12),
    status: input.status,
    provider: input.provider ?? null,
    createdAt: Timestamp.fromMillis(nowMs),
    expiresAt: Timestamp.fromDate(computeExpiryDate(AUDIT_LOG_TTL_DAYS, nowMs)),
  };

  const ref = await db.collection('auditLogs').add(doc);
  return ref.id;
}
