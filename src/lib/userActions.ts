/**
 * Direct typed client user-data & auth loader.
 *
 * Key invariant (H1 + H2):
 * - Imports exact types (`BookmarkItem`, `HistoryItem`, `PlaylistItem`, `AuthUser`) directly
 *   from `src/lib/auth/` (no untyped `import.meta.glob` indirection!).
 * - Keeps anonymous readers 100% Firebase-free: only dynamically imports `./auth` when
 *   `localStorage.getItem('gs_auth_hint') === '1'` OR when explicitly requested (e.g. on `/account`
 *   or sign-in click).
 */

import type {
  AuthUser,
  BookmarkItem,
  HistoryItem,
  PlaylistItem,
  PlaylistTrackRef,
} from './auth';
import { computeNextListenedRecord, normalizeListenedDates } from './listenedHistory';

export type { AuthUser, BookmarkItem, HistoryItem, PlaylistItem, PlaylistTrackRef };

export type RecordingHistoryItem = HistoryItem & {
  listened?: boolean;
  lastListenedAt?: number;
  listenedDates?: number[];
  listenCount?: number;
  annotation?: string;
};

export interface MarkListenedInput {
  id: string;
  title: string;
  url?: string;
  audioUrl?: string;
  durationSec?: number;
  lang?: 'pa' | 'hi';
  lastListenedAt?: number;
  incrementCount?: boolean;
}

export interface SaveAnnotationInput extends MarkListenedInput {
  annotation: string;
}

export const AUTH_HINT_KEY = 'gs_auth_hint';
export const BOOKMARKS_STORAGE_KEY = 'gs_bookmarks_v1';
export const HISTORY_STORAGE_KEY = 'gs_history_v1';
export const PLAYLISTS_STORAGE_KEY = 'gs_playlists_v1';
export const USER_DATA_CHANGE_EVENT = 'gs:userdata-change';

function toSafeDocId(raw: string): string {
  return raw
    .trim()
    .replace(/\//g, '__')
    .replace(/[^a-zA-Z0-9._:-]/g, '_')
    .slice(0, 160);
}

function toRecordingHistoryId(raw: string): string {
  const trimmed = raw.trim();
  return toSafeDocId(trimmed.startsWith('recording:') ? trimmed : `recording:${trimmed}`);
}

export function hasAuthHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(AUTH_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAuthHint(signedIn: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (signedIn) {
      window.localStorage.setItem(AUTH_HINT_KEY, '1');
    } else {
      window.localStorage.removeItem(AUTH_HINT_KEY);
    }
  } catch {
    // Ignore storage errors
  }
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
    // Ignore storage quota or private mode errors
  }
}

function emitLocalChange(section: 'bookmarks' | 'history' | 'playlists' | 'all'): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(USER_DATA_CHANGE_EVENT, { detail: { section } }));
  } catch {
    // Ignore
  }
}

async function loadAuthSdk() {
  return import('./auth');
}

type AuthWave9Module = Awaited<ReturnType<typeof loadAuthSdk>> & {
  waitForAuthReady?: () => Promise<AuthUser | null>;
  markRecordingListened?: (input: MarkListenedInput) => Promise<RecordingHistoryItem>;
  clearRecordingListened?: (id: string) => Promise<RecordingHistoryItem | null>;
  saveRecordingAnnotation?: (input: SaveAnnotationInput) => Promise<RecordingHistoryItem>;
};

/**
 * Checks whether the current visitor is signed in.
 * Strict zero-Firebase invariant: returns `false` synchronously/immediately with
 * ZERO Firebase SDK imports whenever `gs_auth_hint` is absent.
 */
export async function isUserSignedIn(): Promise<boolean> {
  if (!hasAuthHint()) return false;
  const auth = (await loadAuthSdk()) as AuthWave9Module;
  if (!auth.isFirebaseConfigured()) {
    return true;
  }
  if (typeof auth.waitForAuthReady === 'function') {
    const user = await auth.waitForAuthReady();
    return Boolean(user);
  }
  const current = auth.getCurrentUser();
  if (current) return true;
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        unsub();
        resolve(false);
      }
    }, 4000);
    const unsub = auth.onAuthChange((user) => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        unsub();
        resolve(Boolean(user));
      }
    });
  });
}

// -----------------------------
// Bookmarks
// -----------------------------

