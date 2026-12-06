/**
 * Gurmat Sidhant v2 — Analytics Public Barrel
 */

export {
  getGa4MeasurementId,
  initGa4,
  isGa4Configured,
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
 * Convenience bootstrap that initializes GA4 (when `PUBLIC_GA4_MEASUREMENT_ID`
 * is set) and wires first-party `gs:media-play` and `gs:media-download`
 * listeners idempotently.
 */
export function initAnalytics(): void {
  initGa4();
  initMediaEventListeners();
}
