/**
 * Gurmat Sidhant v2 — Privacy-First Analytics Consent Management
 *
 * Compliant with India DPDP Act & GDPR:
 * - Default state is "unset" (treated as denied — no GA4 script or cookies load).
 * - Explicit user choice is persisted in localStorage under `gs_analytics_consent_v1`
 *   with an ISO timestamp and schema version.
 * - Dispatches `gs:consent-change` on `window` so banners, settings, and GA4
 *   stay synchronized across Astro `<ClientRouter />` View Transitions.
 */

export const CONSENT_STORAGE_KEY = 'gs_analytics_consent_v1';
export const CONSENT_VERSION = 1;
export const CONSENT_CHANGE_EVENT = 'gs:consent-change';

export type ConsentState = 'unset' | 'granted' | 'denied';

export interface ConsentRecord {
  state: Exclude<ConsentState, 'unset'>;
  updatedAt: string;
  version: number;
}

export interface ConsentChangeDetail {
  state: ConsentState;
  updatedAt: string | null;
  version: number;
}

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

/**
 * Returns the configured GA4 Measurement ID from `PUBLIC_GA4_MEASUREMENT_ID`,
 * or an empty string when GA4 is not configured.
 */
export function getGa4MeasurementId(): string {
  const env = import.meta.env as Record<string, string | undefined>;
  return (env.PUBLIC_GA4_MEASUREMENT_ID ?? '').trim();
}

/**
 * Returns true only when `PUBLIC_GA4_MEASUREMENT_ID` is configured.
 * When false, no third-party analytics can load and no consent banner is needed.
 */
export function isGa4Configured(): boolean {
  return getGa4MeasurementId().length > 0;
}

function parseStoredConsent(raw: string | null): ConsentRecord | null {
  if (!raw) return null;

  // Handle legacy/plain string values gracefully if set externally
  if (raw === 'granted' || raw === 'denied') {
    return {
      state: raw,
      updatedAt: new Date(0).toISOString(),
      version: CONSENT_VERSION,
    };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<ConsentRecord> | null;
    if (
      parsed &&
      (parsed.state === 'granted' || parsed.state === 'denied')
    ) {
      return {
        state: parsed.state,
        updatedAt:
          typeof parsed.updatedAt === 'string' && parsed.updatedAt.length > 0
            ? parsed.updatedAt
            : new Date(0).toISOString(),
        version:
          typeof parsed.version === 'number' ? parsed.version : CONSENT_VERSION,
      };
    }
  } catch {
    // Ignore malformed JSON in localStorage and treat as unset
  }

  return null;
}

/**
 * Returns the stored consent record, or `null` when unset or unavailable.
 */
export function getConsentRecord(): ConsentRecord | null {
  if (!isBrowser()) return null;
  try {
    return parseStoredConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY));
  } catch {
    return null;
  }
}

/**
 * Returns the current analytics consent state: "unset" | "granted" | "denied".
 */
export function getConsentState(): ConsentState {
  return getConsentRecord()?.state ?? 'unset';
}

/**
 * Persists the user's analytics consent choice and notifies listeners via
 * the `gs:consent-change` CustomEvent.
 */
export function setConsentState(state: ConsentState): void {
  if (!isBrowser()) return;

  let detail: ConsentChangeDetail;

  if (state === 'unset') {
    try {
      window.localStorage.removeItem(CONSENT_STORAGE_KEY);
    } catch {
      // Ignore storage errors (e.g., restricted private mode)
    }
    detail = {
      state: 'unset',
      updatedAt: null,
      version: CONSENT_VERSION,
    };
  } else {
    const record: ConsentRecord = {
      state,
      updatedAt: new Date().toISOString(),
      version: CONSENT_VERSION,
    };
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage errors; still emit event for the active session
    }
    detail = {
      state: record.state,
      updatedAt: record.updatedAt,
      version: record.version,
    };
  }

  window.dispatchEvent(
    new CustomEvent<ConsentChangeDetail>(CONSENT_CHANGE_EVENT, { detail })
  );
}

/**
 * Subscribes to consent state changes (both same-tab custom events and
 * cross-tab `storage` events). Returns an unsubscribe callback.
 */
export function onConsentChange(
  cb: (state: ConsentState, record: ConsentRecord | null) => void
): () => void {
  if (!isBrowser()) {
    return () => {};
  }

  const handleCustomEvent = (event: Event) => {
    const customEvent = event as CustomEvent<ConsentChangeDetail | undefined>;
    const detail = customEvent.detail;
    if (
      detail &&
      (detail.state === 'granted' ||
        detail.state === 'denied' ||
        detail.state === 'unset')
    ) {
      const record: ConsentRecord | null =
        detail.state === 'unset'
          ? null
          : {
              state: detail.state,
              updatedAt: detail.updatedAt ?? new Date().toISOString(),
              version: detail.version ?? CONSENT_VERSION,
            };
      cb(detail.state, record);
      return;
    }

    const record = getConsentRecord();
    cb(record?.state ?? 'unset', record);
  };

  const handleStorageEvent = (event: StorageEvent) => {
    if (event.key !== CONSENT_STORAGE_KEY && event.key !== null) return;
    const record = parseStoredConsent(event.newValue);
    cb(record?.state ?? 'unset', record);
  };

  window.addEventListener(CONSENT_CHANGE_EVENT, handleCustomEvent);
  window.addEventListener('storage', handleStorageEvent);

  return () => {
    window.removeEventListener(CONSENT_CHANGE_EVENT, handleCustomEvent);
    window.removeEventListener('storage', handleStorageEvent);
  };
}

/**
 * Returns true only when GA4 is configured (`PUBLIC_GA4_MEASUREMENT_ID` set)
 * AND the visitor has not yet made an analytics consent decision.
 * Returns `false` when there is no third-party analytics to consent to.
 */
export function shouldShowConsentBanner(): boolean {
  if (!isGa4Configured()) return false;
  return getConsentState() === 'unset';
}