export async function listBookmarks(): Promise<BookmarkItem[]> {
  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    return auth.getBookmarks();
  }
  return readLocalArray<BookmarkItem>(BOOKMARKS_STORAGE_KEY).sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
  );
}

export async function checkIsBookmarked(id: string): Promise<boolean> {
  const safeId = toSafeDocId(id);
  const local = readLocalArray<BookmarkItem>(BOOKMARKS_STORAGE_KEY);
  if (local.some((b) => toSafeDocId(b.id) === safeId)) return true;
  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    return auth.isBookmarked(safeId);
  }
  return false;
}

export async function toggleUserBookmark(
  input: Omit<BookmarkItem, 'createdAt' | 'updatedAt'>,
): Promise<boolean> {
  const safeId = toSafeDocId(input.id);
  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    const res = await auth.toggleBookmark({ ...input, id: safeId });
    emitLocalChange('bookmarks');
    return res.bookmarked;
  }

  const list = readLocalArray<BookmarkItem>(BOOKMARKS_STORAGE_KEY);
  const exists = list.some((b) => toSafeDocId(b.id) === safeId);
  if (exists) {
    writeLocalArray(
      BOOKMARKS_STORAGE_KEY,
      list.filter((b) => toSafeDocId(b.id) !== safeId),
    );
    emitLocalChange('bookmarks');
    return false;
  }

  const now = Date.now();
  const item: BookmarkItem = {
    ...input,
    id: safeId,
    isFavorite: input.isFavorite ?? true,
    createdAt: now,
    updatedAt: now,
  };
  writeLocalArray(BOOKMARKS_STORAGE_KEY, [item, ...list]);
  emitLocalChange('bookmarks');
  return true;
}

export async function removeUserBookmark(id: string): Promise<void> {
  const safeId = toSafeDocId(id);
  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    await auth.removeBookmark(safeId);
    emitLocalChange('bookmarks');
    return;
  }
  const list = readLocalArray<BookmarkItem>(BOOKMARKS_STORAGE_KEY);
  writeLocalArray(
    BOOKMARKS_STORAGE_KEY,
    list.filter((b) => toSafeDocId(b.id) !== safeId),
  );
  emitLocalChange('bookmarks');
}

// -----------------------------
// Listening & Reading History (Resume)
// -----------------------------

export async function listHistory(limitCount = 30): Promise<HistoryItem[]> {
  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    return auth.getHistory(limitCount);
  }
  return readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, limitCount);
}

export async function getResumeItem(id: string): Promise<HistoryItem | null> {
  const safeId = toSafeDocId(id);
  const local = readLocalArray<HistoryItem>(HISTORY_STORAGE_KEY).find(
    (h) => toSafeDocId(h.id) === safeId,
  );
  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    return auth.getResumePosition(safeId);
  }
  return local ?? null;
}

export async function saveHistoryProgress(
  input: Omit<HistoryItem, 'updatedAt'>,
  options?: { immediate?: boolean },
): Promise<void> {
  const safeId = toSafeDocId(input.id);
  const clean: Omit<HistoryItem, 'updatedAt'> = {
    id: safeId,
    itemType: input.itemType,
    title: input.title,
    positionSec: Math.max(0, Math.min(86400, Math.floor(Number(input.positionSec) || 0))),
    ...(typeof input.durationSec === 'number' && Number.isFinite(input.durationSec)
      ? { durationSec: Math.max(0, Math.min(86400, Math.floor(input.durationSec))) }
      : {}),
    ...(input.url ? { url: input.url } : {}),
    ...(input.audioUrl ? { audioUrl: input.audioUrl } : {}),
    ...(input.lang ? { lang: input.lang } : {}),
  };

  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    await auth.recordPlaybackProgress(clean, options);
    return;
  }

  const now = Date.now();
  const existing = readLocalArray<RecordingHistoryItem>(HISTORY_STORAGE_KEY);
  const prev = existing.find((h) => toSafeDocId(h.id) === safeId);
  const item: RecordingHistoryItem = {
    ...clean,
    ...(prev?.listened !== undefined ? { listened: prev.listened } : {}),
    ...(typeof prev?.lastListenedAt === 'number' ? { lastListenedAt: prev.lastListenedAt } : {}),
    ...(Array.isArray(prev?.listenedDates)
      ? { listenedDates: normalizeListenedDates(prev.listenedDates) }
      : {}),
    ...(typeof prev?.listenCount === 'number' ? { listenCount: prev.listenCount } : {}),
    ...(prev?.annotation ? { annotation: prev.annotation } : {}),
    updatedAt: now,
  };
  const next = [item, ...existing.filter((h) => toSafeDocId(h.id) !== safeId)].slice(0, 500);
  writeLocalArray(HISTORY_STORAGE_KEY, next);
  if (options?.immediate) emitLocalChange('history');
}

