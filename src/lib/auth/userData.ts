import { getFirebaseAuth, getFirebaseDb, hasAuthHint } from './firebase';
import {
  computeNextListenedRecord,
  MAX_LISTEN_COUNT,
  mergeListenedDates,
  normalizeListenedDates,
} from '../listenedHistory';
export { waitForAuthReady } from './authClient';

export const BOOKMARKS_STORAGE_KEY = 'gs_bookmarks_v1';
export const HISTORY_STORAGE_KEY = 'gs_history_v1';
export const PLAYLISTS_STORAGE_KEY = 'gs_playlists_v1';
export const USER_DATA_CHANGE_EVENT = 'gs:userdata-change';

const LOCAL_HISTORY_THROTTLE_MS = 3_000;
const HISTORY_CLOUD_THROTTLE_MS = 20_000;
const MAX_PLAYLIST_TRACKS = 200;
const MAX_LOCAL_HISTORY_ITEMS = 500;
const MAX_ANNOTATION_LENGTH = 2000;

export type BookmarkItemType = 'chapter' | 'recording' | 'book';
export type HistoryItemType = 'recording' | 'chapter';
export type ContentLang = 'pa' | 'hi' | 'en';

export interface BookmarkItem {
  id: string;
  itemType: BookmarkItemType;
  title: string;
  url: string;
  subtitle?: string;
  artist?: string;
  audioUrl?: string;
  lang?: ContentLang;
  isFavorite?: boolean;
  createdAt: number;
  updatedAt: number;
}

export type BookmarkInput = Omit<BookmarkItem, 'createdAt' | 'updatedAt'>;

export interface ToggleBookmarkResult {
  bookmarked: boolean;
  item?: BookmarkItem;
}

export interface HistoryItem {
  id: string;
  itemType: HistoryItemType;
  title: string;
  artist?: string;
  audioUrl?: string;
  url?: string;
  positionSec?: number;
  durationSec?: number;
  progressPct?: number;
  scrollY?: number;
  listened?: boolean;
  lastListenedAt?: number;
  listenedDates?: number[];
  listenCount?: number;
  annotation?: string;
  lang?: ContentLang;
  updatedAt: number;
}

export type HistoryInput = Omit<HistoryItem, 'updatedAt'>;
export type ReadingProgressInput = Omit<HistoryItem, 'itemType' | 'updatedAt'>;

export interface MarkRecordingListenedInput {
  id: string;
  title: string;
  url?: string;
  audioUrl?: string;
  durationSec?: number;
  lang?: ContentLang;
  artist?: string;
  lastListenedAt?: number;
  incrementCount?: boolean;
}

export interface SaveRecordingAnnotationInput {
  id: string;
  title: string;
  url?: string;
  audioUrl?: string;
  durationSec?: number;
  lang?: ContentLang;
  artist?: string;
  annotation: string;
}

export interface PlaylistTrack {
  id: string;
  title: string;
  artist?: string;
  audioUrl?: string;
}

/** Backwards-compatible alias for PlaylistTrack. */
export type PlaylistTrackRef = PlaylistTrack;

export interface PlaylistItem {
  id: string;
  name: string;
  trackIds: string[];
  tracks?: PlaylistTrack[];
  createdAt: number;
  updatedAt: number;
}

const lastLocalHistoryWriteMs = new Map<string, number>();
const lastCloudHistoryWriteMs = new Map<string, number>();

export function toSafeDocId(raw: string): string {
  return raw
    .trim()
    .replace(/\//g, '__')
    .replace(/[^a-zA-Z0-9._:-]/g, '_')
    .slice(0, 160);
}

function readLocalArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocalArray<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

function emitUserDataChange(section: 'bookmarks' | 'history' | 'playlists' | 'all'): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(USER_DATA_CHANGE_EVENT, { detail: { section } }));
  } catch {
    // Ignore event dispatch errors
  }
}

/**
 * Returns the active signed-in UID ONLY when `gs_auth_hint` is present.
 * When absent, returns `null` immediately with zero Firebase SDK imports.
 * When present, waits for `auth.authStateReady()` so early page loads never race Auth init.
 */
async function getSignedInUid(): Promise<string | null> {
  if (!hasAuthHint()) return null;
  const auth = await getFirebaseAuth();
  if (!auth) return null;
  if (typeof auth.authStateReady === 'function') {
    try {
      await auth.authStateReady();
    } catch {
      // Ignore authStateReady error and inspect currentUser
    }
  }
  const user = auth.currentUser;
  if (!user || user.isAnonymous) return null;
  return user.uid;
}

function sanitizeBookmarkForCloud(item: BookmarkItem): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  return {
    id: safeId,
    itemType: item.itemType,
    title: item.title.slice(0, 300),
    url: item.url.slice(0, 500),
    ...(item.subtitle ? { subtitle: item.subtitle.slice(0, 300) } : {}),
    ...(item.artist ? { artist: item.artist.slice(0, 200) } : {}),
    ...(item.audioUrl ? { audioUrl: item.audioUrl.slice(0, 1000) } : {}),
    ...(item.lang ? { lang: item.lang } : {}),
    isFavorite: item.isFavorite ?? true,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function clampOptionalNumber(
  value: number | undefined,
  min: number,
  max: number
): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.max(min, Math.min(max, value));
}

