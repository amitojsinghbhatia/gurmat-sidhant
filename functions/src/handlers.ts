import type { Auth } from 'firebase-admin/auth';
import type { AppCheck } from 'firebase-admin/app-check';
import { FieldValue, Firestore, Timestamp } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import type { Request, Response } from 'express';
import { applyCors, resolveSafeContinueUrl } from './config';
import { extractClientIp, hashEmail, hashIp, shortHashPrefix } from './privacy';
import type { RateLimiter } from './rateLimit';
import type { EmailAdapter } from './emailAdapter';
import { writeAuditLog, type AuditEventType } from './audit';

export interface HandlerDeps {
  db: Firestore;
  auth: Pick<Auth, 'generateSignInWithEmailLink' | 'deleteUser'>;
  emailAdapter: EmailAdapter;
  rateLimiter: RateLimiter;
  appCheck?: Pick<AppCheck, 'verifyToken'>;
  now?: () => number;
}

export interface CallableAuthContext {
  uid: string;
  token: Record<string, unknown> & {
    admin?: boolean;
    firebase?: { sign_in_provider?: string };
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_LANGS = new Set(['pa', 'hi', 'en']);
const VALID_ITEM_TYPES = new Set(['recording', 'book']);
const VALID_MEDIA_EVENTS = new Set(['play', 'download']);
const VALID_CLIENT_AUDIT_EVENTS = new Set<AuditEventType>([
  'sign_in_success',
  'sign_out',
  'account_deleted',
]);

function assertAuthenticatedUser(auth: CallableAuthContext | undefined): CallableAuthContext {
  if (!auth || !auth.uid) {
    throw new HttpsError('unauthenticated', 'Authentication is required.');
  }
  if (auth.token?.firebase?.sign_in_provider === 'anonymous') {
    throw new HttpsError('permission-denied', 'Anonymous accounts are not permitted.');
  }
  return auth;
}

function parseJsonBody(req: Request): Record<string, unknown> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim().length > 0) {
    try {
      const parsed = JSON.parse(req.body);
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(req.body) && req.body.length > 0) {
    try {
      const parsed = JSON.parse(req.body.toString('utf8'));
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return {};
}

export function sanitizeDocId(raw: string): string {
  const cleaned = raw.trim().replace(/\//g, '__').replace(/[^a-zA-Z0-9._:-]/g, '_');
  return cleaned.slice(0, 160);
}

function serializeTimestamp(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return new Date(val).toISOString();
  }
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate?: unknown }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}

/**
 * 1. requestSignInLink (HTTPS onRequest with CORS + IP/email rate limiting)
 */
export async function handleRequestSignInLink(
  req: Request,
  res: Response,
  deps: HandlerDeps
): Promise<void> {
  if (applyCors(req, res)) return;

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, status: 'error', message: 'Method not allowed' });
    return;
  }

  const nowMs = deps.now ? deps.now() : Date.now();
  const body = parseJsonBody(req);
  const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const lang = typeof body.lang === 'string' && VALID_LANGS.has(body.lang) ? body.lang : 'en';

  if (!rawEmail || rawEmail.length > 254 || !EMAIL_RE.test(rawEmail)) {
    res.status(400).json({ ok: false, status: 'error', message: 'Valid email address required.' });
    return;
  }

  const ipHash = hashIp(extractClientIp(req));
  const emailHash = hashEmail(rawEmail);
  const emailHashPrefix = shortHashPrefix(emailHash, 12);

  // Enforce IP rate limit (15 / 15 min) and email rate limit (5 / 15 min)
  const windowMs = 15 * 60 * 1000;
  const [ipLimit, emailLimit] = await Promise.all([
    deps.rateLimiter.consume(`signin_ip:${shortHashPrefix(ipHash, 24)}`, 15, windowMs, nowMs),
    deps.rateLimiter.consume(`signin_em:${shortHashPrefix(emailHash, 24)}`, 5, windowMs, nowMs),
  ]);

  if (!ipLimit.allowed || !emailLimit.allowed) {
    await writeAuditLog(deps.db, {
      eventType: 'link_rate_limited',
      emailHashPrefix,
      ipHash,
      status: 'rate_limited',
      nowMs,
    });
    res.status(429).json({
      ok: false,
      status: 'rate_limited',
      message: 'Too many sign-in link requests. Please wait a few minutes and try again.',
    });
    return;
  }

  await writeAuditLog(deps.db, {
    eventType: 'link_requested',
    emailHashPrefix,
    ipHash,
    status: 'ok',
    nowMs,
  });

  const continueUrl = resolveSafeContinueUrl(
    typeof body.continueUrl === 'string' ? body.continueUrl : undefined
  );

  try {
    const signInLink = await deps.auth.generateSignInWithEmailLink(rawEmail, {
      url: continueUrl,
      handleCodeInApp: true,
    });

    const sendResult = await deps.emailAdapter.sendSignInLink({
      to: rawEmail,
      signInLink,
      lang,
    });

    await writeAuditLog(deps.db, {
      eventType: 'link_sent',
      emailHashPrefix,
      ipHash,
      status: sendResult.sent ? 'ok' : 'dev_fallback',
      provider: sendResult.provider,
      nowMs,
    });

    res.status(200).json({
      ok: true,
      status: sendResult.sent ? 'sent' : 'dev_logged',
      message: sendResult.sent
        ? 'Sign-in link sent. Please check your inbox.'
        : 'Sign-in link generated (email delivery not configured in this staging environment).',
    });
  } catch {
    await writeAuditLog(deps.db, {
      eventType: 'link_sent',
      emailHashPrefix,
      ipHash,
      status: 'error',
      nowMs,
    });
    res.status(500).json({
      ok: false,
      status: 'error',
      message: 'Unable to send sign-in link right now. Please try again later.',
    });
  }
}

