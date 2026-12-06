import type { User } from 'firebase/auth';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  getFunctionsBaseUrl,
  isFirebaseConfigured,
} from './firebase';
import {
  clearLocalUserData,
  getLocalUserDataSnapshot,
  mergeLocalDataToCloud,
  type BookmarkItem,
  type HistoryItem,
  type PlaylistItem,
} from './userData';

const PENDING_EMAIL_KEY = 'gs_pending_email_signin_v1';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isAdmin: boolean;
}

export interface SignInLinkResult {
  ok: boolean;
  status: 'sent' | 'dev_logged' | 'rate_limited' | 'unconfigured' | 'error';
  message?: string;
}

export interface AdminMediaStat {
  itemId: string;
  itemType: 'recording' | 'book' | string;
  plays: number;
  downloads: number;
  lastEventAt: string | null;
  lang?: string;
}

export interface AdminAuditLogEntry {
  id: string;
  eventType: string;
  uid: string | null;
  ipHashPrefix: string;
  status: string;
  createdAt: string | null;
  provider?: string | null;
}

export interface AdminDashboardStats {
  generatedAt: string;
  summary: {
    totalPlays: number;
    totalDownloads: number;
    trackedItems: number;
    recentSignIns24h: number;
    recentAuditEvents: number;
  };
  topMedia: AdminMediaStat[];
  recentAuditLogs: AdminAuditLogEntry[];
}

export interface UserDataExport {
  exportedAt: string;
  uid: string;
  profile: Record<string, unknown> | null;
  bookmarks: BookmarkItem[];
  history: HistoryItem[];
  playlists: PlaylistItem[];
}

let cachedUser: AuthUser | null = null;
const mergedSessionUids = new Set<string>();

async function toAuthUser(fbUser: User | null): Promise<AuthUser | null> {
  if (!fbUser || fbUser.isAnonymous) return null;
  let isAdmin = false;
  try {
    const token = await fbUser.getIdTokenResult();
    isAdmin = token.claims.admin === true;
  } catch {
    isAdmin = false;
  }
  return {
    uid: fbUser.uid,
    email: fbUser.email,
    displayName: fbUser.displayName,
    photoURL: fbUser.photoURL,
    isAdmin,
  };
}

async function logAuthEventBestEffort(
  eventType: 'sign_in_success' | 'sign_out' | 'account_deleted',
  provider?: string
): Promise<void> {
  try {
    const fns = await getFirebaseFunctions();
    if (!fns) return;
    const { httpsCallable } = await import('firebase/functions');
    const fn = httpsCallable(fns, 'logAuthEvent');
    await fn({ eventType, ...(provider ? { provider } : {}) });
  } catch {
    // Audit log callable is best-effort and must never break client auth flow
  }
}

async function ensureSessionMerged(uid: string): Promise<void> {
  if (mergedSessionUids.has(uid)) return;
  mergedSessionUids.add(uid);
  await mergeLocalDataToCloud(uid);
}

/**
 * Requests a passwordless email sign-in link via our server-side Gen 2 Cloud Function
 * (rate-limited, hashed-IP audit-logged, pluggable email provider).
 */
export async function requestEmailSignInLink(
  email: string,
  continueUrl?: string
): Promise<SignInLinkResult> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized)) {
    return { ok: false, status: 'error', message: 'Please enter a valid email address.' };
  }

  const baseUrl = getFunctionsBaseUrl();
  if (!isFirebaseConfigured() || !baseUrl) {
    return {
      ok: false,
      status: 'unconfigured',
      message:
        'Cloud sign-in is not configured in this environment. Your bookmarks, history, and playlists continue to work locally on this device.',
    };
  }

  const targetContinueUrl =
    continueUrl ||
    (typeof window !== 'undefined' ? window.location.href.split('?')[0] : undefined);

  try {
    const response = await fetch(`${baseUrl}/requestSignInLink`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: normalized,
        continueUrl: targetContinueUrl,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as Partial<SignInLinkResult>;

    if (response.status === 429) {
      return {
        ok: false,
        status: 'rate_limited',
        message:
          data.message || 'Too many requests. Please wait a few minutes before requesting another link.',
      };
    }

    if (!response.ok || !data.ok) {
      return {
        ok: false,
        status: 'error',
        message: data.message || 'Could not send sign-in link right now. Please try again later.',
      };
    }

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(PENDING_EMAIL_KEY, normalized);
      } catch {
        // Ignore storage error
      }
    }

    return {
      ok: true,
      status: data.status === 'dev_logged' ? 'dev_logged' : 'sent',
      message: data.message || 'Sign-in link sent. Please check your inbox.',
    };
  } catch {
    return {
      ok: false,
      status: 'error',
      message: 'Network error while requesting sign-in link. Please try again.',
    };
  }
}

