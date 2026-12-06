import test from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import { Timestamp } from 'firebase-admin/firestore';
import {
  handleDeleteUserAccount,
  handleExportUserData,
  handleGetAdminDashboardStats,
  handleLogAuthEvent,
  handleRecordMediaEvent,
  handleRequestSignInLink,
  sanitizeDocId,
  type HandlerDeps,
} from '../handlers';
import { InMemoryRateLimiter } from '../rateLimit';
import { extractClientIp, hashEmail, hashIp } from '../privacy';
import { resolveSafeContinueUrl } from '../config';

/**
 * Lightweight in-memory Firestore mock supporting the exact operations used by handlers:
 * collection/doc/get/set(merge + FieldValue.increment/serverTimestamp)/add/delete/batch/orderBy/limit.
 */
class MockFirestore {
  private readonly store = new Map<string, Record<string, unknown>>();
  private seq = 0;

  private resolveTransform(
    existing: Record<string, unknown> | undefined,
    incoming: Record<string, unknown>,
    merge: boolean
  ): Record<string, unknown> {
    const base: Record<string, unknown> = merge && existing ? { ...existing } : {};
    for (const [k, v] of Object.entries(incoming)) {
      const ctorName = v && typeof v === 'object' ? (v as { constructor?: { name?: string } }).constructor?.name : undefined;
      if (ctorName === 'NumericIncrementTransform' || (v && typeof v === 'object' && 'operand' in (v as Record<string, unknown>))) {
        const operand = Number((v as { operand?: unknown }).operand ?? 1);
        const prev = typeof base[k] === 'number' ? (base[k] as number) : 0;
        base[k] = prev + operand;
      } else if (ctorName === 'ServerTimestampTransform') {
        base[k] = Timestamp.fromMillis(Date.now());
      } else {
        base[k] = v;
      }
    }
    return base;
  }

  getDocData(path: string): Record<string, unknown> | undefined {
    return this.store.get(path);
  }

  listPrefix(prefix: string): Array<{ id: string; path: string; data: Record<string, unknown> }> {
    const results: Array<{ id: string; path: string; data: Record<string, unknown> }> = [];
    const expectedDepth = prefix.split('/').length + 1;
    for (const [path, data] of this.store.entries()) {
      if (path.startsWith(`${prefix}/`) && path.split('/').length === expectedDepth) {
        const id = path.slice(prefix.length + 1);
        results.push({ id, path, data });
      }
    }
    return results;
  }

  collection(colPath: string): unknown {
    const self = this;
    const makeQuery = (orderField?: string, orderDir: 'asc' | 'desc' = 'asc', limitCount?: number) => ({
      orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
        return makeQuery(field, dir, limitCount);
      },
      limit(n: number) {
        return makeQuery(orderField, orderDir, n);
      },
      async get() {
        let items = self.listPrefix(colPath);
        if (orderField) {
          items.sort((a, b) => {
            const av = a.data[orderField];
            const bv = b.data[orderField];
            const am = av instanceof Timestamp ? av.toMillis() : Number(av ?? 0);
            const bm = bv instanceof Timestamp ? bv.toMillis() : Number(bv ?? 0);
            return orderDir === 'desc' ? bm - am : am - bm;
          });
        }
        if (typeof limitCount === 'number') {
          items = items.slice(0, limitCount);
        }
        const docs = items.map((item) => ({
          id: item.id,
          ref: self.docRef(item.path),
          exists: true,
          data: () => ({ ...item.data }),
        }));
        return { empty: docs.length === 0, docs };
      },
    });