/**
 * 2. logAuthEvent (authenticated callable)
 */
export async function handleLogAuthEvent(
  data: unknown,
  auth: CallableAuthContext | undefined,
  rawRequest: Partial<Request> | undefined,
  deps: Pick<HandlerDeps, 'db' | 'now'>
): Promise<{ logged: boolean; id: string }> {
  const caller = assertAuthenticatedUser(auth);
  const payload = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const eventType = payload.eventType as AuditEventType;

  if (!VALID_CLIENT_AUDIT_EVENTS.has(eventType)) {
    throw new HttpsError(
      'invalid-argument',
      'eventType must be one of sign_in_success, sign_out, or account_deleted.'
    );
  }

  const provider =
    typeof payload.provider === 'string'
      ? payload.provider.slice(0, 64)
      : typeof caller.token?.firebase?.sign_in_provider === 'string'
        ? caller.token.firebase.sign_in_provider
        : null;

  const ipHash = hashIp(extractClientIp(rawRequest));
  const nowMs = deps.now ? deps.now() : Date.now();

  const id = await writeAuditLog(deps.db, {
    eventType,
    uid: caller.uid,
    ipHash,
    status: 'ok',
    provider,
    nowMs,
  });

  return { logged: true, id };
}

/**
 * 3. recordMediaEvent (HTTPS onRequest with CORS, optional App Check toggle, basic rate limit)
 */