function normalizeHistoryFromCloud(raw: Record<string, unknown>): HistoryItem {
  const item: HistoryItem = {
    id: String(raw.id ?? ''),
    itemType: raw.itemType === 'chapter' ? 'chapter' : 'recording',
    title: String(raw.title ?? ''),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
  if (typeof raw.artist === 'string' && raw.artist) item.artist = raw.artist;
  if (typeof raw.audioUrl === 'string' && raw.audioUrl) item.audioUrl = raw.audioUrl;
  if (typeof raw.url === 'string' && raw.url) item.url = raw.url;
  if (typeof raw.positionSec === 'number') item.positionSec = raw.positionSec;
  if (typeof raw.durationSec === 'number') item.durationSec = raw.durationSec;
  if (typeof raw.progressPct === 'number') item.progressPct = raw.progressPct;
  if (typeof raw.scrollY === 'number') item.scrollY = raw.scrollY;
  if (typeof raw.listened === 'boolean') item.listened = raw.listened;
  if (typeof raw.lastListenedAt === 'number') item.lastListenedAt = raw.lastListenedAt;
  if (Array.isArray(raw.listenedDates)) {
    item.listenedDates = normalizeListenedDates(raw.listenedDates);
  }
  if (typeof raw.listenCount === 'number') item.listenCount = raw.listenCount;
  if (typeof raw.annotation === 'string' && raw.annotation.length > 0) {
    item.annotation = raw.annotation;
  }
  if (raw.lang === 'pa' || raw.lang === 'hi' || raw.lang === 'en') {
    item.lang = raw.lang;
  }
  return item;
}

function sanitizeHistoryForCloud(
  item: HistoryItem,
  options?: { clearLastListenedAt?: boolean; clearAnnotation?: boolean }
): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  const clampedPos = clampOptionalNumber(item.positionSec, 0, 86400);
  const clampedDur = clampOptionalNumber(item.durationSec, 0, 86400);
  const clampedPct = clampOptionalNumber(item.progressPct, 0, 100);
  const clampedScrollY = clampOptionalNumber(item.scrollY, 0, 1_000_000);
  const clampedListenCount = clampOptionalNumber(item.listenCount, 0, MAX_LISTEN_COUNT);
  const cleanAnnotation =
    typeof item.annotation === 'string' && item.annotation.trim().length > 0
      ? item.annotation.trim().slice(0, MAX_ANNOTATION_LENGTH)
      : undefined;
  const lastListenedAt =
    typeof item.lastListenedAt === 'number' && Number.isFinite(item.lastListenedAt)
      ? item.lastListenedAt
      : undefined;

  const hasAnySignal =
    clampedPos !== undefined ||
    clampedPct !== undefined ||
    clampedScrollY !== undefined ||
    typeof item.listened === 'boolean' ||
    cleanAnnotation !== undefined;

  const payload: Record<string, unknown> = {
    id: safeId,
    itemType: item.itemType,
    title: item.title.slice(0, 300),
    ...(item.artist ? { artist: item.artist.slice(0, 200) } : {}),
    ...(item.audioUrl ? { audioUrl: item.audioUrl.slice(0, 1000) } : {}),
    ...(item.url ? { url: item.url.slice(0, 500) } : {}),
    ...(clampedPos !== undefined
      ? { positionSec: clampedPos }
      : !hasAnySignal && item.itemType === 'recording'
        ? { positionSec: 0 }
        : {}),
    ...(clampedDur !== undefined ? { durationSec: clampedDur } : {}),
    ...(clampedPct !== undefined
      ? { progressPct: clampedPct }
      : !hasAnySignal && item.itemType === 'chapter'
        ? { progressPct: 0 }
        : {}),
    ...(clampedScrollY !== undefined ? { scrollY: clampedScrollY } : {}),
    ...(typeof item.listened === 'boolean' ? { listened: item.listened } : {}),
    ...(options?.clearLastListenedAt
      ? { lastListenedAt: null, listenedDates: [], listenCount: 0 }
      : {
          ...(lastListenedAt !== undefined ? { lastListenedAt } : {}),
          ...(Array.isArray(item.listenedDates)
            ? { listenedDates: normalizeListenedDates(item.listenedDates) }
            : {}),
          ...(clampedListenCount !== undefined
            ? { listenCount: Math.floor(clampedListenCount) }
            : {}),
        }),
    ...(options?.clearAnnotation
      ? { annotation: null }
      : cleanAnnotation !== undefined
        ? { annotation: cleanAnnotation }
        : {}),
    ...(item.lang ? { lang: item.lang } : {}),
    updatedAt: item.updatedAt,
  };

  return payload;
}

