/**
 * Gurmat Sidhant v2 — Google Analytics 4 (GA4)
 *
 * - Automatically loads `gtag.js` whenever `PUBLIC_GA4_MEASUREMENT_ID` is configured.
 * - Cleanly no-ops when `PUBLIC_GA4_MEASUREMENT_ID` is unset.
 * - Tracks Astro `<ClientRouter />` View Transition pageviews via an idempotent
 *   `astro:page-load` listener without double-counting.
 */

type GtagCommand = 'js' | 'config' | 'event' | 'set';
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

/**
 * Returns the configured GA4 Measurement ID from `PUBLIC_GA4_MEASUREMENT_ID`,
 * or an empty string when GA4 is not configured.
 */
export function getGa4MeasurementId(): string {
  const env = import.meta.env as Record<string, string | undefined>;
  return (env.PUBLIC_GA4_MEASUREMENT_ID ?? '').trim();
}

/**
 * Returns true when `PUBLIC_GA4_MEASUREMENT_ID` is configured.
 */
export function isGa4Configured(): boolean {
  return getGa4MeasurementId().length > 0;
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

function injectGtagScript(measurementId: string): boolean {
  if (!isBrowser() || !measurementId) return false;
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

function configureGa4(measurementId: string): void {
  if (!isBrowser() || !measurementId) return;
  const win = window as Ga4Window;
  const gtag = ensureGtagStub();
  if (!gtag) return;

  injectGtagScript(measurementId);

  if (win.__gsGa4ConfiguredId !== measurementId) {
    gtag('js', new Date());
    gtag('config', measurementId, {
      send_page_view: false,
    });
    win.__gsGa4ConfiguredId = measurementId;
  }
}

/**
 * Returns true if `gtag.js` has been injected and `PUBLIC_GA4_MEASUREMENT_ID` is set.
 */
export function isGa4Loaded(): boolean {
  if (!isBrowser()) return false;
  const win = window as Ga4Window;
  return Boolean(win.__gsGa4ScriptLoaded) && isGa4Configured();
}

/**
 * Loads `gtag.js` automatically whenever `PUBLIC_GA4_MEASUREMENT_ID` is configured
 * and attaches an idempotent `astro:page-load` listener for Astro View Transition
 * pageview tracking without double-counting.
 */
export function initGa4(): void {
  if (!isBrowser()) return;
  const measurementId = getGa4MeasurementId();
  if (!measurementId) return;

  const win = window as Ga4Window;

  configureGa4(measurementId);

  if (!win.__gsGa4Initialized) {
    win.__gsGa4Initialized = true;

    // Track Astro <ClientRouter /> navigations cleanly without double-counting
    document.addEventListener('astro:page-load', () => {
      const id = getGa4MeasurementId();
      if (!id) return;
      if (!win.__gsGa4ScriptLoaded) {
        configureGa4(id);
      }
      trackPageView();
    });
  }

  trackPageView();
}

/**
 * Sends a GA4 `page_view` event when GA4 is configured and loaded.
 * Deduplicates back-to-back calls for the same route within 1s.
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
 * Sends a custom GA4 event when GA4 is configured and loaded.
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
