// Client bridge that dynamically delegates to @auth (src/lib/auth/index.ts)
// and @analytics (src/lib/analytics/index.ts) when merged, while keeping
// standalone branch builds & anonymous browsing 100% functional via localStorage.

export type ConsentState = 'unset' | 'granted' | 'denied';

export interface BookmarkRecord {
  id: string;
  type: 'chapter' | 'recording' | 'book';
  title: string;
  url: string;
  lang?: string;
  artist?: string;
  audioUrl?: string;
  createdAt?: string | number;
}

export interface HistoryRecord {
  id: string;
  title: string;
  artist?: string;
  audioUrl: string;
  positionSec: number;
  durationSec?: number;
  updatedAt?: string | number;
}

export interface PlaylistTrackRef {
  id: string;
  title: string;
  artist?: string;
  audioUrl: string;
}

export interface PlaylistRecord {
  id: string;
  name: string;
  tracks: PlaylistTrackRef[];
  createdAt?: string | number;
  updatedAt?: string | number;
}

export interface AuthUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
}

type AuthModule = Record<string, (...args: unknown[]) => unknown>;
type AnalyticsModule = Record<string, (...args: unknown[]) => unknown>;

const authModules = import.meta.glob('./auth/index.ts', { eager: true }) as Record<
  string,
  AuthModule
>;
const analyticsModules = import.meta.glob('./analytics/index.ts', { eager: true }) as Record<
  string,
  AnalyticsModule
>;

function getAuthMod(): AuthModule | null {
  const values = Object.values(authModules);
  return values.length > 0 ? values[0] : null;
}

function getAnalyticsMod(): AnalyticsModule | null {
  const values = Object.values(analyticsModules);
  return values.length > 0 ? values[0] : null;
}

export const CONSENT_STORAGE_KEY = 'gs_analytics_consent_v1';
export const CONSENT_CHANGE_EVENT = 'gs:consent-change';
export const BOOKMARKS_STORAGE_KEY = 'gs_bookmarks_v1';
export const HISTORY_STORAGE_KEY = 'gs_history_v1';
export const PLAYLISTS_STORAGE_KEY = 'gs_playlists_v1';

// -----------------------------
// Analytics & Consent Bridge
// -----------------------------

export function initSiteAnalytics(): void {
  const mod = getAnalyticsMod();
  if (mod && typeof mod.initAnalytics === 'function') {
    mod.initAnalytics();
  }
}

export function getConsentState(): ConsentState {
  const mod = getAnalyticsMod();
  if (mod && typeof mod.getConsentState === 'function') {
    return mod.getConsentState() as ConsentState;
  }
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return 'unset';
    const parsed = JSON.parse(raw) as { state?: string };
    if (parsed.state === 'granted' || parsed.state === 'denied') {
      return parsed.state;
    }
    return 'unset';
  } catch {
    return 'unset';
  }
}

export function setConsentState(state: 'granted' | 'denied'): void {
  const mod = getAnalyticsMod();
  if (mod && typeof mod.setConsentState === 'function') {
    mod.setConsentState(state);
    return;
  }
  const record = { state, updatedAt: new Date().toISOString(), version: 1 };
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(CONSENT_CHANGE_EVENT, { detail: record }));
}

export function shouldShowConsentBanner(): boolean {
  const mod = getAnalyticsMod();
  if (mod && typeof mod.shouldShowConsentBanner === 'function') {
    return Boolean(mod.shouldShowConsentBanner());
  }
  return getConsentState() === 'unset';
}

export function onConsentChange(cb: (state: ConsentState) => void): () => void {
  const mod = getAnalyticsMod();
  if (mod && typeof mod.onConsentChange === 'function') {
    const unsub = mod.onConsentChange((arg: unknown) => {
      if (typeof arg === 'string') {
        cb(arg as ConsentState);
      } else if (arg && typeof arg === 'object' && 'state' in arg) {
        cb((arg as { state: ConsentState }).state);
      } else {
        cb(getConsentState());
      }
    });
    return typeof unsub === 'function' ? (unsub as () => void) : () => {};
  }

  const handler = () => cb(getConsentState());
  window.addEventListener(CONSENT_CHANGE_EVENT, handler);
  return () => window.removeEventListener(CONSENT_CHANGE_EVENT, handler);
}

// -----------------------------
// Auth Bridge (Optional Accounts)
// -----------------------------

export function isAuthConfigured(): boolean {
  const mod = getAuthMod();
  if (mod && typeof mod.isFirebaseConfigured === 'function') {
    return Boolean(mod.isFirebaseConfigured());
  }
  return false;
}