function sanitizePlaylistForCloud(item: PlaylistItem): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  const trackIds = Array.from(new Set(item.trackIds)).slice(0, MAX_PLAYLIST_TRACKS);
  const tracks = item.tracks ? item.tracks.slice(0, MAX_PLAYLIST_TRACKS) : undefined;
  return {
    id: safeId,
    name: item.name.trim().slice(0, 120) || 'Playlist',
    trackIds,
    ...(tracks ? { tracks } : {}),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

async function fetchCloudHistoryDoc(uid: string, safeId: string): Promise<HistoryItem | null> {
  const db = await getFirebaseDb();
  if (!db) return null;
  try {
    const { doc, getDoc } = await import('firebase/firestore');
    const snap = await getDoc(doc(db, 'users', uid, 'history', safeId));
    if (!snap.exists()) return null;
    return normalizeHistoryFromCloud(snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Bookmarks & Favorites
// ---------------------------------------------------------------------------

export async function getBookmarks(): Promise<BookmarkItem[]> {
  const uid = await getSignedInUid();
  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { collection, getDocs, orderBy, query } = await import('firebase/firestore');
        const snap = await getDocs(
          query(collection(db, 'users', uid, 'bookmarks'), orderBy('updatedAt', 'desc'))
        );
        const items = snap.docs.map((d) => d.data() as BookmarkItem);
        writeLocalArray(BOOKMARKS_STORAGE_KEY, items);
        return items;
      } catch {
        // Fallback to local cache
      }
    }
  }
  return readLocalArray<BookmarkItem>(BOOKMARKS_STORAGE_KEY).sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
  );
}

export async function isBookmarked(id: string): Promise<boolean> {
  const safeId = toSafeDocId(id);
  const list = readLocalArray<BookmarkItem>(BOOKMARKS_STORAGE_KEY);
  if (list.some((b) => toSafeDocId(b.id) === safeId)) return true;

  const uid = await getSignedInUid();
  if (!uid) return false;
  const db = await getFirebaseDb();
  if (!db) return false;
  try {
    const { doc, getDoc } = await import('firebase/firestore');
    const snap = await getDoc(doc(db, 'users', uid, 'bookmarks', safeId));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function upsertBookmark(input: BookmarkInput): Promise<BookmarkItem> {
  const now = Date.now();
  const safeId = toSafeDocId(input.id);
  const existing = readLocalArray<BookmarkItem>(BOOKMARKS_STORAGE_KEY);
  const prev = existing.find((b) => toSafeDocId(b.id) === safeId);

  const item: BookmarkItem = {
    ...input,
    id: safeId,
    isFavorite: input.isFavorite ?? true,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };

  const next = [item, ...existing.filter((b) => toSafeDocId(b.id) !== safeId)];
  writeLocalArray(BOOKMARKS_STORAGE_KEY, next);

  const uid = await getSignedInUid();
  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { doc, setDoc } = await import('firebase/firestore');
        await setDoc(doc(db, 'users', uid, 'bookmarks', safeId), sanitizeBookmarkForCloud(item));
      } catch {
        // Local copy preserved
      }
    }
  }

  emitUserDataChange('bookmarks');
  return item;
}

export async function removeBookmark(id: string): Promise<void> {
  const safeId = toSafeDocId(id);
  const existing = readLocalArray<BookmarkItem>(BOOKMARKS_STORAGE_KEY);
  writeLocalArray(
    BOOKMARKS_STORAGE_KEY,
    existing.filter((b) => toSafeDocId(b.id) !== safeId)
  );

  const uid = await getSignedInUid();
  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { doc, deleteDoc } = await import('firebase/firestore');
        await deleteDoc(doc(db, 'users', uid, 'bookmarks', safeId));
      } catch {
        // Ignore cloud delete failure
      }
    }
  }

  emitUserDataChange('bookmarks');
}

export async function toggleBookmark(input: BookmarkInput): Promise<ToggleBookmarkResult> {
  const already = await isBookmarked(input.id);
  if (already) {
    await removeBookmark(input.id);
    return { bookmarked: false };
  }
  const item = await upsertBookmark(input);
  return { bookmarked: true, item };
}

// ---------------------------------------------------------------------------
// Listening & Reading History / Resume, Last Listened & Annotations
// ---------------------------------------------------------------------------

export async function getHistory(limitCount = 500): Promise<HistoryItem[]> {
  const uid = await getSignedInUid();
  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore');
        const snap = await getDocs(
          query(
            collection(db, 'users', uid, 'history'),
            orderBy('updatedAt', 'desc'),
            limit(limitCount)
          )
        );
        const items = snap.docs.map((d) =>
          normalizeHistoryFromCloud(d.data() as Record<string, unknown>)
        );
        writeLocalArray(HISTORY_STORAGE_KEY, items);
        return items;
      } catch {
        // Fallback to local
      }
    }
  }
  return readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, limitCount);
}

export async function getLatestHistoryByType(
  itemType: HistoryItemType
): Promise<HistoryItem | null> {
  const history = await getHistory(500);
  return history.find((item) => item.itemType === itemType) ?? null;
}

export async function getResumePosition(id: string): Promise<HistoryItem | null> {
  const safeId = toSafeDocId(id);
  const local = readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY).find(
    (h) => toSafeDocId(h.id) === safeId
  );

  const uid = await getSignedInUid();
  if (uid) {
    const cloud = await fetchCloudHistoryDoc(uid, safeId);
    if (cloud && (!local || (cloud.updatedAt || 0) >= (local.updatedAt || 0))) {
      return cloud;
    }
  }
  return local ?? null;
}

/**
 * Records playback or chapter reading resume position.
 * Throttles localStorage writes to 3s and Firestore writes to 20s per item
 * unless `options.immediate === true` (e.g., on pause, track switch, or pagehide).
 *
 * PRESERVATION INVARIANT: Always merges and preserves existing `listened`,
 * `lastListenedAt`, `listenCount`, and `annotation` fields in both local cache
 * and Firestore (`{ merge: true }`).
 */
