/**
 * Gurmat Sidhant v2 — Analytics & Privacy Public Barrel
 */

export {
  CONSENT_CHANGE_EVENT,
  CONSENT_STORAGE_KEY,
  CONSENT_VERSION,
  getConsentRecord,
  getConsentState,
  getGa4MeasurementId,
  isGa4Configured,
  onConsentChange,
  setConsentState,
  shouldShowConsentBanner,
  type ConsentChangeDetail,
  type ConsentRecord,
  type ConsentState,
} from './consent';

export {
  initGa4,
  isGa4Loaded,
  trackGaEvent,
  trackPageView,
} from './ga4';

export {
  MEDIA_DOWNLOAD_EVENT,
  MEDIA_PLAY_EVENT,
  getMediaEventsEndpoint,
  initMediaEventListeners,
  resetPlaySessionDedupe,
  trackMediaDownload,
  trackMediaPlay,
  type MediaEventDetail,
  type MediaEventPayload,
  type MediaEventType,
  type MediaItemType,
} from './mediaEvents';

import { initGa4 } from './ga4';
import { initMediaEventListeners } from './mediaEvents';

/**
 * Convenience bootstrap that initializes Consent Mode v2 / GA4 and wires
 * first-party `gs:media-play` and `gs:media-download` listeners idempotently.
 */
export function initAnalytics(): void {
  initGa4();
  initMediaEventListeners();
}