export function onAuthStateChangedSafe(cb: (user: AuthUserSummary | null) => void): () => void {
  const mod = getAuthMod();
  if (mod && typeof mod.onAuthChange === 'function') {
    const unsub = mod.onAuthChange((u: unknown) => {
      if (u && typeof u === 'object') {
        const usr = u as Record<string, unknown>;
        cb({
          uid: String(usr.uid ?? ''),
          email: usr.email ? String(usr.email) : null,
          displayName: usr.displayName ? String(usr.displayName) : null,
        });
      } else {
        cb(null);
      }
    });
    return typeof unsub === 'function' ? (unsub as () => void) : () => {};
  }
  cb(null);
  return () => {};
}

export async function requestEmailLink(email: string, continueUrl?: string): Promise<string> {
  const mod = getAuthMod();
  if (!mod || typeof mod.requestEmailSignInLink !== 'function' || !isAuthConfigured()) {
    throw new Error(
      'Optional account sign-in is not configured in this environment. Your bookmarks and playlists remain saved locally in this browser.',
    );
  }
  await mod.requestEmailSignInLink(email, continueUrl);
  return 'Sign-in link sent! Please check your email inbox.';
}

export async function tryCompleteEmailLinkSignIn(): Promise<boolean> {
  const mod = getAuthMod();
  if (!mod || typeof mod.isPendingEmailLinkSignIn !== 'function') return false;
  if (!mod.isPendingEmailLinkSignIn(window.location.href)) return false;
  if (typeof mod.completeEmailLinkSignIn === 'function') {
    await mod.completeEmailLinkSignIn(window.location.href);
    return true;
  }
  return false;
}

export async function signInGoogle(): Promise<void> {
  const mod = getAuthMod();
  if (!mod || typeof mod.signInWithGoogle !== 'function' || !isAuthConfigured()) {
    throw new Error(
      'Google Sign-In is not configured in this environment. Your bookmarks and playlists remain saved locally in this browser.',
    );
  }
  await mod.signInWithGoogle();
}

export async function signOutAccount(): Promise<void> {
  const mod = getAuthMod();
  if (mod && typeof mod.signOutUser === 'function') {
    await mod.signOutUser();
  }
}

export async function exportAccountData(): Promise<Record<string, unknown>> {
  const mod = getAuthMod();
  if (mod && typeof mod.exportMyData === 'function' && isAuthConfigured()) {
    const user = typeof mod.getCurrentUser === 'function' ? mod.getCurrentUser() : null;
    if (user) {
      const res = await mod.exportMyData();
      return (res as Record<string, unknown>) || {};
    }
  }
  return {
    exportedAt: new Date().toISOString(),
    source: 'local-browser-storage',
    bookmarks: await listBookmarks(),
    history: await listHistory(),
    playlists: await listPlaylists(),
    analyticsConsent: getConsentState(),
  };
}

export async function deleteAccountOrLocalData(): Promise<'cloud' | 'local'> {
  const mod = getAuthMod();
  if (mod && typeof mod.deleteMyAccount === 'function' && isAuthConfigured()) {
    const user = typeof mod.getCurrentUser === 'function' ? mod.getCurrentUser() : null;
    if (user) {
      await mod.deleteMyAccount();
      return 'cloud';
    }
  }
  try {
    localStorage.removeItem(BOOKMARKS_STORAGE_KEY);
    localStorage.removeItem(HISTORY_STORAGE_KEY);
    localStorage.removeItem(PLAYLISTS_STORAGE_KEY);
  } catch {
    // Ignore
  }
  return 'local';
}

// -----------------------------
// User Data Bridge (Bookmarks, History, Playlists)
// -----------------------------

function readLocalList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as T[];
    if (parsed && typeof parsed === 'object') {
      return Object.values(parsed as Record<string, T>);
    }
    return [];
  } catch {
    return [];
  }
}

function writeLocalList<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore
  }
}

export async function listBookmarks(): Promise<BookmarkRecord[]> {
  const mod = getAuthMod();
  if (mod && typeof mod.getBookmarks === 'function') {
    const res = await mod.getBookmarks();
    return Array.isArray(res) ? (res as BookmarkRecord[]) : [];
  }
  return readLocalList<BookmarkRecord>(BOOKMARKS_STORAGE_KEY);
}

export async function checkIsBookmarked(id: string): Promise<boolean> {
  const mod = getAuthMod();
  if (mod && typeof mod.isBookmarked === 'function') {
    return Boolean(await mod.isBookmarked(id));
  }
  return readLocalList<BookmarkRecord>(BOOKMARKS_STORAGE_KEY).some((b) => b.id === id);
}

export async function toggleUserBookmark(item: BookmarkRecord): Promise<boolean> {
  const mod = getAuthMod();
  if (mod && typeof mod.toggleBookmark === 'function') {
    const res = await mod.toggleBookmark(item);
    return Boolean(res);
  }
  const list = readLocalList<BookmarkRecord>(BOOKMARKS_STORAGE_KEY);
  const idx = list.findIndex((b) => b.id === item.id);
  if (idx >= 0) {
    list.splice(idx, 1);
    writeLocalList(BOOKMARKS_STORAGE_KEY, list);
    return false;
  }
  list.unshift({ ...item, createdAt: new Date().toISOString() });
  writeLocalList(BOOKMARKS_STORAGE_KEY, list);
  return true;
}

