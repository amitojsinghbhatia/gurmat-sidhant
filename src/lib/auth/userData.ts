import { getFirebaseAuth, getFirebaseDb } from './firebase';

export const BOOKMARKS_STORAGE_KEY = 'gs_bookmarks_v1';
export const HISTORY_STORAGE_KEY = 'gs_history_v1';
export const PLAYLISTS_STORAGE_KEY = 'gs_playlists_v1';
export const USER_DATA_CHANGE_EVENT = 'gs:userdata-change';

const HISTORY_CLOUD_THROTTLE_MS = 20_000;
const MAX_PLAYLIST_TRACKS = 200;

export interface BookmarkItem {
  id: string;
  itemType: 'chapter' | 'recording' | 'book';
  title: string;
  url: string;
  subtitle?: string;
  lang?: 'pa' | 'hi' | 'en';
  isFavorite?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface HistoryItem {
  id: string;
  itemType: 'recording' | 'chapter';
  title: string;
  audioUrl?: string;
  url?: string;
  positionSec: number;
  durationSec?: number;
  lang?: 'pa' | 'hi' | 'en';
  updatedAt: number;
}

export interface PlaylistTrackRef {
  id: string;
  title: string;
  artist?: string;
  audioUrl?: string;
}

export interface PlaylistItem {
  id: string;
  name: string;
  trackIds: string[];
  tracks?: PlaylistTrackRef[];
  createdAt: number;
  updatedAt: number;
}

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

async function getSignedInUid(): Promise<string | null> {
  const auth = await getFirebaseAuth();
  const user = auth?.currentUser;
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
    ...(item.lang ? { lang: item.lang } : {}),
    isFavorite: item.isFavorite ?? true,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function sanitizeHistoryForCloud(item: HistoryItem): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  const clampedPos = Math.max(0, Math.min(86400, Number(item.positionSec) || 0));
  const clampedDur =
    typeof item.durationSec === 'number' && Number.isFinite(item.durationSec)
      ? Math.max(0, Math.min(86400, item.durationSec))
      : undefined;
  return {
    id: safeId,
    itemType: item.itemType,
    title: item.title.slice(0, 300),
    ...(item.audioUrl ? { audioUrl: item.audioUrl.slice(0, 1000) } : {}),
    ...(item.url ? { url: item.url.slice(0, 500) } : {}),
    positionSec: clampedPos,
    ...(clampedDur !== undefined ? { durationSec: clampedDur } : {}),
    ...(item.lang ? { lang: item.lang } : {}),
    updatedAt: item.updatedAt,
  };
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

export async function upsertBookmark(
  input: Omit<BookmarkItem, 'createdAt' | 'updatedAt'>
): Promise<BookmarkItem> {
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

export async function toggleBookmark(
  input: Omit<BookmarkItem, 'createdAt' | 'updatedAt'>
): Promise<{ bookmarked: boolean; item?: BookmarkItem }> {
  const already = await isBookmarked(input.id);
  if (already) {
    await removeBookmark(input.id);
    return { bookmarked: false };
  }
  const item = await upsertBookmark(input);
  return { bookmarked: true, item };
}

// ---------------------------------------------------------------------------
// Listening History & Resume Playback (20s throttled Firestore writes)
// ---------------------------------------------------------------------------

export async function getHistory(limitCount = 50): Promise<HistoryItem[]> {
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
        const items = snap.docs.map((d) => d.data() as HistoryItem);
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

export async function getResumePosition(id: string): Promise<HistoryItem | null> {
  const safeId = toSafeDocId(id);
  const local = readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY).find(
    (h) => toSafeDocId(h.id) === safeId
  );

  const uid = await getSignedInUid();
  if (uid) {
    const db = await getFirebaseDb();
    if (db) {
      try {
        const { doc, getDoc } = await import('firebase/firestore');
        const snap = await getDoc(doc(db, 'users', uid, 'history', safeId));
        if (snap.exists()) {
          const cloud = snap.data() as HistoryItem;
          if (!local || (cloud.updatedAt || 0) >= (local.updatedAt || 0)) {
            return cloud;
          }
        }
      } catch {
        // Fallback to local
      }
    }
  }
  return local ?? null;
}

/**
 * Records playback/reading resume position.
 * Always updates localStorage immediately; writes to Firestore at most once every 20s
 * unless `options.immediate === true` (e.g., on pause or track switch).
 */
export async function recordPlaybackProgress(
  input: Omit<HistoryItem, 'updatedAt'>,
  options?: { immediate?: boolean }
): Promise<void> {
  const now = Date.now();
  const safeId = toSafeDocId(input.id);
  const item: HistoryItem = {
    ...input,
    id: safeId,
    positionSec: Math.max(0, Math.min(86400, Number(input.positionSec) || 0)),
    updatedAt: now,
  };

  const existing = readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY);
  const next = [item, ...existing.filter((h) => toSafeDocId(h.id) !== safeId)].slice(0, 100);
  writeLocalArray(HISTORY_STORAGE_KEY, next);

  const uid = await getSignedInUid();
  if (!uid) {
    if (options?.immediate) emitUserDataChange('history');
    return;
  }

  const lastWrite = lastCloudHistoryWriteMs.get(safeId) ?? 0;
  if (!options?.immediate && now - lastWrite < HISTORY_CLOUD_THROTTLE_MS) {
    return;
  }

  const db = await getFirebaseDb();
  if (!db) return;

  lastCloudHistoryWriteMs.set(safeId, now);
  try {
    const { doc, setDoc } = await import('firebase/firestore');
    await setDoc(doc(db, 'users', uid, 'history', safeId), sanitizeHistoryForCloud(item));
    if (options?.immediate) emitUserDataChange('history');
  } catch {
    // Keep local progress
  }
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
  initialTracks: PlaylistTrackRef[] = []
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
  track: PlaylistTrackRef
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
 * Merges anonymous localStorage bookmarks, listening history, and playlists into
 * `users/{uid}/*` on sign-in using newest-timestamp wins and playlist track union.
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
    await setDoc(
      doc(db, 'users', uid),
      { updatedAt: Date.now() },
      { merge: true }
    );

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
        const normalized: BookmarkItem = { ...lb, id: safeId };
        await setDoc(doc(db, 'users', uid, 'bookmarks', safeId), sanitizeBookmarkForCloud(normalized));
        cloudBookmarks.set(safeId, normalized);
        bookmarksMerged += 1;
      }
    }
    writeLocalArray(BOOKMARKS_STORAGE_KEY, Array.from(cloudBookmarks.values()));