/**
 * Lightweight check for whether a URL looks like a Firebase email sign-in link
 * without forcing Firebase SDK to load on every page visit.
 */
export function isPendingEmailLinkSignIn(url?: string): boolean {
  const href = url ?? (typeof window !== 'undefined' ? window.location.href : '');
  if (!href) return false;
  try {
    const parsed = new URL(href);
    const mode = parsed.searchParams.get('mode');
    const oobCode = parsed.searchParams.get('oobCode');
    return mode === 'signIn' && Boolean(oobCode);
  } catch {
    return false;
  }
}

/**
 * Completes an email-link sign-in when returning to the site from the emailed link.
 */
export async function completeEmailLinkSignIn(
  url?: string,
  emailOverride?: string
): Promise<AuthUser | null> {
  if (typeof window === 'undefined') return null;
  const href = url ?? window.location.href;
  if (!isFirebaseConfigured() || !isPendingEmailLinkSignIn(href)) {
    return null;
  }

  const auth = await getFirebaseAuth();
  if (!auth) return null;

  const { isSignInWithEmailLink, signInWithEmailLink } = await import('firebase/auth');
  if (!isSignInWithEmailLink(auth, href)) {
    return null;
  }

  let email = emailOverride?.trim().toLowerCase() || '';
  if (!email) {
    try {
      email = window.localStorage.getItem(PENDING_EMAIL_KEY) || '';
    } catch {
      email = '';
    }
  }
  if (!email) {
    throw new Error('EMAIL_REQUIRED_FOR_SIGNIN_LINK');
  }

  const credential = await signInWithEmailLink(auth, email, href);
  try {
    window.localStorage.removeItem(PENDING_EMAIL_KEY);
    // Strip oobCode from URL bar cleanly
    const cleanUrl = new URL(window.location.href);
    cleanUrl.search = '';
    window.history.replaceState({}, document.title, cleanUrl.toString());
  } catch {
    // Ignore history cleanup errors
  }

  const user = await toAuthUser(credential.user);
  cachedUser = user;
  if (user) {
    await ensureSessionMerged(user.uid);
    void logAuthEventBestEffort('sign_in_success', 'emailLink');
  }
  return user;
}

/**
 * Interactive Google Sign-In via popup.
 */
export async function signInWithGoogle(): Promise<AuthUser | null> {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase Auth is not configured in this environment.');
  }
  const auth = await getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth could not be initialized.');
  }

  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  const credential = await signInWithPopup(auth, provider);
  const user = await toAuthUser(credential.user);
  cachedUser = user;
  if (user) {
    await ensureSessionMerged(user.uid);
    void logAuthEventBestEffort('sign_in_success', 'google.com');
  }
  return user;
}

/**
 * Signs out the current user and records a sign_out audit event.
 */
export async function signOutUser(): Promise<void> {
  const auth = await getFirebaseAuth();
  if (auth?.currentUser && !auth.currentUser.isAnonymous) {
    await logAuthEventBestEffort('sign_out');
    const { signOut } = await import('firebase/auth');
    await signOut(auth);
  }
  cachedUser = null;
  mergedSessionUids.clear();
}

export function getCurrentUser(): AuthUser | null {
  return cachedUser;
}