    return {
      ...makeQuery(),
      doc(docId?: string) {
        const id = docId ?? `auto_${++self.seq}`;
        return self.docRef(`${colPath}/${id}`);
      },
      async add(data: Record<string, unknown>) {
        const id = `auto_${++self.seq}`;
        const path = `${colPath}/${id}`;
        self.store.set(path, { ...data });
        return self.docRef(path);
      },
    };
  }

  private docRef(path: string): unknown {
    const self = this;
    const id = path.split('/').pop() ?? '';
    return {
      id,
      path,
      collection(sub: string) {
        return self.collection(`${path}/${sub}`);
      },
      async get() {
        const data = self.store.get(path);
        return {
          id,
          exists: data !== undefined,
          data: () => (data ? { ...data } : undefined),
        };
      },
      async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
        const merged = self.resolveTransform(self.store.get(path), data, Boolean(opts?.merge));
        self.store.set(path, merged);
      },
      async delete() {
        self.store.delete(path);
      },
    };
  }

  batch() {
    const ops: Array<() => void> = [];
    const self = this;
    return {
      delete(ref: { path: string }) {
        ops.push(() => {
          self.store.delete(ref.path);
        });
      },
      async commit() {
        for (const op of ops) op();
      },
    };
  }
}

function createMockRes() {
  let statusCode = 200;
  let body: unknown = undefined;
  const headers: Record<string, string> = {};

  const res = {
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
      return res;
    },
    send(payload: unknown) {
      body = payload;
      return res;
    },
  } as unknown as Response;

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body as Record<string, unknown>,
    getHeaders: () => headers,
  };
}

function createMockReq(overrides: Partial<Request> = {}): Request {
  return {
    method: 'POST',
    headers: { origin: 'https://gurmat-sidhant-dev.web.app', 'x-forwarded-for': '203.0.113.42, 10.0.0.1' },
    body: {},
    ...overrides,
  } as unknown as Request;
}

test('privacy helpers hash IPs and emails without leaking raw values', () => {
  const ip = extractClientIp({ headers: { 'x-forwarded-for': '198.51.100.7, 10.0.0.2' } });
  assert.equal(ip, '198.51.100.7');

  const h1 = hashIp('198.51.100.7', 'test-salt');
  const h2 = hashIp('198.51.100.7', 'test-salt');
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);
  assert.ok(!h1.includes('198.51.100.7'));

  const eh1 = hashEmail('User@Example.COM ', 'test-salt');
  const eh2 = hashEmail('user@example.com', 'test-salt');
  assert.equal(eh1, eh2);
  assert.ok(!eh1.includes('example.com'));
});

test('resolveSafeContinueUrl blocks untrusted external redirect origins', () => {
  assert.equal(
    resolveSafeContinueUrl('https://gurmat-sidhant-dev.web.app/pa/account'),
    'https://gurmat-sidhant-dev.web.app/pa/account'
  );
  assert.equal(
    resolveSafeContinueUrl('https://evil.example.com/phish'),
    'https://gurmat-sidhant-dev.web.app/pa/account'
  );
});