export async function recordPlaybackProgress(
  input: HistoryInput,
  options?: { immediate?: boolean }
): Promise<void> {
  const now = Date.now();
  const safeId = toSafeDocId(input.id);
  const existing = readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY);
  const prev = existing.find((h) => toSafeDocId(h.id) === safeId);

  const clampedPos = clampOptionalNumber(input.positionSec, 0, 86400);
  const clampedDur = clampOptionalNumber(input.durationSec ?? prev?.durationSec, 0, 86400);
  const clampedPct = clampOptionalNumber(input.progressPct, 0, 100);
  const clampedScrollY = clampOptionalNumber(input.scrollY, 0, 1_000_000);

  const listened = input.listened !== undefined ? input.listened : prev?.listened;
  const lastListenedAt =
    input.lastListenedAt !== undefined ? input.lastListenedAt : prev?.lastListenedAt;
  const listenedDates =
    input.listenedDates !== undefined ? input.listenedDates : prev?.listenedDates;
  const listenCount = input.listenCount !== undefined ? input.listenCount : prev?.listenCount;
  const annotation = input.annotation !== undefined ? input.annotation : prev?.annotation;
  const artist = input.artist ?? prev?.artist;
  const audioUrl = input.audioUrl ?? prev?.audioUrl;
  const url = input.url ?? prev?.url;
  const lang = input.lang ?? prev?.lang;

  const item: HistoryItem = {
    id: safeId,
    itemType: input.itemType,
    title: input.title || prev?.title || safeId,
    ...(artist ? { artist } : {}),
    ...(audioUrl ? { audioUrl } : {}),
    ...(url ? { url } : {}),
    ...(clampedPos !== undefined ? { positionSec: clampedPos } : {}),
    ...(clampedDur !== undefined ? { durationSec: clampedDur } : {}),
    ...(clampedPct !== undefined ? { progressPct: clampedPct } : {}),
    ...(clampedScrollY !== undefined ? { scrollY: clampedScrollY } : {}),
    ...(typeof listened === 'boolean' ? { listened } : {}),
    ...(typeof lastListenedAt === 'number' ? { lastListenedAt } : {}),
    ...(Array.isArray(listenedDates) ? { listenedDates: normalizeListenedDates(listenedDates) } : {}),
    ...(typeof listenCount === 'number' ? { listenCount } : {}),
    ...(typeof annotation === 'string' && annotation.trim().length > 0 ? { annotation } : {}),
    ...(lang ? { lang } : {}),
    updatedAt: now,
  };

  const lastLocalWrite = lastLocalHistoryWriteMs.get(safeId) ?? 0;
  if (options?.immediate || now - lastLocalWrite >= LOCAL_HISTORY_THROTTLE_MS) {
    lastLocalHistoryWriteMs.set(safeId, now);
    const next = [item, ...existing.filter((h) => toSafeDocId(h.id) !== safeId)].slice(
      0,
      MAX_LOCAL_HISTORY_ITEMS
    );
    writeLocalArray(HISTORY_STORAGE_KEY, next);
  }

  const uid = await getSignedInUid();
  if (!uid) {
    if (options?.immediate) emitUserDataChange('history');
    return;
  }

  const lastCloudWrite = lastCloudHistoryWriteMs.get(safeId) ?? 0;
  if (!options?.immediate && now - lastCloudWrite < HISTORY_CLOUD_THROTTLE_MS) {
    return;
  }

  const db = await getFirebaseDb();
  if (!db) return;

  lastCloudHistoryWriteMs.set(safeId, now);
  try {
    const { doc, setDoc } = await import('firebase/firestore');
    await setDoc(doc(db, 'users', uid, 'history', safeId), sanitizeHistoryForCloud(item), {
      merge: true,
    });
    if (options?.immediate) emitUserDataChange('history');
  } catch {
    // Keep local progress
  }
}

/**
 * Marks a Kirtan recording as listened, updating `lastListenedAt` and incrementing `listenCount`
 * while preserving existing `annotation` and `positionSec`.
 */