export async function handleRecordMediaEvent(
  req: Request,
  res: Response,
  deps: Pick<HandlerDeps, 'db' | 'rateLimiter' | 'appCheck' | 'now'>
): Promise<void> {
  if (applyCors(req, res)) return;

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, message: 'Method not allowed' });
    return;
  }

  if (process.env.ENFORCE_APP_CHECK === 'true') {
    const token = req.headers['x-firebase-appcheck'];
    if (typeof token !== 'string' || !token.trim() || !deps.appCheck) {
      res.status(401).json({ ok: false, message: 'Valid App Check token required.' });
      return;
    }
    try {
      await deps.appCheck.verifyToken(token.trim());
    } catch {
      res.status(401).json({ ok: false, message: 'Invalid App Check token.' });
      return;
    }
  }

  const nowMs = deps.now ? deps.now() : Date.now();
  const ipHash = hashIp(extractClientIp(req));
  const ipLimit = await deps.rateLimiter.consume(
    `media_ip:${shortHashPrefix(ipHash, 24)}`,
    60,
    60 * 1000,
    nowMs
  );

  if (!ipLimit.allowed) {
    res.status(429).json({ ok: false, message: 'Rate limit exceeded.' });
    return;
  }

  const body = parseJsonBody(req);
  const rawItemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
  const itemType = typeof body.itemType === 'string' ? body.itemType.trim() : '';
  const eventType = typeof body.eventType === 'string' ? body.eventType.trim() : '';
  const lang = typeof body.lang === 'string' && VALID_LANGS.has(body.lang) ? body.lang : undefined;

  if (!rawItemId || rawItemId.length > 160) {
    res.status(400).json({ ok: false, message: 'Valid itemId is required.' });
    return;
  }
  if (!VALID_ITEM_TYPES.has(itemType)) {
    res.status(400).json({ ok: false, message: 'itemType must be "recording" or "book".' });
    return;
  }
  if (!VALID_MEDIA_EVENTS.has(eventType)) {
    res.status(400).json({ ok: false, message: 'eventType must be "play" or "download".' });
    return;
  }

  const docId = sanitizeDocId(rawItemId);
  if (!docId) {
    res.status(400).json({ ok: false, message: 'Invalid itemId.' });
    return;
  }

  const updatePayload: Record<string, unknown> = {
    itemId: rawItemId,
    itemType,
    lastEventAt: FieldValue.serverTimestamp(),
    updatedAtMs: nowMs,
  };

  if (eventType === 'play') {
    updatePayload.plays = FieldValue.increment(1);
  } else {
    updatePayload.downloads = FieldValue.increment(1);
  }

  if (lang) {
    updatePayload.lang = lang;
  }

  await deps.db.collection('mediaStats').doc(docId).set(updatePayload, { merge: true });

  res.status(200).json({
    ok: true,
    itemId: rawItemId,
    eventType,
  });
}

/**
 * 4. exportUserData (authenticated callable — DPDP Act / GDPR export)
 */
export async function handleExportUserData(
  auth: CallableAuthContext | undefined,
  deps: Pick<HandlerDeps, 'db' | 'now'>
): Promise<{
  exportedAt: string;
  uid: string;
  profile: Record<string, unknown> | null;
  bookmarks: Array<Record<string, unknown>>;
  history: Array<Record<string, unknown>>;
  playlists: Array<Record<string, unknown>>;
}> {
  const caller = assertAuthenticatedUser(auth);
  const userRef = deps.db.collection('users').doc(caller.uid);

  const [profileSnap, bookmarksSnap, historySnap, playlistsSnap] = await Promise.all([
    userRef.get(),
    userRef.collection('bookmarks').get(),
    userRef.collection('history').get(),
    userRef.collection('playlists').get(),
  ]);

  const nowMs = deps.now ? deps.now() : Date.now();

  return {
    exportedAt: new Date(nowMs).toISOString(),
    uid: caller.uid,
    profile: profileSnap.exists ? (profileSnap.data() as Record<string, unknown>) : null,
    bookmarks: bookmarksSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    history: historySnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    playlists: playlistsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
  };
}

async function deleteCollectionDocs(
  db: Firestore,
  collectionRef: FirebaseFirestore.CollectionReference
): Promise<number> {
  let deleted = 0;
  const snap = await collectionRef.get();
  if (snap.empty) return 0;

  // Delete in batches of 400 (below Firestore 500 write limit)
  for (let i = 0; i < snap.docs.length; i += 400) {
    const chunk = snap.docs.slice(i, i + 400);
    const batch = db.batch();
    for (const doc of chunk) {
      batch.delete(doc.ref);
    }
    await batch.commit();
    deleted += chunk.length;
  }
  return deleted;
}

/**
 * 5. deleteUserAccount (authenticated callable — complete DPDP/GDPR erasure)
 */
export async function handleDeleteUserAccount(
  auth: CallableAuthContext | undefined,
  rawRequest: Partial<Request> | undefined,
  deps: Pick<HandlerDeps, 'db' | 'auth' | 'now'>
): Promise<{ deleted: boolean }> {
  const caller = assertAuthenticatedUser(auth);
  const userRef = deps.db.collection('users').doc(caller.uid);

  await Promise.all([
    deleteCollectionDocs(deps.db, userRef.collection('bookmarks')),
    deleteCollectionDocs(deps.db, userRef.collection('history')),
    deleteCollectionDocs(deps.db, userRef.collection('playlists')),
  ]);

  await userRef.delete();

  const ipHash = hashIp(extractClientIp(rawRequest));
  const nowMs = deps.now ? deps.now() : Date.now();
  await writeAuditLog(deps.db, {
    eventType: 'account_deleted',
    uid: caller.uid,
    ipHash,
    status: 'ok',
    provider:
      typeof caller.token?.firebase?.sign_in_provider === 'string'
        ? caller.token.firebase.sign_in_provider
        : null,
    nowMs,
  });

  await deps.auth.deleteUser(caller.uid);
  return { deleted: true };
}