export async function dismissFromContinueListening(input: {
  id: string;
  title: string;
  url?: string;
  audioUrl?: string;
  durationSec?: number;
  lang?: 'pa' | 'hi';
}): Promise<void> {
  await saveHistoryProgress(
    {
      id: toRecordingHistoryId(input.id),
      itemType: 'recording',
      title: input.title,
      positionSec: 0,
      ...(typeof input.durationSec === 'number' ? { durationSec: input.durationSec } : {}),
      ...(input.url ? { url: input.url } : {}),
      ...(input.audioUrl ? { audioUrl: input.audioUrl } : {}),
      ...(input.lang ? { lang: input.lang } : {}),
    },
    { immediate: true },
  );
}

/**
 * Fetches all recording listening/annotation states in one query, keyed by clean track ID
 * (without the `recording:` prefix).
 */
export async function getRecordingUserStates(): Promise<Map<string, RecordingHistoryItem>> {
  const history = (await listHistory(500)) as RecordingHistoryItem[];
  const map = new Map<string, RecordingHistoryItem>();
  for (const item of history) {
    if (!item || !item.id) continue;
    if (item.itemType !== 'recording' && !item.id.startsWith('recording:')) continue;
    const cleanId = item.id.replace(/^recording:/, '');
    const existing = map.get(cleanId);
    if (!existing || (item.updatedAt || 0) >= (existing.updatedAt || 0)) {
      map.set(cleanId, item);
    }
  }
  return map;
}

export async function markTrackListened(input: MarkListenedInput): Promise<RecordingHistoryItem> {
  const histId = toRecordingHistoryId(input.id);
  const cleanTrackId = toSafeDocId(input.id.replace(/^recording:/, ''));

  if (hasAuthHint()) {
    const auth = (await loadAuthSdk()) as AuthWave9Module;
    if (typeof auth.markRecordingListened === 'function') {
      return auth.markRecordingListened({ ...input, id: histId });
    }
  }

  const now = Date.now();
  const targetListenedAt =
    typeof input.lastListenedAt === 'number' &&
    Number.isFinite(input.lastListenedAt) &&
    input.lastListenedAt > 0
      ? Math.min(Math.floor(input.lastListenedAt), now)
      : now;
  const existing = readLocalArray<RecordingHistoryItem>(HISTORY_STORAGE_KEY);
  const prev = existing.find(
    (h) => toSafeDocId(h.id) === histId || toSafeDocId(h.id) === cleanTrackId,
  );
  const computed = computeNextListenedRecord({
    prevDates: prev?.listenedDates,
    prevLastListenedAt: prev?.lastListenedAt,
    prevListenCount: prev?.listenCount,
    targetTimestamp: targetListenedAt,
    isEdit: input.incrementCount === false,
  });
  const item: RecordingHistoryItem = {
    ...(prev ?? {}),
    id: histId,
    itemType: 'recording',
    title: input.title || prev?.title || 'Kirtan Recording',
    positionSec: prev?.positionSec ?? 0,
    ...(typeof input.durationSec === 'number' && Number.isFinite(input.durationSec)
      ? { durationSec: Math.max(0, Math.min(86400, Math.floor(input.durationSec))) }
      : typeof prev?.durationSec === 'number'
        ? { durationSec: prev.durationSec }
        : {}),
    ...(input.url ? { url: input.url } : prev?.url ? { url: prev.url } : {}),
    ...(input.audioUrl ? { audioUrl: input.audioUrl } : prev?.audioUrl ? { audioUrl: prev.audioUrl } : {}),
    ...(input.lang ? { lang: input.lang } : prev?.lang ? { lang: prev.lang } : {}),
    ...(prev?.annotation ? { annotation: prev.annotation } : {}),
    listened: true,
    lastListenedAt: computed.lastListenedAt,
    listenedDates: computed.listenedDates,
    listenCount: computed.listenCount,
    updatedAt: now,
  };
  const next = [
    item,
    ...existing.filter((h) => toSafeDocId(h.id) !== histId && toSafeDocId(h.id) !== cleanTrackId),
  ].slice(0, 500);
  writeLocalArray(HISTORY_STORAGE_KEY, next);
  emitLocalChange('history');
  return item;
}