export async function markRecordingListened(
  input: MarkRecordingListenedInput
): Promise<HistoryItem> {
  const now = Date.now();
  const safeId = toSafeDocId(input.id);
  const existing = readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY);
  let prev = existing.find((h) => toSafeDocId(h.id) === safeId);

  const uid = await getSignedInUid();
  if (uid && !prev) {
    prev = (await fetchCloudHistoryDoc(uid, safeId)) ?? undefined;
  }

  const targetListenedAt =
    typeof input.lastListenedAt === 'number' &&
    Number.isFinite(input.lastListenedAt) &&
    input.lastListenedAt > 0
      ? Math.min(Math.floor(input.lastListenedAt), now)
      : now;

  const computed = computeNextListenedRecord({
    prevDates: prev?.listenedDates,
    prevLastListenedAt: prev?.lastListenedAt,
    prevListenCount: prev?.listenCount,
    targetTimestamp: targetListenedAt,
    isEdit: input.incrementCount === false,
  });
  const durationSec = clampOptionalNumber(input.durationSec ?? prev?.durationSec, 0, 86400);

  const item: HistoryItem = {
    ...(prev ? prev : {}),
    id: safeId,
    itemType: 'recording',
    title: input.title || prev?.title || safeId,
    ...(input.artist || prev?.artist ? { artist: input.artist ?? prev?.artist } : {}),
    ...(input.audioUrl || prev?.audioUrl ? { audioUrl: input.audioUrl ?? prev?.audioUrl } : {}),
    ...(input.url || prev?.url ? { url: input.url ?? prev?.url } : {}),
    ...(typeof prev?.positionSec === 'number' ? { positionSec: prev.positionSec } : {}),
    ...(durationSec !== undefined ? { durationSec } : {}),
    ...(input.lang || prev?.lang ? { lang: input.lang ?? prev?.lang } : {}),
    ...(prev?.annotation ? { annotation: prev.annotation } : {}),
    listened: true,
    lastListenedAt: computed.lastListenedAt,
    listenedDates: computed.listenedDates,
    listenCount: computed.listenCount,
    updatedAt: now,
  };

  const next = [item, ...existing.filter((h) => toSafeDocId(h.id) !== safeId)].slice(
    0,
    MAX_LOCAL_HISTORY_ITEMS
  );
  writeLocalArray(HISTORY_STORAGE_KEY, next);

  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { doc, setDoc } = await import('firebase/firestore');
        await setDoc(doc(db, 'users', uid, 'history', safeId), sanitizeHistoryForCloud(item), {
          merge: true,
        });
      } catch {
        // Local copy preserved
      }
    }
  }

  emitUserDataChange('history');
  return item;
}

/**
 * Clears the `listened` flag and `lastListenedAt` timestamp on a recording while preserving
 * `annotation`, `positionSec`, and any other metadata.
 */
export async function clearRecordingListened(id: string): Promise<HistoryItem | null> {
  const now = Date.now();
  const safeId = toSafeDocId(id);
  const existing = readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY);
  let prev = existing.find((h) => toSafeDocId(h.id) === safeId);

  const uid = await getSignedInUid();
  if (uid && !prev) {
    prev = (await fetchCloudHistoryDoc(uid, safeId)) ?? undefined;
  }
  if (!prev) {
    return null;
  }

  const updated: HistoryItem = {
    ...prev,
    id: safeId,
    itemType: prev.itemType || 'recording',
    listened: false,
    listenedDates: [],
    listenCount: 0,
    updatedAt: now,
  };
  delete updated.lastListenedAt;

  const next = [updated, ...existing.filter((h) => toSafeDocId(h.id) !== safeId)].slice(
    0,
    MAX_LOCAL_HISTORY_ITEMS
  );
  writeLocalArray(HISTORY_STORAGE_KEY, next);

  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { doc, setDoc } = await import('firebase/firestore');
        await setDoc(
          doc(db, 'users', uid, 'history', safeId),
          sanitizeHistoryForCloud(updated, { clearLastListenedAt: true }),
          { merge: true }
        );
      } catch {
        // Local copy preserved
      }
    }
  }

  emitUserDataChange('history');
  return updated;
}

/**
 * Saves (or clears, if blank) a personal annotation (up to 2000 chars) on a recording
 * while preserving `listened`, `lastListenedAt`, `listenCount`, and `positionSec`.
 */
export async function saveRecordingAnnotation(
  input: SaveRecordingAnnotationInput
): Promise<HistoryItem> {
  const now = Date.now();
  const safeId = toSafeDocId(input.id);
  const existing = readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY);
  let prev = existing.find((h) => toSafeDocId(h.id) === safeId);

  const uid = await getSignedInUid();
  if (uid && !prev) {
    prev = (await fetchCloudHistoryDoc(uid, safeId)) ?? undefined;
  }

  const cleanAnnotation = input.annotation.trim().slice(0, MAX_ANNOTATION_LENGTH);
  const durationSec = clampOptionalNumber(input.durationSec ?? prev?.durationSec, 0, 86400);

  const item: HistoryItem = {
    ...(prev ? prev : {}),
    id: safeId,
    itemType: 'recording',
    title: input.title || prev?.title || safeId,
    ...(input.artist || prev?.artist ? { artist: input.artist ?? prev?.artist } : {}),
    ...(input.audioUrl || prev?.audioUrl ? { audioUrl: input.audioUrl ?? prev?.audioUrl } : {}),
    ...(input.url || prev?.url ? { url: input.url ?? prev?.url } : {}),
    ...(typeof prev?.positionSec === 'number' ? { positionSec: prev.positionSec } : {}),
    ...(durationSec !== undefined ? { durationSec } : {}),
    ...(input.lang || prev?.lang ? { lang: input.lang ?? prev?.lang } : {}),
    updatedAt: now,
  };

  if (cleanAnnotation.length > 0) {
    item.annotation = cleanAnnotation;
  } else {
    delete item.annotation;
  }

  const next = [item, ...existing.filter((h) => toSafeDocId(h.id) !== safeId)].slice(
    0,
    MAX_LOCAL_HISTORY_ITEMS
  );
  writeLocalArray(HISTORY_STORAGE_KEY, next);

  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { doc, setDoc } = await import('firebase/firestore');
        await setDoc(
          doc(db, 'users', uid, 'history', safeId),
          sanitizeHistoryForCloud(item, { clearAnnotation: cleanAnnotation.length === 0 }),
          { merge: true }
        );
      } catch {
        // Local copy preserved
      }
    }
  }

  emitUserDataChange('history');
  return item;
}

