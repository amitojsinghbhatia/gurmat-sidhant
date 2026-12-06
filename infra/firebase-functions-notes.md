# Firebase Functions SDK Upgrade Note

During `firebase deploy --only functions`, `firebase-tools` (v15+) may emit a non-blocking notice recommending an upgrade of `firebase-functions` (currently pinned at `^6.3.2` in `functions/package.json` for Node 22 Gen 2 functions).

## Why It's Safe to Ignore for Now

- All functions in `functions/src/` already use **Cloud Functions Gen 2 (`firebase-functions/v2/https`)** on **Node.js 22** in `asia-south1`.
- Upgrading across major versions of `firebase-functions` (e.g., `6.x` → `7.x`) can introduce TypeScript signature or `firebase-admin` peer-dependency changes, so we keep `^6.3.2` pinned until tested intentionally.

## How to Upgrade Safely Later

1. Check the latest version and release notes:
   ```bash
   npm --prefix functions outdated firebase-functions firebase-admin
   ```
2. Update in `functions/` and verify the full TypeScript build + unit/emulator test suite:
   ```bash
   npm --prefix functions install firebase-functions@latest
   npm --prefix functions run lint
   npm --prefix functions run build
   firebase emulators:exec --only firestore --project demo-gurmat-sidhant "npm --prefix functions test"
   ```
3. Deploy to **`gurmat-sidhant-dev`** first (`firebase deploy --only functions --project gurmat-sidhant-dev`) and verify `requestSignInLink`, `recordMediaEvent`, and `getAdminDashboardStats` before touching production.
