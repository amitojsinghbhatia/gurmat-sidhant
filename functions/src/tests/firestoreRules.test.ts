import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const RULES_PATH = path.join(REPO_ROOT, 'firestore.rules');
const INDEXES_PATH = path.join(REPO_ROOT, 'firestore.indexes.json');

test('firestore.rules and firestore.indexes.json static security invariants', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /sign_in_provider\s*!=\s*'anonymous'/);
  assert.match(rules, /match \/users\/\{uid\}/);
  assert.match(rules, /match \/bookmarks\/\{bookmarkId\}/);
  assert.match(rules, /match \/history\/\{historyId\}/);
  assert.match(rules, /match \/playlists\/\{playlistId\}/);
  assert.match(rules, /match \/auditLogs\/\{logId\}[\s\S]*allow read:\s*if isAdmin\(\);[\s\S]*allow write:\s*if false;/);
  assert.match(rules, /match \/mediaStats\/\{itemId\}[\s\S]*allow read:\s*if isAdmin\(\);[\s\S]*allow write:\s*if false;/);
  assert.match(rules, /match \/\{document=\*\*\}[\s\S]*allow read, write:\s*if false;/);

  const indexes = JSON.parse(fs.readFileSync(INDEXES_PATH, 'utf8')) as {
    indexes: unknown[];
    fieldOverrides: Array<{ collectionGroup: string; fieldPath: string; ttl?: boolean }>;
  };
  assert.ok(Array.isArray(indexes.indexes) && indexes.indexes.length >= 2);
  const auditTtl = indexes.fieldOverrides.find(
    (f) => f.collectionGroup === 'auditLogs' && f.fieldPath === 'expiresAt'
  );
  assert.equal(auditTtl?.ttl, true);
});

const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST;