/**
 * Convenience helper for recording chapter reading resume state (`itemType: 'chapter'`).
 */
export async function recordReadingProgress(
  input: ReadingProgressInput,
  options?: { immediate?: boolean }
): Promise<void> {
  return recordPlaybackProgress({ ...input, itemType: 'chapter' }, options);
}

export async function clearHistoryItem(id: string): Promise<void> {
  const safeId = toSafeDocId(id);
  const existing = readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY);
  writeLocalArray(
    HISTORY_STORAGE_KEY,
    existing.filter((h) => toSafeDocId(h.id) !== safeId)
  );

  const uid = await getSignedInUid();
  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { doc, deleteDoc } = await import('firebase/firestore');
        await deleteDoc(doc(db, 'users', uid, 'history', safeId));
      } catch {
        // Ignore
      }
    }
  }
  emitUserDataChange('history');
}

// ---------------------------------------------------------------------------
// Custom Playlists CRUD
// ---------------------------------------------------------------------------

export async function getPlaylists(): Promise<PlaylistItem[]> {
  const uid = await getSignedInUid();
  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { collection, getDocs, orderBy, query } = await import('firebase/firestore');
        const snap = await getDocs(
          query(collection(db, 'users', uid, 'playlists'), orderBy('updatedAt', 'desc'))
        );
        const items = snap.docs.map((d) => d.data() as PlaylistItem);
        writeLocalArray(PLAYLISTS_STORAGE_KEY, items);
        return items;
      } catch {
        // Fallback to local
      }
    }
  }
  return readLocalArray<PlaylistItem>(PLAYLISTS_STORAGE_KEY).sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
  );
}

export async function createPlaylist(
  name: string,
  initialTracks: PlaylistTrack[] = []
): Promise<PlaylistItem> {
  const now = Date.now();
  const cleanName = name.trim().slice(0, 120) || 'My Playlist';
  const id = toSafeDocId(`pl_${now}_${Math.random().toString(36).slice(2, 8)}`);
  const tracks = initialTracks.slice(0, MAX_PLAYLIST_TRACKS);
  const item: PlaylistItem = {
    id,
    name: cleanName,
    trackIds: Array.from(new Set(tracks.map((t) => t.id))).slice(0, MAX_PLAYLIST_TRACKS),
    tracks,
    createdAt: now,
    updatedAt: now,
  };

  const existing = readLocalArray<PlaylistItem>(PLAYLISTS_STORAGE_KEY);
  writeLocalArray(PLAYLISTS_STORAGE_KEY, [item, ...existing]);

  const uid = await getSignedInUid();
  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { doc, setDoc } = await import('firebase/firestore');
        await setDoc(doc(db, 'users', uid, 'playlists', id), sanitizePlaylistForCloud(item));
      } catch {
        // Keep local copy
      }
    }
  }

  emitUserDataChange('playlists');
  return item;
}

export async function updatePlaylist(
  id: string,
  patch: Partial<Pick<PlaylistItem, 'name' | 'trackIds' | 'tracks'>>
): Promise<PlaylistItem | null> {
  const safeId = toSafeDocId(id);
  const existing = readLocalArray<PlaylistItem>(PLAYLISTS_STORAGE_KEY);
  const current = existing.find((p) => toSafeDocId(p.id) === safeId);
  if (!current) return null;

  const updated: PlaylistItem = {
    ...current,
    ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, 120) || current.name } : {}),
    ...(patch.trackIds !== undefined
      ? { trackIds: Array.from(new Set(patch.trackIds)).slice(0, MAX_PLAYLIST_TRACKS) }
      : {}),
    ...(patch.tracks !== undefined ? { tracks: patch.tracks.slice(0, MAX_PLAYLIST_TRACKS) } : {}),
    updatedAt: Date.now(),
  };

  writeLocalArray(
    PLAYLISTS_STORAGE_KEY,
    [updated, ...existing.filter((p) => toSafeDocId(p.id) !== safeId)]
  );

  const uid = await getSignedInUid();
  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { doc, setDoc } = await import('firebase/firestore');
        await setDoc(doc(db, 'users', uid, 'playlists', safeId), sanitizePlaylistForCloud(updated));
      } catch {
        // Keep local copy
      }
    }
  }

  emitUserDataChange('playlists');
  return updated;
}

export async function addTrackToPlaylist(
  playlistId: string,
  track: PlaylistTrack
): Promise<PlaylistItem | null> {
  const playlists = await getPlaylists();
  const target = playlists.find((p) => toSafeDocId(p.id) === toSafeDocId(playlistId));
  if (!target) return null;

  const nextTrackIds = Array.from(new Set([...target.trackIds, track.id])).slice(
    0,
    MAX_PLAYLIST_TRACKS
  );
  const existingTracks = target.tracks ?? [];
  const nextTracks = existingTracks.some((t) => t.id === track.id)
    ? existingTracks
    : [...existingTracks, track].slice(0, MAX_PLAYLIST_TRACKS);

  return updatePlaylist(target.id, { trackIds: nextTrackIds, tracks: nextTracks });
}