export async function unmarkTrackListened(trackId: string): Promise<RecordingHistoryItem | null> {
  const histId = toRecordingHistoryId(trackId);
  const cleanTrackId = toSafeDocId(trackId.replace(/^recording:/, ''));

  if (hasAuthHint()) {
    const auth = (await loadAuthSdk()) as AuthWave9Module;
    if (typeof auth.clearRecordingListened === 'function') {
      return auth.clearRecordingListened(histId);
    }
  }

  const existing = readLocalArray<RecordingHistoryItem>(HISTORY_STORAGE_KEY);
  const prev = existing.find(
    (h) => toSafeDocId(h.id) === histId || toSafeDocId(h.id) === cleanTrackId,
  );
  if (!prev) return null;

  const updated: RecordingHistoryItem = {
    ...prev,
    id: histId,
    listened: false,
    listenedDates: [],
    listenCount: 0,
    updatedAt: Date.now(),
  };
  delete updated.lastListenedAt;

  const next = [
    updated,
    ...existing.filter((h) => toSafeDocId(h.id) !== histId && toSafeDocId(h.id) !== cleanTrackId),
  ].slice(0, 500);
  writeLocalArray(HISTORY_STORAGE_KEY, next);
  emitLocalChange('history');
  return updated;
}

export async function saveTrackAnnotation(
  input: SaveAnnotationInput,
): Promise<RecordingHistoryItem> {
  const histId = toRecordingHistoryId(input.id);
  const cleanTrackId = toSafeDocId(input.id.replace(/^recording:/, ''));
  const trimmedNote = input.annotation.trim().slice(0, 2000);

  if (hasAuthHint()) {
    const auth = (await loadAuthSdk()) as AuthWave9Module;
    if (typeof auth.saveRecordingAnnotation === 'function') {
      return auth.saveRecordingAnnotation({ ...input, id: histId, annotation: trimmedNote });
    }
  }

  const now = Date.now();
  const existing = readLocalArray<RecordingHistoryItem>(HISTORY_STORAGE_KEY);
  const prev = existing.find(
    (h) => toSafeDocId(h.id) === histId || toSafeDocId(h.id) === cleanTrackId,
  );
  const item: RecordingHistoryItem = {
    ...(prev ?? {}),
    id: histId,
    itemType: 'recording',
    title: input.title || prev?.title || 'Kirtan Recording',
    positionSec: prev?.positionSec ?? 0,
    ...(typeof input.durationSec === 'number' && Number.isFinite(input.durationSec)
      ? { durationSec: Math.max(0, Math.min(86400, Math.floor(input.durationSec))) }
      : typeof prev?.durationSec === 'number'
        ? { durationSec: prev.durationSec }
        : {}),
    ...(input.url ? { url: input.url } : prev?.url ? { url: prev.url } : {}),
    ...(input.audioUrl ? { audioUrl: input.audioUrl } : prev?.audioUrl ? { audioUrl: prev.audioUrl } : {}),
    ...(input.lang ? { lang: input.lang } : prev?.lang ? { lang: prev.lang } : {}),
    ...(prev?.listened !== undefined ? { listened: prev.listened } : {}),
    ...(typeof prev?.lastListenedAt === 'number' ? { lastListenedAt: prev.lastListenedAt } : {}),
    ...(Array.isArray(prev?.listenedDates)
      ? { listenedDates: normalizeListenedDates(prev.listenedDates) }
      : {}),
    ...(typeof prev?.listenCount === 'number' ? { listenCount: prev.listenCount } : {}),
    updatedAt: now,
  };
  if (trimmedNote) {
    item.annotation = trimmedNote;
  } else {
    delete item.annotation;
  }

  const next = [
    item,
    ...existing.filter((h) => toSafeDocId(h.id) !== histId && toSafeDocId(h.id) !== cleanTrackId),
  ].slice(0, 500);
  writeLocalArray(HISTORY_STORAGE_KEY, next);
  emitLocalChange('history');
  return item;
}

// -----------------------------
// Custom Playlists
// -----------------------------

export async function listPlaylists(): Promise<PlaylistItem[]> {
  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    return auth.getPlaylists();
  }
  return readLocalArray<PlaylistItem>(PLAYLISTS_STORAGE_KEY).sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
  );
}