test(
  'Firestore emulator security rules tests (anonymous, own-uid, cross-uid, schema validation, admin)',
  { skip: !EMULATOR_HOST ? 'FIRESTORE_EMULATOR_HOST not set; run via firebase emulators:exec' : false },
  async (t) => {
    const [host, portStr] = (EMULATOR_HOST || '127.0.0.1:8080').split(':');
    const port = Number(portStr) || 8080;

    const testEnv: RulesTestEnvironment = await initializeTestEnvironment({
      projectId: 'gurmat-sidhant-dev',
      firestore: {
        host,
        port,
        rules: fs.readFileSync(RULES_PATH, 'utf8'),
      },
    });

    t.after(async () => {
      await testEnv.cleanup();
    });

    await testEnv.clearFirestore();

    // Seed admin-readable docs bypassing rules
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'auditLogs/log-1'), {
        eventType: 'sign_in_success',
        ipHashPrefix: 'abcdef123456',
        status: 'ok',
        createdAt: Date.now(),
      });
      await setDoc(doc(db, 'mediaStats/track-1'), {
        itemId: 'track-1',
        itemType: 'recording',
        plays: 5,
        downloads: 1,
      });
      await setDoc(doc(db, 'users/alice'), {
        displayName: 'Alice',
        lang: 'pa',
        theme: 'parchment',
        updatedAt: Date.now(),
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const fbAnonDb = testEnv
      .authenticatedContext('anon-uid', { firebase: { sign_in_provider: 'anonymous' } })
      .firestore();
    const aliceDb = testEnv
      .authenticatedContext('alice', { firebase: { sign_in_provider: 'google.com' } })
      .firestore();
    const bobDb = testEnv
      .authenticatedContext('bob', { firebase: { sign_in_provider: 'google.com' } })
      .firestore();
    const adminDb = testEnv
      .authenticatedContext('admin-user', {
        admin: true,
        firebase: { sign_in_provider: 'google.com' },
      })
      .firestore();

    await t.test('anonymous visitors and anonymous-auth tokens have zero Firestore access', async () => {
      await assertFails(getDoc(doc(anonDb, 'users/alice')));
      await assertFails(setDoc(doc(anonDb, 'users/anon'), { theme: 'parchment', updatedAt: Date.now() }));
      await assertFails(getDoc(doc(anonDb, 'auditLogs/log-1')));
      await assertFails(getDoc(doc(anonDb, 'mediaStats/track-1')));
      await assertFails(setDoc(doc(fbAnonDb, 'users/anon-uid'), { theme: 'parchment', updatedAt: Date.now() }));
    });

    await t.test('signed-in user can read/write/delete own profile, bookmarks, history, playlists with valid schema', async () => {
      const now = Date.now();
      await assertSucceeds(getDoc(doc(aliceDb, 'users/alice')));
      await assertSucceeds(
        setDoc(doc(aliceDb, 'users/alice/bookmarks/ch01'), {
          id: 'ch01',
          itemType: 'chapter',
          title: 'Chapter 1',
          url: '/pa/books/gdms/ch01',
          lang: 'pa',
          isFavorite: true,
          createdAt: now,
          updatedAt: now,
        })
      );
      await assertSucceeds(
        setDoc(doc(aliceDb, 'users/alice/bookmarks/rec-01'), {
          id: 'rec-01',
          itemType: 'recording',
          title: 'Shabad 1',
          url: '/pa/kirtan/track/rec-01',
          artist: 'Dr. Kartar Singh Ji',
          audioUrl: 'https://media.example.org/audio/rec-01.mp3',
          lang: 'pa',
          isFavorite: true,
          createdAt: now,
          updatedAt: now,
        })
      );
      await assertSucceeds(
        setDoc(doc(aliceDb, 'users/alice/history/track-1'), {
          id: 'track-1',
          itemType: 'recording',
          title: 'Shabad 1',
          artist: 'Dr. Kartar Singh Ji',
          positionSec: 120.5,
          durationSec: 600,
          lang: 'pa',
          updatedAt: now,
        })
      );
      await assertSucceeds(
        setDoc(doc(aliceDb, 'users/alice/history/gdms__ch01'), {
          id: 'gdms__ch01',
          itemType: 'chapter',
          title: 'ਗੁਰਮਤਿ ਦਰਸ਼ਨ - ਅਧਿਆਇ ੧',
          url: '/pa/books/gdms/ch01',
          progressPct: 62.5,
          scrollY: 1480,
          lang: 'pa',
          updatedAt: now,
        })
      );
      // Wave 9: listened, lastListenedAt, listenCount, annotation on recording history
      await assertSucceeds(
        setDoc(doc(aliceDb, 'users/alice/history/track-listened'), {
          id: 'track-listened',
          itemType: 'recording',
          title: 'Daya Karo Basaho Man Aaye',
          url: '/pa/kirtan/track/track-listened',
          positionSec: 320,
          durationSec: 400,
          listened: true,
          lastListenedAt: now,
          listenCount: 2,
          annotation: 'Listen again at 05:20 — deeply moving explanation.',
          lang: 'pa',
          updatedAt: now,
        })
      );
      // Clearing listened (listened: false, lastListenedAt: null) while keeping annotation
      await assertSucceeds(
        setDoc(doc(aliceDb, 'users/alice/history/track-listened'), {
          id: 'track-listened',
          itemType: 'recording',
          title: 'Daya Karo Basaho Man Aaye',
          listened: false,
          lastListenedAt: null,
          listenCount: 2,
          annotation: 'Listen again at 05:20 — deeply moving explanation.',
          updatedAt: now + 1000,
        })
      );
      // All 8 supported themes accepted on user profile
      for (const theme of [
        'parchment',
        'saffron',
        'night',
        'minimal',
        'obsidian',
        'heritage',
        'gothic',
        'cathedral',
      ]) {
        await assertSucceeds(
          setDoc(doc(aliceDb, 'users/alice'), { theme, lang: 'pa', updatedAt: now })
        );
      }
      await assertSucceeds(
        setDoc(doc(aliceDb, 'users/alice/playlists/morning'), {
          id: 'morning',
          name: 'Morning Nitnem',
          trackIds: ['track-1'],
          createdAt: now,
          updatedAt: now,
        })
      );
      await assertSucceeds(deleteDoc(doc(aliceDb, 'users/alice/playlists/morning')));
    });

    await t.test('strict schema/size validation rejects invalid user writes', async () => {
      const now = Date.now();
      // Unexpected extra field on profile
      await assertFails(
        setDoc(doc(aliceDb, 'users/alice'), { theme: 'parchment', admin: true, updatedAt: now })
      );
      // Unknown theme rejected
      await assertFails(
        setDoc(doc(aliceDb, 'users/alice'), { theme: 'neon-invalid', updatedAt: now })
      );
      // Mismatched bookmark id vs docId
      await assertFails(
        setDoc(doc(aliceDb, 'users/alice/bookmarks/ch01'), {
          id: 'wrong-id',
          itemType: 'chapter',
          title: 'Chapter 1',
          url: '/pa/books/gdms/ch01',
          updatedAt: now,
        })
      );
      // Out-of-range positionSec
      await assertFails(
        setDoc(doc(aliceDb, 'users/alice/history/track-1'), {
          id: 'track-1',
          itemType: 'recording',
          title: 'Shabad',
          positionSec: -5,
          updatedAt: now,
        })
      );
      // Out-of-range chapter progressPct (> 100)
      await assertFails(
        setDoc(doc(aliceDb, 'users/alice/history/gdms__ch02'), {
          id: 'gdms__ch02',
          itemType: 'chapter',
          title: 'Chapter 2',
          progressPct: 105,
          updatedAt: now,
        })
      );
      // Negative scrollY
      await assertFails(
        setDoc(doc(aliceDb, 'users/alice/history/gdms__ch03'), {
          id: 'gdms__ch03',
          itemType: 'chapter',
          title: 'Chapter 3',
          scrollY: -10,
          updatedAt: now,
        })
      );
      // Missing all progress indicators (positionSec / progressPct / scrollY / listened / annotation)
      await assertFails(
        setDoc(doc(aliceDb, 'users/alice/history/gdms__ch04'), {
          id: 'gdms__ch04',
          itemType: 'chapter',
          title: 'Chapter 4',
          updatedAt: now,
        })
      );
      // Wave 9: annotation > 2000 chars rejected
      await assertFails(
        setDoc(doc(aliceDb, 'users/alice/history/track-long-note'), {
          id: 'track-long-note',
          itemType: 'recording',
          title: 'Shabad',
          annotation: 'a'.repeat(2001),
          updatedAt: now,
        })
      );
      // Wave 9: listenCount < 0 rejected
      await assertFails(
        setDoc(doc(aliceDb, 'users/alice/history/track-neg-count'), {
          id: 'track-neg-count',
          itemType: 'recording',
          title: 'Shabad',
          listened: true,
          listenCount: -1,
          updatedAt: now,
        })
      );
      // Wave 9: listenCount > 100000 rejected
      await assertFails(
        setDoc(doc(aliceDb, 'users/alice/history/track-huge-count'), {
          id: 'track-huge-count',
          itemType: 'recording',
          title: 'Shabad',
          listened: true,
          listenCount: 100001,
          updatedAt: now,
        })
      );
      // Wave 9: non-bool listened rejected
      await assertFails(
        setDoc(doc(aliceDb, 'users/alice/history/track-bad-bool'), {
          id: 'track-bad-bool',
          itemType: 'recording',
          title: 'Shabad',
          listened: 'yes',
          updatedAt: now,
        })
      );
    });

    await t.test('cross-uid access is denied', async () => {
      await assertFails(getDoc(doc(bobDb, 'users/alice')));
      await assertFails(getDoc(doc(bobDb, 'users/alice/bookmarks/ch01')));
      await assertFails(getDoc(doc(bobDb, 'users/alice/history/track-listened')));
      await assertFails(
        setDoc(doc(bobDb, 'users/alice/history/track-listened'), {
          id: 'track-listened',
          itemType: 'recording',
          title: 'Tamper',
          annotation: 'Unauthorized edit',
          updatedAt: Date.now(),
        })
      );
      await assertFails(
        setDoc(doc(bobDb, 'users/alice/bookmarks/evil'), {
          id: 'evil',
          itemType: 'chapter',
          title: 'Hack',
          url: '/pa',
          updatedAt: Date.now(),
        })
      );
    });

    await t.test('auditLogs and mediaStats are admin-read only and never client-writable', async () => {
      await assertFails(getDoc(doc(aliceDb, 'auditLogs/log-1')));
      await assertFails(getDoc(doc(aliceDb, 'mediaStats/track-1')));
      await assertFails(setDoc(doc(aliceDb, 'auditLogs/log-2'), { eventType: 'fake' }));
      await assertFails(setDoc(doc(aliceDb, 'mediaStats/track-2'), { plays: 999 }));

      // Admin can read, still cannot write
      await assertSucceeds(getDoc(doc(adminDb, 'auditLogs/log-1')));
      await assertSucceeds(getDoc(doc(adminDb, 'mediaStats/track-1')));
      await assertFails(setDoc(doc(adminDb, 'auditLogs/log-2'), { eventType: 'fake' }));
      await assertFails(setDoc(doc(adminDb, 'mediaStats/track-2'), { plays: 999 }));
    });
  }
);
