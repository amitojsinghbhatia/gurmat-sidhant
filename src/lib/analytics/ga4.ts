/**
 * Gurmat Sidhant v2 — Consent-Gated Google Analytics 4 (GA4)
 *
 * Privacy guarantees (India DPDP Act + GDPR):
 * - Initializes Google Consent Mode v2 with all storage signals set to "denied".
 * - NEVER injects `gtag.js` or sets analytics cookies until explicit user
 *   consent is "granted" AND `PUBLIC_GA4_MEASUREMENT_ID` is configured.
 * - Tracks Astro `<ClientRouter />` View Transition pageviews via an idempotent
 *   `astro:page-load` listener without double-counting.
 */

import {
  getConsentState,
  getGa4MeasurementId,
  isGa4Configured,
  onConsentChange,
  type ConsentState,
} from './consent';

type GtagCommand = 'js' | 'config' | 'event' | 'consent' | 'set';
type GtagFunction = (
  command: GtagCommand,
  targetOrAction: string | Date,
  params?: Record<string, unknown>
) => void;

interface Ga4Window extends Window {
  dataLayer?: unknown[];
  gtag?: GtagFunction;
  __gsGa4Initialized?: boolean;
  __gsGa4ScriptLoaded?: boolean;
  __gsGa4ConfiguredId?: string;
  __gsGa4LastPageKey?: string;
  __gsGa4LastPageAt?: number;
}

const GA4_SCRIPT_ATTR = 'data-gs-ga4-script';
const PAGEVIEW_DEDUPE_MS = 1000;

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

function ensureGtagStub(): GtagFunction | null {
  if (!isBrowser()) return null;
  const win = window as Ga4Window;
  if (!Array.isArray(win.dataLayer)) {
    win.dataLayer = [];
  }
  if (typeof win.gtag !== 'function') {
    // Use `arguments` push pattern required by gtag.js
    win.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      win.dataLayer?.push(arguments);
    };
  }
  return win.gtag;
}

function applyDefaultConsentDenied(): void {
  const gtag = ensureGtagStub();
  if (!gtag) return;
  gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500,
  });
}

