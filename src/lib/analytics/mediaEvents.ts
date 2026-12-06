/**
 * Gurmat Sidhant v2 — First-Party Media Play & Download Tracking
 *
 * - Sends anonymous aggregate play/download counts to `@auth`'s
 *   `recordMediaEvent` Cloud Function endpoint (no PII, no cookies).
 * - Deduplicates plays per track/book within a browser session so seeking,
 *   pausing, or resuming never double-counts.
 * - Gracefully no-ops when unconfigured or offline.
 * - Auto-wires listeners for custom DOM events `gs:media-play` and
 *   `gs:media-download`.
 */

import { isGa4Loaded, trackGaEvent } from './ga4';

export const MEDIA_PLAY_EVENT = 'gs:media-play';
export const MEDIA_DOWNLOAD_EVENT = 'gs:media-download';

export type MediaItemType = 'recording' | 'book';
export type MediaEventType = 'play' | 'download';

export interface MediaEventDetail {
  itemId: string;
  itemType: MediaItemType;
  lang?: string;
}

export interface MediaEventPayload extends MediaEventDetail {
  eventType: MediaEventType;
}

const SESSION_PLAYED_KEY = 'gs_media_played_session_v1';
const DOWNLOAD_DEBOUNCE_MS = 2000;

interface MediaAnalyticsWindow extends Window {
  __gsMediaListenersBound?: boolean;
}

const sessionPlayedIds = new Set<string>();
const recentDownloadTimestamps = new Map<string, number>();

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

function loadSessionPlayedIds(): void {
  if (!isBrowser()) return;
  try {
    const raw = window.sessionStorage.getItem(SESSION_PLAYED_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const entry of parsed) {
        if (typeof entry === 'string') {
          sessionPlayedIds.add(entry);
        }
      }
    }
  } catch {
    // Ignore sessionStorage errors
  }
}

function persistSessionPlayedIds(): void {
  if (!isBrowser()) return;
  try {
    window.sessionStorage.setItem(
      SESSION_PLAYED_KEY,
      JSON.stringify(Array.from(sessionPlayedIds))
    );
  } catch {
    // Ignore sessionStorage errors
  }
}

/**
 * Resolves the first-party `recordMediaEvent` endpoint URL from public env vars.
 * Returns `null` when unconfigured so static/local builds gracefully no-op.
 */
export function getMediaEventsEndpoint(): string | null {
  const env = import.meta.env as Record<string, string | undefined>;
  const explicitUrl = (env.PUBLIC_MEDIA_EVENTS_URL ?? '').trim();
  if (explicitUrl) {
    return explicitUrl;
  }

  const projectId = (env.PUBLIC_FIREBASE_PROJECT_ID ?? '').trim();
  if (!projectId) {
    return null;
  }

  if (env.PUBLIC_USE_EMULATORS === 'true') {
    return `http://127.0.0.1:5001/${encodeURIComponent(projectId)}/asia-south1/recordMediaEvent`;
  }

  return `https://asia-south1-${encodeURIComponent(projectId)}.cloudfunctions.net/recordMediaEvent`;
}

function sendMediaEvent(payload: MediaEventPayload): void {
  if (!isBrowser()) return;

  // Forward anonymous aggregate event to GA4 only if user consented and GA4 loaded
  if (isGa4Loaded()) {
    const gaParams: Record<string, string> = {
      item_id: payload.itemId,
      item_type: payload.itemType,
    };
    if (payload.lang) {
      gaParams.lang = payload.lang;
    }
    trackGaEvent(
      payload.eventType === 'play' ? 'media_play' : 'media_download',
      gaParams
    );
  }

  const endpoint = getMediaEventsEndpoint();
  if (!endpoint) return;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  const body = JSON.stringify(payload);

  // Use fetch with keepalive:true as primary so Content-Type: application/json
  // is parsed cleanly by Firebase Cloud Functions (req.body) even across page unloads.
  if (typeof fetch === 'function') {
    try {
      void fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body,
        keepalive: true,
        mode: 'cors',
      }).catch(() => {
        // Silently ignore network/offline errors; analytics must never disrupt playback
      });
      return;
    } catch {
      // Fall through to sendBeacon fallback
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(endpoint, blob);
    } catch {
      // Silently ignore beacon errors
    }
  }
}

function normalizeItemType(value: unknown): MediaItemType | null {
  if (value === 'recording' || value === 'book') {
    return value;
  }
  return null;
}

/**
 * Records a first-party media play event with per-session deduplication
 * (seeking, pausing, or resuming the same item does not double-count).
 */
export function trackMediaPlay(
  itemId: string,
  itemType: MediaItemType,
  lang?: string
): void {
  const cleanId = itemId.trim();
  if (!cleanId) return;

  if (sessionPlayedIds.size === 0) {
    loadSessionPlayedIds();
  }

  const dedupeKey = `${itemType}:${cleanId}`;
  if (sessionPlayedIds.has(dedupeKey)) {
    return;
  }

  sessionPlayedIds.add(dedupeKey);
  persistSessionPlayedIds();

  const payload: MediaEventPayload = {
    itemId: cleanId,
    itemType,
    eventType: 'play',
    ...(lang ? { lang } : {}),
  };
  sendMediaEvent(payload);
}

/**
 * Records a first-party media download event (with a brief double-click debounce).
 */
export function trackMediaDownload(
  itemId: string,
  itemType: MediaItemType,
  lang?: string
): void {
  const cleanId = itemId.trim();
  if (!cleanId) return;

  const key = `${itemType}:${cleanId}`;
  const now = Date.now();
  const last = recentDownloadTimestamps.get(key) ?? 0;
  if (now - last < DOWNLOAD_DEBOUNCE_MS) {
    return;
  }
  recentDownloadTimestamps.set(key, now);

  const payload: MediaEventPayload = {
    itemId: cleanId,
    itemType,
    eventType: 'download',
    ...(lang ? { lang } : {}),
  };
  sendMediaEvent(payload);
}

/**
 * Clears in-memory and sessionStorage play deduplication state (useful for tests).
 */
export function resetPlaySessionDedupe(): void {
  sessionPlayedIds.clear();
  recentDownloadTimestamps.clear();
  if (!isBrowser()) return;
  try {
    window.sessionStorage.removeItem(SESSION_PLAYED_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Idempotently wires global listeners for `gs:media-play` and `gs:media-download`
 * custom DOM events dispatched by the player and download buttons.
 */
export function initMediaEventListeners(): void {
  if (!isBrowser()) return;
  const win = window as MediaAnalyticsWindow;
  if (win.__gsMediaListenersBound) return;
  win.__gsMediaListenersBound = true;

  loadSessionPlayedIds();

  const handlePlayEvent = (event: Event) => {
    const detail = (event as CustomEvent<Partial<MediaEventDetail> | undefined>)
      .detail;
    if (!detail || typeof detail.itemId !== 'string') return;
    const itemType = normalizeItemType(detail.itemType) ?? 'recording';
    trackMediaPlay(detail.itemId, itemType, detail.lang);
  };

  const handleDownloadEvent = (event: Event) => {
    const detail = (event as CustomEvent<Partial<MediaEventDetail> | undefined>)
      .detail;
    if (!detail || typeof detail.itemId !== 'string') return;
    const itemType = normalizeItemType(detail.itemType) ?? 'book';
    trackMediaDownload(detail.itemId, itemType, detail.lang);
  };

  window.addEventListener(MEDIA_PLAY_EVENT, handlePlayEvent);
  window.addEventListener(MEDIA_DOWNLOAD_EVENT, handleDownloadEvent);
}