test('requestSignInLink generates link, writes hashed-IP audit logs with 180-day TTL, and enforces rate limit', async () => {
  const mockDb = new MockFirestore();
  const rateLimiter = new InMemoryRateLimiter();
  const fixedNow = Date.UTC(2026, 5, 1, 12, 0, 0);
  const sentEmails: Array<{ to: string; signInLink: string }> = [];

  const deps: HandlerDeps = {
    db: mockDb as unknown as HandlerDeps['db'],
    auth: {
      async generateSignInWithEmailLink(email, settings) {
        return `https://gurmat-sidhant-dev.firebaseapp.com/__/auth/action?continueUrl=${encodeURIComponent(settings.url)}&email=${encodeURIComponent(email)}`;
      },
      async deleteUser() {},
    },
    emailAdapter: {
      async sendSignInLink(payload) {
        sentEmails.push({ to: payload.to, signInLink: payload.signInLink });
        return { sent: true, provider: 'resend', messageId: 'msg_123' };
      },
    },
    rateLimiter,
    now: () => fixedNow,
  };

  // Valid request
  const mock1 = createMockRes();
  await handleRequestSignInLink(
    createMockReq({
      body: { email: 'sevadar@example.org', continueUrl: 'https://gurmat-sidhant-dev.web.app/pa/account' },
    }),
    mock1.res,
    deps
  );

  assert.equal(mock1.getStatus(), 200);
  assert.equal(mock1.getBody().ok, true);
  assert.equal(mock1.getBody().status, 'sent');
  assert.equal(sentEmails.length, 1);

  const logs = mockDb.listPrefix('auditLogs');
  assert.equal(logs.length, 2);
  const eventTypes = logs.map((l) => l.data.eventType).sort();
  assert.deepEqual(eventTypes, ['link_requested', 'link_sent']);

  for (const log of logs) {
    // Never store raw IP or raw email
    const serialized = JSON.stringify(log.data);
    assert.ok(!serialized.includes('203.0.113.42'));
    assert.ok(!serialized.includes('sevadar@example.org'));
    assert.equal(typeof log.data.ipHash, 'string');
    assert.equal((log.data.ipHashPrefix as string).length, 12);
    const expiresAt = log.data.expiresAt as Timestamp;
    const ttlDays = Math.round((expiresAt.toMillis() - fixedNow) / (24 * 60 * 60 * 1000));
    assert.equal(ttlDays, 180);
  }

  // Trigger email rate limit (5 allowed per 15 min -> 6th returns 429)
  for (let i = 0; i < 4; i++) {
    const r = createMockRes();
    await handleRequestSignInLink(
      createMockReq({ body: { email: 'sevadar@example.org' } }),
      r.res,
      deps
    );
    assert.equal(r.getStatus(), 200);
  }

  const rateLimitedRes = createMockRes();
  await handleRequestSignInLink(
    createMockReq({ body: { email: 'sevadar@example.org' } }),
    rateLimitedRes.res,
    deps
  );
  assert.equal(rateLimitedRes.getStatus(), 429);
  assert.equal(rateLimitedRes.getBody().status, 'rate_limited');

  const allLogs = mockDb.listPrefix('auditLogs');
  assert.ok(allLogs.some((l) => l.data.eventType === 'link_rate_limited'));
});

test('recordMediaEvent increments plays/downloads atomically and accepts sendBeacon text/plain JSON', async () => {
  const mockDb = new MockFirestore();
  const rateLimiter = new InMemoryRateLimiter();
  const deps = {
    db: mockDb as unknown as HandlerDeps['db'],
    rateLimiter,
    now: () => Date.UTC(2026, 5, 1, 12, 0, 0),
  };

  // Play event via application/json
  const r1 = createMockRes();
  await handleRecordMediaEvent(
    createMockReq({
      body: { itemId: 'kirtan/track-01', itemType: 'recording', eventType: 'play', lang: 'pa' },
    }),
    r1.res,
    deps
  );
  assert.equal(r1.getStatus(), 200);
  assert.equal(r1.getBody().ok, true);

  // Second play + download via sendBeacon string body
  const r2 = createMockRes();
  await handleRecordMediaEvent(
    createMockReq({
      body: JSON.stringify({
        itemId: 'kirtan/track-01',
        itemType: 'recording',
        eventType: 'play',
        lang: 'pa',
      }),
    }),
    r2.res,
    deps
  );
  assert.equal(r2.getStatus(), 200);

  const r3 = createMockRes();
  await handleRecordMediaEvent(
    createMockReq({
      body: { itemId: 'kirtan/track-01', itemType: 'recording', eventType: 'download', lang: 'pa' },
    }),
    r3.res,
    deps
  );
  assert.equal(r3.getStatus(), 200);

  const doc = mockDb.getDocData(`mediaStats/${sanitizeDocId('kirtan/track-01')}`);
  assert.ok(doc);
  assert.equal(doc.plays, 2);
  assert.equal(doc.downloads, 1);
  assert.equal(doc.itemType, 'recording');

  // Invalid itemType rejected
  const rBad = createMockRes();
  await handleRecordMediaEvent(
    createMockReq({ body: { itemId: 'x', itemType: 'invalid', eventType: 'play' } }),
    rBad.res,
    deps
  );
  assert.equal(rBad.getStatus(), 400);
});

