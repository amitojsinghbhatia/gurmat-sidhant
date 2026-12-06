# Firebase App Check Preparation Guide (reCAPTCHA Enterprise)

Firebase App Check protects **Cloud Firestore**, **Cloud Storage**, and **Cloud Functions** from abuse, automated scraping, and unauthorized quota exhaustion by verifying that incoming requests originate from the authentic Gurmat Sidhant web app.

> **Important:** App Check is a defense-in-depth layer. It complements — and **never replaces** — Firebase Auth and strict Firestore/Storage Security Rules.

## Scope & Environments

| Environment | Firebase Project | Allowed Web Domains |
| :--- | :--- | :--- |
| **Staging** | `gurmat-sidhant-dev` | `gurmat-sidhant-dev.web.app`, `gurmat-sidhant-dev.firebaseapp.com`, `beta.gurmatsidhant.com`, `localhost` |
| **Production** | `gurmat-sidhant` | `gurmatsidhant.com`, `www.gurmatsidhant.com`, `gurmat-sidhant.web.app` |

Roll out and verify completely on **`gurmat-sidhant-dev`** before touching `gurmat-sidhant`.

## Step 1: Enable reCAPTCHA Enterprise & Create a Site Key

1. Enable the reCAPTCHA Enterprise API on `gurmat-sidhant-dev`:
   ```bash
   gcloud services enable recaptchaenterprise.googleapis.com --project=gurmat-sidhant-dev
   ```
2. In **Google Cloud Console → Security → reCAPTCHA Enterprise**, create a new **Score-based (invisible)** web key:
   - **Platform type:** Website
   - **Domain list (staging):**
     - `gurmat-sidhant-dev.web.app`
     - `gurmat-sidhant-dev.firebaseapp.com`
     - `beta.gurmatsidhant.com`
     - `localhost`
   - Copy the generated **Site Key** (public key — safe to pass via Vite/Astro `PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` env var; never commit secret API keys).

## Step 2: Register the Web App in Firebase App Check

1. Open **Firebase Console → `gurmat-sidhant-dev` → Build → App Check → Apps**.
2. Select the Gurmat Sidhant web app → click **Register** → choose **reCAPTCHA Enterprise**.
3. Paste the **Site Key** from Step 1 and set the token TTL (default `1 hour` is recommended).

## Step 3: Client-Side Initialization (When Auth/Firestore SDK Is Wired)

Initialize App Check immediately after `initializeApp(firebaseConfig)` and **before** any Firestore, Storage, or Functions calls:

```ts
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';

const app = initializeApp(firebaseConfig);

// Local development / Playwright CI debug token support (never enable in prod)
if (import.meta.env.DEV && import.meta.env.PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN) {
  (self as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN =
    import.meta.env.PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN;
}

const siteKey = import.meta.env.PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY;
if (siteKey) {
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey),
    isTokenAutoRefreshEnabled: true,
  });
}
```

### Local Development & CI Debug Tokens

- In **Firebase Console → App Check → Apps → (overflow menu) → Manage debug tokens**, generate a staging-only debug token.
- Store it locally in `.env.local` (gitignored) or as a GitHub Actions secret for staging E2E runs (`PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN`).
- **Never** commit debug tokens to the repository.

## Step 4: Service Enforcement Rollout (Monitor First, Then Enforce)

Always run in **Monitor** mode for 24–72 hours before enabling **Enforce**, and confirm verified request share is near 100% in **Firebase Console → App Check → Metrics**.

### 1. Cloud Firestore
- **Console path:** Firebase Console → App Check → APIs → **Cloud Firestore**
- Start in **Unenforced (Metrics only)** → verify client requests show as **Verified** → click **Enforce**.

### 2. Cloud Storage for Firebase
- **Console path:** Firebase Console → App Check → APIs → **Cloud Storage**
- Note: Publicly cached audio/media served via CDN or signed URLs should be tested carefully before enforcing Storage App Check so unauthenticated listeners are not blocked if Storage serves public audio.
- Start in **Unenforced** → verify metrics → click **Enforce** once all client SDK reads send App Check tokens.

### 3. Cloud Functions (Gen 2)
- Enforce per callable function in code:
  ```js
  import { onCall } from 'firebase-functions/v2/https';

  export const exampleCallable = onCall(
    { enforceAppCheck: true, consumeAppCheckToken: false },
    async (request) => {
      // request.app is guaranteed verified here
    }
  );
  ```
- For HTTP functions (`onRequest`), manually verify the `X-Firebase-AppCheck` header using `getAppCheck().verifyToken(token)` from `firebase-admin/app-check`.

## Checklist Before Enforcing on Production

- [ ] `gurmat-sidhant-dev` shows >99% verified requests across Firestore, Storage, and Functions.
- [ ] Playwright E2E suite passes against `gurmat-sidhant-dev.web.app` with App Check enforced.
- [ ] Separate reCAPTCHA Enterprise site key created for `gurmat-sidhant` prod domains only (without `localhost`).
- [ ] Debug tokens are **not** registered on `gurmat-sidhant` production.