export async function removeTrackFromPlaylist(
  playlistId: string,
  trackId: string
): Promise<PlaylistItem | null> {
  const playlists = await getPlaylists();
  const target = playlists.find((p) => toSafeDocId(p.id) === toSafeDocId(playlistId));
  if (!target) return null;

  const nextTrackIds = target.trackIds.filter((id) => id !== trackId);
  const nextTracks = (target.tracks ?? []).filter((t) => t.id !== trackId);
  return updatePlaylist(target.id, { trackIds: nextTrackIds, tracks: nextTracks });
}

export async function deletePlaylist(id: string): Promise<void> {
  const safeId = toSafeDocId(id);
  const existing = readLocalArray<PlaylistItem>(PLAYLISTS_STORAGE_KEY);
  writeLocalArray(
    PLAYLISTS_STORAGE_KEY,
    existing.filter((p) => toSafeDocId(p.id) !== safeId)
  );

  const uid = await getSignedInUid();
  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { doc, deleteDoc } = await import('firebase/firestore');
        await deleteDoc(doc(db, 'users', uid, 'playlists', safeId));
      } catch {
        // Ignore
      }
    }
  }
  emitUserDataChange('playlists');
}

// ---------------------------------------------------------------------------
// Anonymous -> Signed-In Cloud Merge & Local Cleanup
// ---------------------------------------------------------------------------

/**
 * Merges anonymous localStorage bookmarks, listening/reading history, and playlists
 * into `users/{uid}/*` on sign-in using newest-timestamp wins while preserving
 * `listened`, `lastListenedAt`, `listenCount`, `annotation`, and playlist track union.
 */
export async function mergeLocalDataToCloud(uid: string): Promise<{
  bookmarksMerged: number;
  historyMerged: number;
  playlistsMerged: number;
}> {
  const db = await getFirebaseDb();
  if (!db || !uid) {
    return { bookmarksMerged: 0, historyMerged: 0, playlistsMerged: 0 };
  }

  const localBookmarks = readLocalArray<BookmarkItem>(BOOKMARKS_STORAGE_KEY);
  const localHistory = readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY);
  const localPlaylists = readLocalArray<PlaylistItem>(PLAYLISTS_STORAGE_KEY);

  let bookmarksMerged = 0;
  let historyMerged = 0;
  let playlistsMerged = 0;

  try {
    const { collection, doc, getDocs, setDoc } = await import('firebase/firestore');

    // Ensure user profile doc exists with safe fields
    await setDoc(doc(db, 'users', uid), { updatedAt: Date.now() }, { merge: true });

    // 1. Merge bookmarks
    const cloudBookmarksSnap = await getDocs(collection(db, 'users', uid, 'bookmarks'));
    const cloudBookmarks = new Map<string, BookmarkItem>();
    for (const d of cloudBookmarksSnap.docs) {
      cloudBookmarks.set(d.id, d.data() as BookmarkItem);
    }
    for (const lb of localBookmarks) {
      const safeId = toSafeDocId(lb.id);
      const cb = cloudBookmarks.get(safeId);
      if (!cb || (lb.updatedAt || 0) > (cb.updatedAt || 0)) {
        const normalized: BookmarkItem = {
          ...lb,
          id: safeId,
          itemType: lb.itemType || 'chapter',
        };
        await setDoc(
          doc(db, 'users', uid, 'bookmarks', safeId),
          sanitizeBookmarkForCloud(normalized)
        );
        cloudBookmarks.set(safeId, normalized);
        bookmarksMerged += 1;
      }
    }
    writeLocalArray(BOOKMARKS_STORAGE_KEY, Array.from(cloudBookmarks.values()));

    // 2. Merge listening & reading history (preserving listened + annotations)
    const cloudHistorySnap = await getDocs(collection(db, 'users', uid, 'history'));
    const cloudHistory = new Map<string, HistoryItem>();
    for (const d of cloudHistorySnap.docs) {
      cloudHistory.set(d.id, normalizeHistoryFromCloud(d.data() as Record<string, unknown>));
    }
    for (const lh of localHistory) {
      const safeId = toSafeDocId(lh.id);
      const ch = cloudHistory.get(safeId);
      if (!ch || (lh.updatedAt || 0) > (ch.updatedAt || 0)) {
        const mergedDates = mergeListenedDates(
          lh.listenedDates,
          ch?.listenedDates,
          lh.lastListenedAt,
          ch?.lastListenedAt,
        );
        const mergedLastListenedAt =
          mergedDates.length > 0
            ? mergedDates[mergedDates.length - 1]
            : lh.lastListenedAt !== undefined
              ? lh.lastListenedAt
              : ch?.lastListenedAt;
        const mergedListenCount = Math.max(
          lh.listenCount ?? 0,
          ch?.listenCount ?? 0,
          mergedDates.length,
        );
        const normalized: HistoryItem = {
          ...(ch ? ch : {}),
          ...lh,
          id: safeId,
          itemType: lh.itemType || ch?.itemType || 'recording',
          ...(lh.listened !== undefined
            ? { listened: lh.listened }
            : ch?.listened !== undefined
              ? { listened: ch.listened }
              : {}),
          ...(mergedLastListenedAt !== undefined ? { lastListenedAt: mergedLastListenedAt } : {}),
          ...(mergedDates.length > 0 ? { listenedDates: mergedDates } : {}),
          ...(mergedListenCount > 0 ? { listenCount: Math.min(MAX_LISTEN_COUNT, mergedListenCount) } : {}),
          ...(lh.annotation !== undefined
            ? { annotation: lh.annotation }
            : ch?.annotation !== undefined
              ? { annotation: ch.annotation }
              : {}),
        };
        await setDoc(
          doc(db, 'users', uid, 'history', safeId),
          sanitizeHistoryForCloud(normalized),
          { merge: true }
        );
        cloudHistory.set(safeId, normalized);
        historyMerged += 1;
      }
    }
    writeLocalArray(HISTORY_STORAGE_KEY, Array.from(cloudHistory.values()));

    // 3. Merge playlists (union of trackIds/tracks if same ID)
    const cloudPlaylistsSnap = await getDocs(collection(db, 'users', uid, 'playlists'));
    const cloudPlaylists = new Map<string, PlaylistItem>();
    for (const d of cloudPlaylistsSnap.docs) {
      cloudPlaylists.set(d.id, d.data() as PlaylistItem);
    }
    for (const lp of localPlaylists) {
      const safeId = toSafeDocId(lp.id);
      const cp = cloudPlaylists.get(safeId);
      if (!cp) {
        const normalized: PlaylistItem = { ...lp, id: safeId };
        await setDoc(
          doc(db, 'users', uid, 'playlists', safeId),
          sanitizePlaylistForCloud(normalized)
        );
        cloudPlaylists.set(safeId, normalized);
        playlistsMerged += 1;
      } else if ((lp.updatedAt || 0) > (cp.updatedAt || 0)) {
        const mergedIds = Array.from(new Set([...cp.trackIds, ...lp.trackIds])).slice(
          0,
          MAX_PLAYLIST_TRACKS
        );
        const trackMap = new Map<string, PlaylistTrack>();
        for (const t of [...(cp.tracks ?? []), ...(lp.tracks ?? [])]) {
          trackMap.set(t.id, t);
        }
        const merged: PlaylistItem = {
          ...cp,
          name: lp.name || cp.name,
          trackIds: mergedIds,
          tracks: Array.from(trackMap.values()).slice(0, MAX_PLAYLIST_TRACKS),
          updatedAt: Math.max(lp.updatedAt || 0, cp.updatedAt || 0),
        };
        await setDoc(doc(db, 'users', uid, 'playlists', safeId), sanitizePlaylistForCloud(merged));
        cloudPlaylists.set(safeId, merged);
        playlistsMerged += 1;
      }
    }
    writeLocalArray(PLAYLISTS_STORAGE_KEY, Array.from(cloudPlaylists.values()));

    emitUserDataChange('all');
  } catch {
    // Non-fatal; localStorage data remains intact
  }

  return { bookmarksMerged, historyMerged, playlistsMerged };
}