test('logAuthEvent, exportUserData, deleteUserAccount, and getAdminDashboardStats enforce auth/admin and privacy', async () => {
  const mockDb = new MockFirestore();
  const deletedUids: string[] = [];
  const fixedNow = Date.UTC(2026, 5, 1, 12, 0, 0);

  const deps: HandlerDeps = {
    db: mockDb as unknown as HandlerDeps['db'],
    auth: {
      async generateSignInWithEmailLink() {
        return 'https://example.com';
      },
      async deleteUser(uid) {
        deletedUids.push(uid);
      },
    },
    emailAdapter: {
      async sendSignInLink() {
        return { sent: false, provider: 'dev_fallback' };
      },
    },
    rateLimiter: new InMemoryRateLimiter(),
    now: () => fixedNow,
  };

  const userAuth = {
    uid: 'user-123',
    token: { firebase: { sign_in_provider: 'google.com' } },
  };
  const adminAuth = {
    uid: 'admin-1',
    token: { admin: true, firebase: { sign_in_provider: 'google.com' } },
  };

  // Unauthenticated rejected
  await assert.rejects(() => handleLogAuthEvent({ eventType: 'sign_in_success' }, undefined, undefined, deps));

  // Authenticated sign_in_success logged
  const logRes = await handleLogAuthEvent(
    { eventType: 'sign_in_success' },
    userAuth,
    createMockReq(),
    deps
  );
  assert.equal(logRes.logged, true);

  // Seed user data & media stats
  const userDoc = (mockDb.collection('users') as { doc: (id: string) => { set: (d: Record<string, unknown>) => Promise<void>; collection: (s: string) => { doc: (id: string) => { set: (d: Record<string, unknown>) => Promise<void> } } } }).doc('user-123');
  await userDoc.set({ theme: 'saffron', lang: 'pa' });
  await userDoc.collection('bookmarks').doc('gdms-ch01').set({ id: 'gdms-ch01', title: 'Ch 1' });
  await userDoc.collection('history').doc('rec-1').set({ id: 'rec-1', positionSec: 42 });
  await userDoc.collection('playlists').doc('pl-1').set({ id: 'pl-1', name: 'Morning', trackIds: ['rec-1'] });

  const mediaDoc = (mockDb.collection('mediaStats') as { doc: (id: string) => { set: (d: Record<string, unknown>) => Promise<void> } }).doc('rec-1');
  await mediaDoc.set({ itemId: 'rec-1', itemType: 'recording', plays: 10, downloads: 3, lastEventAt: Timestamp.fromMillis(fixedNow) });

  // Export user data
  const exported = await handleExportUserData(userAuth, deps);
  assert.equal(exported.uid, 'user-123');
  assert.equal(exported.bookmarks.length, 1);
  assert.equal(exported.history.length, 1);
  assert.equal(exported.playlists.length, 1);

  // Non-admin denied admin stats
  await assert.rejects(() => handleGetAdminDashboardStats(userAuth, deps));

  // Admin receives summary + topMedia + sanitized auditLogs (no raw IPs)
  const adminStats = await handleGetAdminDashboardStats(adminAuth, deps);
  assert.equal(adminStats.summary.totalPlays, 10);
  assert.equal(adminStats.summary.totalDownloads, 3);
  assert.equal(adminStats.summary.recentSignIns24h, 1);
  assert.equal(adminStats.topMedia[0].itemId, 'rec-1');
  assert.equal(adminStats.recentAuditLogs.length, 1);
  assert.equal(adminStats.recentAuditLogs[0].ipHashPrefix.length, 12);
  assert.ok(!JSON.stringify(adminStats).includes('203.0.113.42'));

  // Delete user account removes profile + all subcollections + Auth user
  const delRes = await handleDeleteUserAccount(userAuth, createMockReq(), deps);
  assert.equal(delRes.deleted, true);
  assert.deepEqual(deletedUids, ['user-123']);
  assert.equal(mockDb.getDocData('users/user-123'), undefined);
  assert.equal(mockDb.listPrefix('users/user-123/bookmarks').length, 0);
  assert.equal(mockDb.listPrefix('users/user-123/history').length, 0);
  assert.equal(mockDb.listPrefix('users/user-123/playlists').length, 0);
});
