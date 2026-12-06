import type { FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import type { Functions } from 'firebase/functions';

export const AUTH_HINT_STORAGE_KEY = 'gs_auth_hint';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

const FUNCTIONS_REGION = 'asia-south1';

let appPromise: Promise<FirebaseApp | null> | null = null;
let authPromise: Promise<Auth | null> | null = null;
let dbPromise: Promise<Firestore | null> | null = null;
let functionsPromise: Promise<Functions | null> | null = null;

function readEnv(): Record<string, string | undefined> {
  try {
    return ((import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {});
  } catch {
    return {};
  }
}

/**
 * Synchronous hint stored in localStorage while a user is signed in.
 * Allows anonymous pages (home, chapters, kirtan) to short-circuit cleanly
 * without ever downloading `firebase/app`, `firebase/auth`, or `firebase/firestore`.
 */
export function hasAuthHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(AUTH_HINT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAuthHint(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTH_HINT_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function clearAuthHint(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(AUTH_HINT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Returns true on dedicated auth/admin routes where Firebase Auth should load eagerly
 * even when `gs_auth_hint` is not yet set.
 */
export function isAuthRoute(pathname?: string): boolean {
  const path = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '');
  return /(^|\/)(account|admin)(\/|$)/.test(path);
}

export function getFirebaseConfig(): FirebaseConfig | null {
  const env = readEnv();
  const apiKey = env.PUBLIC_FIREBASE_API_KEY?.trim();
  const authDomain = env.PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = env.PUBLIC_FIREBASE_PROJECT_ID?.trim();

  if (!apiKey || !authDomain || !projectId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    ...(env.PUBLIC_FIREBASE_APP_ID?.trim() ? { appId: env.PUBLIC_FIREBASE_APP_ID.trim() } : {}),
    ...(env.PUBLIC_FIREBASE_STORAGE_BUCKET?.trim()
      ? { storageBucket: env.PUBLIC_FIREBASE_STORAGE_BUCKET.trim() }
      : {}),
    ...(env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim()
      ? { messagingSenderId: env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID.trim() }
      : {}),
  };
}

export function isFirebaseConfigured(): boolean {
  return getFirebaseConfig() !== null;
}

export function isEmulatorMode(): boolean {
  const env = readEnv();
  return env.PUBLIC_USE_EMULATORS === 'true';
}

export function getFunctionsBaseUrl(): string | null {
  const env = readEnv();
  const explicit = env.PUBLIC_FUNCTIONS_BASE_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/$/, '');
  }
  const projectId = env.PUBLIC_FIREBASE_PROJECT_ID?.trim();
  if (!projectId) {
    return null;
  }
  if (isEmulatorMode()) {
    return `http://127.0.0.1:5001/${projectId}/${FUNCTIONS_REGION}`;
  }
  return `https://${FUNCTIONS_REGION}-${projectId}.cloudfunctions.net`;
}

/**
 * Lazily initializes the Firebase client app ONLY when configured and in a browser.
 * Returns null gracefully when unconfigured so anonymous static browsing never breaks.
 */
export async function getFirebaseApp(): Promise<FirebaseApp | null> {
  if (typeof window === 'undefined') return null;
  const config = getFirebaseConfig();
  if (!config) return null;

  if (!appPromise) {
    appPromise = (async () => {
      try {
        const { initializeApp, getApps, getApp } = await import('firebase/app');
        return getApps().length > 0 ? getApp() : initializeApp(config);
      } catch {
        return null;
      }
    })();
  }
  return appPromise;
}

/**
 * Lazily initializes Firebase Auth (never uses anonymous auth).
 */
export async function getFirebaseAuth(): Promise<Auth | null> {
  if (typeof window === 'undefined') return null;
  if (!isFirebaseConfigured()) return null;

  if (!authPromise) {
    authPromise = (async () => {
      const app = await getFirebaseApp();
      if (!app) return null;
      try {
        const { getAuth, connectAuthEmulator } = await import('firebase/auth');
        const auth = getAuth(app);
        if (isEmulatorMode()) {
          try {
            connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
          } catch {
            // Already connected
          }
        }
        return auth;
      } catch {
        return null;
      }
    })();
  }
  return authPromise;
}

/**
 * Lazily initializes Firestore client SDK.
 */
export async function getFirebaseDb(): Promise<Firestore | null> {
  if (typeof window === 'undefined') return null;
  if (!isFirebaseConfigured()) return null;

  if (!dbPromise) {
    dbPromise = (async () => {
      const app = await getFirebaseApp();
      if (!app) return null;
      try {
        const { getFirestore, connectFirestoreEmulator } = await import('firebase/firestore');
        const db = getFirestore(app);
        if (isEmulatorMode()) {
          try {
            connectFirestoreEmulator(db, '127.0.0.1', 8080);
          } catch {
            // Already connected
          }
        }
        return db;
      } catch {
        return null;
      }
    })();
  }
  return dbPromise;
}

/**
 * Lazily initializes Firebase Functions client SDK targeting asia-south1.
 */
export async function getFirebaseFunctions(): Promise<Functions | null> {
  if (typeof window === 'undefined') return null;
  if (!isFirebaseConfigured()) return null;

  if (!functionsPromise) {
    functionsPromise = (async () => {
      const app = await getFirebaseApp();
      if (!app) return null;
      try {
        const { getFunctions, connectFunctionsEmulator } = await import('firebase/functions');
        const fns = getFunctions(app, FUNCTIONS_REGION);
        if (isEmulatorMode()) {
          try {
            connectFunctionsEmulator(fns, '127.0.0.1', 5001);
          } catch {
            // Already connected
          }
        }
        return fns;
      } catch {
        return null;
      }
    })();
  }
  return functionsPromise;
}