export async function createUserPlaylist(
  name: string,
  initialTracks: PlaylistTrackRef[] = [],
): Promise<PlaylistItem> {
  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    return auth.createPlaylist(name, initialTracks);
  }
  const now = Date.now();
  const created: PlaylistItem = {
    id: `pl-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim().slice(0, 120) || 'Playlist',
    trackIds: initialTracks.map((t) => t.id),
    tracks: initialTracks,
    createdAt: now,
    updatedAt: now,
  };
  const existing = readLocalArray<PlaylistItem>(PLAYLISTS_STORAGE_KEY);
  writeLocalArray(PLAYLISTS_STORAGE_KEY, [created, ...existing]);
  emitLocalChange('playlists');
  return created;
}

export async function addTrackToUserPlaylist(
  playlistId: string,
  track: PlaylistTrackRef,
): Promise<PlaylistItem | null> {
  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    return auth.addTrackToPlaylist(playlistId, track);
  }
  const existing = readLocalArray<PlaylistItem>(PLAYLISTS_STORAGE_KEY);
  const target = existing.find((p) => p.id === playlistId);
  if (!target) return null;
  if (!target.trackIds.includes(track.id)) {
    target.trackIds.push(track.id);
    target.tracks = [...(target.tracks || []), track];
    target.updatedAt = Date.now();
    writeLocalArray(PLAYLISTS_STORAGE_KEY, existing);
    emitLocalChange('playlists');
  }
  return target;
}

export async function deleteUserPlaylist(playlistId: string): Promise<void> {
  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    await auth.deletePlaylist(playlistId);
    return;
  }
  const existing = readLocalArray<PlaylistItem>(PLAYLISTS_STORAGE_KEY);
  writeLocalArray(
    PLAYLISTS_STORAGE_KEY,
    existing.filter((p) => p.id !== playlistId),
  );
  emitLocalChange('playlists');
}

// -----------------------------
// Account Page Auth Helpers (only invoked on /account)
// -----------------------------

export async function subscribeAccountAuth(cb: (user: AuthUser | null) => void): Promise<() => void> {
  const auth = await loadAuthSdk();
  if (!auth.isFirebaseConfigured()) {
    cb(null);
    return () => {};
  }
  return auth.onAuthChange((user) => {
    setAuthHint(Boolean(user));
    cb(user);
  });
}

export async function requestAccountEmailLink(email: string, continueUrl?: string): Promise<string> {
  const auth = await loadAuthSdk();
  if (!auth.isFirebaseConfigured()) {
    throw new Error(
      'Optional account sign-in is not configured in this environment. Your bookmarks and playlists remain saved locally in this browser.',
    );
  }
  const result = await auth.requestEmailSignInLink(email, continueUrl);
  return result.message || 'Sign-in link sent! Please check your inbox.';
}

export async function tryCompleteAccountEmailLink(): Promise<AuthUser | null> {
  const auth = await loadAuthSdk();
  if (!auth.isPendingEmailLinkSignIn(window.location.href)) return null;
  const user = await auth.completeEmailLinkSignIn(window.location.href);
  if (user) setAuthHint(true);
  return user;
}

export async function signInAccountGoogle(): Promise<AuthUser | null> {
  const auth = await loadAuthSdk();
  if (!auth.isFirebaseConfigured()) {
    throw new Error(
      'Google Sign-In is not configured in this environment. Your bookmarks and playlists remain saved locally in this browser.',
    );
  }
  const user = await auth.signInWithGoogle();
  if (user) setAuthHint(true);
  return user;
}

export async function signOutAccount(): Promise<void> {
  setAuthHint(false);
  const auth = await loadAuthSdk();
  await auth.signOutUser();
}

export async function exportAccountData(): Promise<unknown> {
  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    if (auth.isFirebaseConfigured() && auth.getCurrentUser()) {
      return auth.exportMyData();
    }
  }
  return {
    exportedAt: new Date().toISOString(),
    source: 'local-browser-storage',
    bookmarks: await listBookmarks(),
    history: await listHistory(100),
    playlists: await listPlaylists(),
  };
}

export async function clearAllUserData(): Promise<'cloud' | 'local'> {
  try {
    window.localStorage.removeItem(BOOKMARKS_STORAGE_KEY);
    window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    window.localStorage.removeItem(PLAYLISTS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }

  let mode: 'cloud' | 'local' = 'local';
  if (hasAuthHint()) {
    const auth = (await loadAuthSdk()) as Awaited<ReturnType<typeof loadAuthSdk>> & {
      clearAllCloudUserData?: () => Promise<void>;
    };
    if (auth.isFirebaseConfigured() && auth.getCurrentUser()) {
      await auth.clearAllCloudUserData?.();
      mode = 'cloud';
    }
  }

  emitLocalChange('all');
  return mode;
}

export async function deleteAccountOrLocalData(): Promise<'cloud' | 'local'> {
  if (hasAuthHint()) {
    const auth = await loadAuthSdk();
    if (auth.isFirebaseConfigured() && auth.getCurrentUser()) {
      await auth.deleteMyAccount();
      setAuthHint(false);
      return 'cloud';
    }
  }
  try {
    window.localStorage.removeItem(BOOKMARKS_STORAGE_KEY);
    window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    window.localStorage.removeItem(PLAYLISTS_STORAGE_KEY);
  } catch {
    // Ignore
  }
  emitLocalChange('all');
  return 'local';
}

// -----------------------------
// Declarative Bookmark & Download DOM Hooks
// -----------------------------

export function initBookmarkButtons(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-testid="bookmark-btn"]');
  buttons.forEach((btn) => {
    const itemId = btn.dataset.bookmarkId;
    if (!itemId) return;

    const syncButton = (saved: boolean) => {
      btn.setAttribute('aria-pressed', String(saved));
      btn.classList.toggle('is-bookmarked', saved);
      const star = btn.querySelector<HTMLElement>('[data-bookmark-star]');
      if (star) {
        star.textContent = saved ? '★' : '☆';
      }
      const saveEn = btn.dataset.saveEn || 'Bookmark';
      const saveNative = btn.dataset.saveNative || saveEn;
      const savedEn = btn.dataset.savedEn || 'Bookmarked';
      const savedNative = btn.dataset.savedNative || savedEn;
      const enSpan = btn.querySelector<HTMLElement>('[data-ui-en]');
      const nativeSpan = btn.querySelector<HTMLElement>('[data-ui-native]');
      if (enSpan) enSpan.textContent = saved ? savedEn : saveEn;
      if (nativeSpan) nativeSpan.textContent = saved ? savedNative : saveNative;
      btn.dataset.labelEn = saved ? savedEn : saveEn;
      btn.dataset.labelNative = saved ? savedNative : saveNative;
      const mode = document.documentElement.getAttribute('data-ui') === 'strict' ? 'strict' : 'simple';
      const activeLabel = mode === 'strict' ? btn.dataset.labelNative : btn.dataset.labelEn;
      btn.setAttribute('aria-label', activeLabel);
      btn.setAttribute('title', activeLabel);
    };

    void checkIsBookmarked(itemId).then(syncButton);

    if (btn.dataset.gsBookmarkBound === '1') return;
    btn.dataset.gsBookmarkBound = '1';
    btn.addEventListener('click', async () => {
      const langAttr = document.documentElement.lang;
      const lang = langAttr === 'hi' ? 'hi' : 'pa';
      const rawType = btn.dataset.bookmarkType;
      const itemType: BookmarkItem['itemType'] =
        rawType === 'recording' || rawType === 'book' ? rawType : 'chapter';
      const saved = await toggleUserBookmark({
        id: itemId,
        itemType,
        title: btn.dataset.bookmarkTitle || document.title,
        url: btn.dataset.bookmarkUrl || window.location.pathname,
        subtitle: btn.dataset.bookmarkSubtitle || undefined,
        lang,
      });
      syncButton(saved);
    });
  });
}

export function initDownloadEventButtons(): void {
  const links = document.querySelectorAll<HTMLElement>('[data-download-item-id]');
  links.forEach((el) => {
    if (el.dataset.gsDownloadBound === '1') return;
    el.dataset.gsDownloadBound = '1';
    el.addEventListener('click', () => {
      const itemId = el.dataset.downloadItemId;
      if (!itemId) return;
      const itemType = el.dataset.downloadItemType === 'recording' ? 'recording' : 'book';
      window.dispatchEvent(
        new CustomEvent('gs:media-download', {
          detail: {
            itemId,
            itemType,
            lang: document.documentElement.lang === 'hi' ? 'hi' : 'pa',
          },
        }),
      );
    });
  });
}