/**
 * Subscribes to authentication state changes.
 * Gracefully invokes `cb(null)` and returns a no-op unsubscribe when unconfigured.
 */
export function onAuthChange(cb: (user: AuthUser | null) => void): () => void {
  if (typeof window === 'undefined' || !isFirebaseConfigured()) {
    cb(null);
    return () => {};
  }

  let unsubscribed = false;
  let innerUnsub: (() => void) | null = null;

  void (async () => {
    const auth = await getFirebaseAuth();
    if (!auth || unsubscribed) {
      if (!unsubscribed) cb(null);
      return;
    }
    const { onAuthStateChanged } = await import('firebase/auth');
    innerUnsub = onAuthStateChanged(auth, async (fbUser) => {
      if (unsubscribed) return;
      const user = await toAuthUser(fbUser);
      cachedUser = user;
      if (user) {
        await ensureSessionMerged(user.uid);
      }
      if (!unsubscribed) cb(user);
    });
  })();

  return () => {
    unsubscribed = true;
    if (innerUnsub) innerUnsub();
  };
}

/**
 * Checks whether the signed-in user holds the `admin: true` custom claim.
 */
export async function isAdminUser(): Promise<boolean> {
  if (!isFirebaseConfigured()) return false;
  const auth = await getFirebaseAuth();
  const fbUser = auth?.currentUser;
  if (!fbUser || fbUser.isAnonymous) return false;
  try {
    const token = await fbUser.getIdTokenResult();
    return token.claims.admin === true;
  } catch {
    return false;
  }
}

/**
 * DPDP Act / GDPR JSON data export.
 * Exports cloud account data via `exportUserData` callable when signed in,
 * or exports local browser bookmarks/history/playlists when browsing anonymously.
 */
export async function exportMyData(): Promise<UserDataExport> {
  const auth = await getFirebaseAuth();
  if (auth?.currentUser && !auth.currentUser.isAnonymous) {
    const fns = await getFirebaseFunctions();
    if (fns) {
      const { httpsCallable } = await import('firebase/functions');
      const callable = httpsCallable<undefined, UserDataExport>(fns, 'exportUserData');
      const result = await callable();
      return result.data;
    }
  }

  const local = getLocalUserDataSnapshot();
  return {
    exportedAt: new Date().toISOString(),
    uid: 'local-device',
    profile: null,
    bookmarks: local.bookmarks,
    history: local.history,
    playlists: local.playlists,
  };
}

/**
 * DPDP Act / GDPR complete account erasure.
 * Deletes all `users/{uid}/**` docs and Firebase Auth user via `deleteUserAccount` callable,
 * clears local cached data, and signs out.
 */
export async function deleteMyAccount(): Promise<{ deleted: boolean }> {
  const auth = await getFirebaseAuth();
  if (!auth?.currentUser || auth.currentUser.isAnonymous) {
    clearLocalUserData();
    return { deleted: true };
  }

  const fns = await getFirebaseFunctions();
  if (!fns) {
    throw new Error('Cloud Functions are not available in this environment.');
  }

  const { httpsCallable } = await import('firebase/functions');
  const callable = httpsCallable<undefined, { deleted: boolean }>(fns, 'deleteUserAccount');
  const result = await callable();

  clearLocalUserData();
  try {
    const { signOut } = await import('firebase/auth');
    await signOut(auth);
  } catch {
    // User already deleted server-side
  }
  cachedUser = null;
  mergedSessionUids.clear();

  return result.data;
}

/**
 * Fetches aggregate media stats and sanitized audit logs for the `/admin` dashboard.
 * Requires the signed-in user to have `admin: true` custom claim.
 */
export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const fns = await getFirebaseFunctions();
  if (!fns) {
    throw new Error('Firebase Functions are not configured.');
  }
  const { httpsCallable } = await import('firebase/functions');
  const callable = httpsCallable<undefined, AdminDashboardStats>(
    fns,
    'getAdminDashboardStats'
  );
  const result = await callable();
  return result.data;
}