/**
 * 6. getAdminDashboardStats (authenticated callable requiring admin == true custom claim)
 */
export async function handleGetAdminDashboardStats(
  auth: CallableAuthContext | undefined,
  deps: Pick<HandlerDeps, 'db' | 'now'>
): Promise<{
  generatedAt: string;
  summary: {
    totalPlays: number;
    totalDownloads: number;
    trackedItems: number;
    recentSignIns24h: number;
    recentAuditEvents: number;
  };
  topMedia: Array<{
    itemId: string;
    itemType: string;
    plays: number;
    downloads: number;
    lastEventAt: string | null;
    lang?: string;
  }>;
  recentAuditLogs: Array<{
    id: string;
    eventType: string;
    uid: string | null;
    ipHashPrefix: string;
    status: string;
    createdAt: string | null;
    provider?: string | null;
  }>;
}> {
  const caller = assertAuthenticatedUser(auth);
  if (caller.token?.admin !== true) {
    throw new HttpsError('permission-denied', 'Admin privileges are required.');
  }

  const nowMs = deps.now ? deps.now() : Date.now();
  const twentyFourHoursAgoMs = nowMs - 24 * 60 * 60 * 1000;

  const [mediaSnap, auditSnap] = await Promise.all([
    deps.db.collection('mediaStats').limit(500).get(),
    deps.db.collection('auditLogs').orderBy('createdAt', 'desc').limit(50).get(),
  ]);

  let totalPlays = 0;
  let totalDownloads = 0;

  const allMedia = mediaSnap.docs.map((doc) => {
    const d = doc.data();
    const plays = typeof d.plays === 'number' ? d.plays : 0;
    const downloads = typeof d.downloads === 'number' ? d.downloads : 0;
    totalPlays += plays;
    totalDownloads += downloads;
    return {
      itemId: typeof d.itemId === 'string' ? d.itemId : doc.id,
      itemType: typeof d.itemType === 'string' ? d.itemType : 'recording',
      plays,
      downloads,
      lastEventAt: serializeTimestamp(d.lastEventAt) ?? serializeTimestamp(d.updatedAtMs),
      ...(typeof d.lang === 'string' ? { lang: d.lang } : {}),
    };
  });

  allMedia.sort((a, b) => b.plays + b.downloads - (a.plays + a.downloads));

  let recentSignIns24h = 0;
  const recentAuditLogs = auditSnap.docs.map((doc) => {
    const d = doc.data();
    const createdIso = serializeTimestamp(d.createdAt);
    const createdMs = createdIso ? Date.parse(createdIso) : 0;
    if (d.eventType === 'sign_in_success' && createdMs >= twentyFourHoursAgoMs) {
      recentSignIns24h += 1;
    }

    // Strict privacy projection: never expose raw IP, raw email, or full IP hash
    const prefix =
      typeof d.ipHashPrefix === 'string' && d.ipHashPrefix.length > 0
        ? d.ipHashPrefix.slice(0, 12)
        : typeof d.ipHash === 'string'
          ? d.ipHash.slice(0, 12)
          : 'unknown';

    return {
      id: doc.id,
      eventType: typeof d.eventType === 'string' ? d.eventType : 'unknown',
      uid: typeof d.uid === 'string' ? d.uid : null,
      ipHashPrefix: prefix,
      status: typeof d.status === 'string' ? d.status : 'ok',
      createdAt: createdIso,
      provider: typeof d.provider === 'string' ? d.provider : null,
    };
  });

  return {
    generatedAt: new Date(nowMs).toISOString(),
    summary: {
      totalPlays,
      totalDownloads,
      trackedItems: allMedia.length,
      recentSignIns24h,
      recentAuditEvents: recentAuditLogs.length,
    },
    topMedia: allMedia.slice(0, 25),
    recentAuditLogs,
  };
}