    // 2. Merge listening history
    const cloudHistorySnap = await getDocs(collection(db, 'users', uid, 'history'));
    const cloudHistory = new Map<string, HistoryItem>();
    for (const d of cloudHistorySnap.docs) {
      cloudHistory.set(d.id, d.data() as HistoryItem);
    }
    for (const lh of localHistory) {
      const safeId = toSafeDocId(lh.id);
      const ch = cloudHistory.get(safeId);
      if (!ch || (lh.updatedAt || 0) > (ch.updatedAt || 0)) {
        const normalized: HistoryItem = { ...lh, id: safeId };
        await setDoc(doc(db, 'users', uid, 'history', safeId), sanitizeHistoryForCloud(normalized));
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
        await setDoc(doc(db, 'users', uid, 'playlists', safeId), sanitizePlaylistForCloud(normalized));
        cloudPlaylists.set(safeId, normalized);
        playlistsMerged += 1;
      } else if ((lp.updatedAt || 0) > (cp.updatedAt || 0)) {
        const mergedIds = Array.from(new Set([...cp.trackIds, ...lp.trackIds])).slice(
          0,
          MAX_PLAYLIST_TRACKS
        );
        const trackMap = new Map<string, PlaylistTrackRef>();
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

export function clearLocalUserData(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(BOOKMARKS_STORAGE_KEY);
    window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    window.localStorage.removeItem(PLAYLISTS_STORAGE_KEY);
    lastCloudHistoryWriteMs.clear();
  } catch {
    // Ignore
  }
  emitUserDataChange('all');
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
