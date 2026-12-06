/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_NOINDEX?: string;
  readonly PUBLIC_MEDIA_BASE_URL?: string;
  readonly PUBLIC_USE_SAMPLE_AUDIO?: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_FIREBASE_API_KEY?: string;
  readonly PUBLIC_FIREBASE_AUTH_DOMAIN?: string;
  readonly PUBLIC_FIREBASE_PROJECT_ID?: string;
  readonly PUBLIC_GA4_MEASUREMENT_ID?: string;
  readonly PUBLIC_MEDIA_EVENTS_URL?: string;
  readonly PUBLIC_USE_EMULATORS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