function clearGaCookies(): void {
  if (!isBrowser()) return;
  try {
    const cookies = document.cookie ? document.cookie.split(';') : [];
    const hostParts = window.location.hostname.split('.');
    const domains: string[] = ['', window.location.hostname];
    if (hostParts.length >= 2) {
      domains.push(`.${hostParts.slice(-2).join('.')}`);
    }

    for (const raw of cookies) {
      const name = raw.split('=')[0]?.trim();
      if (!name || !name.startsWith('_ga')) continue;
      for (const domain of domains) {
        const domainAttr = domain ? `; domain=${domain}` : '';
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainAttr}; SameSite=Lax`;
      }
    }
  } catch {
    // Ignore cookie clearing errors
  }
}

function injectGtagScript(measurementId: string): boolean {
  if (!isBrowser() || !measurementId) return false;
  if (getConsentState() !== 'granted') return false;
  const win = window as Ga4Window;

  if (
    win.__gsGa4ScriptLoaded ||
    document.querySelector(`script[${GA4_SCRIPT_ATTR}="true"]`)
  ) {
    win.__gsGa4ScriptLoaded = true;
    return true;
  }

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  script.setAttribute(GA4_SCRIPT_ATTR, 'true');
  document.head.appendChild(script);
  win.__gsGa4ScriptLoaded = true;
  return true;
}

function activateGa4(measurementId: string): void {
  if (!isBrowser() || !measurementId) return;
  if (getConsentState() !== 'granted') return;

  const win = window as Ga4Window;
  const gtag = ensureGtagStub();
  if (!gtag) return;

  gtag('consent', 'update', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });

  injectGtagScript(measurementId);

  if (win.__gsGa4ConfiguredId !== measurementId) {
    gtag('js', new Date());
    gtag('config', measurementId, {
      send_page_view: false,
      anonymize_ip: true,
    });
    win.__gsGa4ConfiguredId = measurementId;
  }

  trackPageView();
}

function deactivateGa4(): void {
  if (!isBrowser()) return;
  const win = window as Ga4Window;
  if (typeof win.gtag === 'function') {
    win.gtag('consent', 'update', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
  }
  clearGaCookies();
}

function handleConsentUpdate(state: ConsentState): void {
  const measurementId = getGa4MeasurementId();
  if (state === 'granted' && measurementId) {
    activateGa4(measurementId);
  } else {
    deactivateGa4();
  }
}

/**
 * Returns true if `gtag.js` has been injected and consent is currently granted.
 */
export function isGa4Loaded(): boolean {
  if (!isBrowser()) return false;
  const win = window as Ga4Window;
  return (
    Boolean(win.__gsGa4ScriptLoaded) &&
    getConsentState() === 'granted' &&
    isGa4Configured()
  );
}

/**
 * Initializes Google Consent Mode v2 defaults (`denied`), wires consent change
 * handling, and attaches an idempotent `astro:page-load` listener for SPA/View
 * Transition pageview tracking.
 *
 * Strictly a no-op when `PUBLIC_GA4_MEASUREMENT_ID` is unset. Never loads any
 * third-party script or sets cookies until consent is explicitly `"granted"`.
 */
export function initGa4(): void {
  if (!isBrowser()) return;
  const measurementId = getGa4MeasurementId();
  if (!measurementId) return;

  const win = window as Ga4Window;

  if (!win.__gsGa4Initialized) {
    win.__gsGa4Initialized = true;

    // Always set Consent Mode v2 defaults to denied first (pure in-memory, no network/script)
    applyDefaultConsentDenied();

    // React to future consent banner / privacy settings changes
    onConsentChange((state) => {
      handleConsentUpdate(state);
    });

    // Track Astro <ClientRouter /> navigations cleanly without double-counting
    document.addEventListener('astro:page-load', () => {
      const id = getGa4MeasurementId();
      if (getConsentState() === 'granted' && id) {
        if (!win.__gsGa4ScriptLoaded) {
          activateGa4(id);
        } else {
          trackPageView();
        }
      }
    });
  }

  // Only load gtag.js if consent is already explicitly granted
  if (getConsentState() === 'granted') {
    activateGa4(measurementId);
  }
}

/**
 * Sends a GA4 `page_view` event if and only if consent is granted and GA4 is
 * configured. Deduplicates back-to-back calls for the same route within 1s.
 */
export function trackPageView(path?: string, title?: string): void {
  if (!isGa4Loaded()) return;
  const win = window as Ga4Window;
  const gtag = win.gtag;
  if (typeof gtag !== 'function') return;

  const pagePath =
    path ?? `${window.location.pathname}${window.location.search}`;
  const pageTitle = title ?? document.title;
  const now = Date.now();

  if (
    win.__gsGa4LastPageKey === pagePath &&
    typeof win.__gsGa4LastPageAt === 'number' &&
    now - win.__gsGa4LastPageAt < PAGEVIEW_DEDUPE_MS
  ) {
    return;
  }

  win.__gsGa4LastPageKey = pagePath;
  win.__gsGa4LastPageAt = now;

  gtag('event', 'page_view', {
    page_path: pagePath,
    page_title: pageTitle,
    page_location: window.location.href,
  });
}

/**
 * Sends a custom GA4 event. Strictly a no-op unless consent is granted and
 * `PUBLIC_GA4_MEASUREMENT_ID` is configured.
 */
export function trackGaEvent(
  name: string,
  params?: Record<string, string | number | boolean>
): void {
  if (!name || !isGa4Loaded()) return;
  const win = window as Ga4Window;
  if (typeof win.gtag !== 'function') return;

  if (!params) {
    win.gtag('event', name);
    return;
  }

  const sanitized: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (!key) continue;
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      sanitized[key] = value;
    }
  }

  win.gtag('event', name, sanitized);
}