function clearLocalStorageKeysOnly(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(BOOKMARKS_STORAGE_KEY);
    window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    window.localStorage.removeItem(PLAYLISTS_STORAGE_KEY);
    lastLocalHistoryWriteMs.clear();
    lastCloudHistoryWriteMs.clear();
  } catch {
    // Ignore
  }
}

export function clearLocalUserData(): void {
  clearLocalStorageKeysOnly();
  emitUserDataChange('all');
}

const MAX_DELETE_BATCH_SIZE = 450;
const USER_DATA_SUBCOLLECTIONS = ['bookmarks', 'history', 'playlists'] as const;

/**
 * Clears all local user data AND, when signed in (non-anonymous) with Firestore configured,
 * deletes every document under `users/{uid}/bookmarks`, `users/{uid}/history`, and
 * `users/{uid}/playlists` using chunked `writeBatch` commits (<= 450 deletes per batch).
 *
 * Intentionally preserves the Firebase Auth user, the `users/{uid}` profile document,
 * and the active signed-in session (does NOT sign the user out).
 */
export async function clearAllCloudUserData(): Promise<void> {
  // Clear local storage keys immediately without emitting yet so listeners cannot race
  // against in-flight Firestore deletes and re-hydrate deleted cloud records.
  clearLocalStorageKeysOnly();

  try {
    const uid = await getSignedInUid();
    if (uid) {
      const db = await getFirebaseDb();
      if (db) {
        const { collection, getDocs, writeBatch } = await import('firebase/firestore');
        const snapshots = await Promise.all(
          USER_DATA_SUBCOLLECTIONS.map((sub) => getDocs(collection(db, 'users', uid, sub)))
        );
        const refs = snapshots.flatMap((snap) => snap.docs.map((d) => d.ref));
        for (let i = 0; i < refs.length; i += MAX_DELETE_BATCH_SIZE) {
          const batch = writeBatch(db);
          for (const ref of refs.slice(i, i + MAX_DELETE_BATCH_SIZE)) {
            batch.delete(ref);
          }
          await batch.commit();
        }
      }
    }
  } finally {
    // Guarantee local storage is clean and notify listeners after cloud deletes settle.
    clearLocalUserData();
  }
}

export function getLocalUserDataSnapshot(): {
  bookmarks: BookmarkItem[];
  history: HistoryItem[];
  playlists: PlaylistItem[];
} {
  return {
    bookmarks: readLocalArray<BookmarkItem>(BOOKMARKS_STORAGE_KEY),
    history: readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY),
    playlists: readLocalArray<PlaylistItem>(PLAYLISTS_STORAGE_KEY),
  };
}