export async function removeUserBookmark(id: string): Promise<void> {
  const mod = getAuthMod();
  if (mod && typeof mod.removeBookmark === 'function') {
    await mod.removeBookmark(id);
    return;
  }
  const list = readLocalList<BookmarkRecord>(BOOKMARKS_STORAGE_KEY).filter((b) => b.id !== id);
  writeLocalList(BOOKMARKS_STORAGE_KEY, list);
}

export async function listHistory(limit = 20): Promise<HistoryRecord[]> {
  const mod = getAuthMod();
  if (mod && typeof mod.getHistory === 'function') {
    const res = await mod.getHistory(limit);
    return Array.isArray(res) ? (res as HistoryRecord[]) : [];
  }
  return readLocalList<HistoryRecord>(HISTORY_STORAGE_KEY).slice(0, limit);
}

let lastLocalHistorySave = 0;

export async function savePlaybackProgress(
  item: HistoryRecord,
  options?: { immediate?: boolean },
): Promise<void> {
  const mod = getAuthMod();
  if (mod && typeof mod.recordPlaybackProgress === 'function') {
    await mod.recordPlaybackProgress(item, options);
    return;
  }
  const now = Date.now();
  if (!options?.immediate && now - lastLocalHistorySave < 15000) {
    return;
  }
  lastLocalHistorySave = now;
  const list = readLocalList<HistoryRecord>(HISTORY_STORAGE_KEY).filter((h) => h.id !== item.id);
  list.unshift({ ...item, updatedAt: new Date().toISOString() });
  writeLocalList(HISTORY_STORAGE_KEY, list.slice(0, 30));
}

export async function listPlaylists(): Promise<PlaylistRecord[]> {
  const mod = getAuthMod();
  if (mod && typeof mod.getPlaylists === 'function') {
    const res = await mod.getPlaylists();
    return Array.isArray(res) ? (res as PlaylistRecord[]) : [];
  }
  return readLocalList<PlaylistRecord>(PLAYLISTS_STORAGE_KEY);
}

export async function createUserPlaylist(name: string): Promise<PlaylistRecord> {
  const cleanName = name.trim();
  const mod = getAuthMod();
  if (mod && typeof mod.createPlaylist === 'function') {
    const res = await mod.createPlaylist(cleanName, []);
    return res as PlaylistRecord;
  }
  const list = readLocalList<PlaylistRecord>(PLAYLISTS_STORAGE_KEY);
  const created: PlaylistRecord = {
    id: `pl-${Date.now()}`,
    name: cleanName,
    tracks: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  list.unshift(created);
  writeLocalList(PLAYLISTS_STORAGE_KEY, list);
  return created;
}

export async function deleteUserPlaylist(id: string): Promise<void> {
  const mod = getAuthMod();
  if (mod && typeof mod.deletePlaylist === 'function') {
    await mod.deletePlaylist(id);
    return;
  }
  const list = readLocalList<PlaylistRecord>(PLAYLISTS_STORAGE_KEY).filter((p) => p.id !== id);
  writeLocalList(PLAYLISTS_STORAGE_KEY, list);
}

// -----------------------------
// Declarative Bookmark & Download DOM Hooks
// -----------------------------

export function initBookmarkButtons(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-testid="bookmark-btn"]');
  buttons.forEach((btn) => {
    const itemId = btn.dataset.bookmarkId;
    if (!itemId) return;

    const syncLabel = (saved: boolean) => {
      btn.setAttribute('aria-pressed', String(saved));
      btn.classList.toggle('is-bookmarked', saved);
      const saveLabel = btn.dataset.saveLabel || 'Bookmark';
      const savedLabel = btn.dataset.savedLabel || 'Bookmarked';
      btn.textContent = saved ? `★ ${savedLabel}` : `☆ ${saveLabel}`;
    };

    void checkIsBookmarked(itemId).then(syncLabel);

    if (btn.dataset.gsBookmarkBound === '1') return;
    btn.dataset.gsBookmarkBound = '1';
    btn.addEventListener('click', async () => {
      const saved = await toggleUserBookmark({
        id: itemId,
        type: (btn.dataset.bookmarkType as BookmarkRecord['type']) || 'chapter',
        title: btn.dataset.bookmarkTitle || document.title,
        url: btn.dataset.bookmarkUrl || window.location.pathname,
        lang: document.documentElement.lang || 'pa',
        artist: btn.dataset.bookmarkArtist,
        audioUrl: btn.dataset.bookmarkAudioUrl,
      });
      syncLabel(saved);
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
            lang: document.documentElement.lang || 'pa',
          },
        }),
      );
    });
  });
}
