# Google Cloud Storage (GCS) Media Hosting (`us-west1`)

Gurmat Sidhant v2 starts with **Google Cloud Storage** in the US Always Free region **`us-west1`** (Oregon) for delivering kirtan audio (`.mp3`), book PDFs (`.pdf`), and author/cover images. Keeping all media behind `PUBLIC_MEDIA_BASE_URL` lets the site migrate to Cloudflare R2 or an India-region CDN later with a single environment variable change.

## Staging Bucket (`gurmat-sidhant-dev`)

| Setting | Value |
| :--- | :--- |
| **GCP Project** | `gurmat-sidhant-dev` (`472656725076`) |
| **Bucket** | `gs://gurmat-sidhant-dev-media` |
| **Public Base URL** | `https://storage.googleapis.com/gurmat-sidhant-dev-media` |
| **Region** | `us-west1` (GCS Always Free eligible: 5 GB Standard storage + 100 GB/mo North America egress) |
| **Storage Class** | `STANDARD` |
| **Access Control** | Uniform Bucket-Level Access (`allUsers` → `roles/storage.objectViewer`) |
| **Backup Protection** | Soft-delete enabled (`7d` retention) |
| **CORS Config** | [`infra/gcs-media-cors.json`](./gcs-media-cors.json) (`GET`, `HEAD`, `OPTIONS` + `Range` / `Content-Range` / `Accept-Ranges` for HTML5 audio seeking) |

### Provisioning Commands (Staging)

1. **Create the bucket** *(already provisioned on `gurmat-sidhant-dev`)*:
   ```bash
   gcloud storage buckets create gs://gurmat-sidhant-dev-media \
     --project=gurmat-sidhant-dev \
     --location=us-west1 \
     --default-storage-class=STANDARD \
     --uniform-bucket-level-access \
     --soft-delete-duration=7d
   ```

2. **Apply CORS & allow public read** *(run manually if not yet applied)*:
   ```bash
   gcloud storage buckets update gs://gurmat-sidhant-dev-media \
     --cors-file=infra/gcs-media-cors.json \
     --no-public-access-prevention

   gcloud storage buckets add-iam-policy-binding gs://gurmat-sidhant-dev-media \
     --member=allUsers \
     --role=roles/storage.objectViewer
   ```

3. **Verify public delivery & byte-range seeking:**
   ```bash
   # Replace <relative-audio-path> with an object synced from src/data/media-manifest.json
   curl -sI -H "Origin: https://gurmat-sidhant-dev.web.app" \
     "https://storage.googleapis.com/gurmat-sidhant-dev-media/<relative-audio-path>"
   ```
   Confirm:
   - `HTTP/2 200`
   - `accept-ranges: bytes`
   - `access-control-allow-origin: https://gurmat-sidhant-dev.web.app`
   - `cache-control: public, max-age=31536000, immutable`

## Production Template (`gurmat-sidhant` — Do Not Run Until Cutover)

When ready for production cutover, provision a dedicated bucket in `gurmat-sidhant`:

```bash
gcloud storage buckets create gs://gurmat-sidhant-media \
  --project=gurmat-sidhant \
  --location=us-west1 \
  --default-storage-class=STANDARD \
  --uniform-bucket-level-access \
  --soft-delete-duration=7d

gcloud storage buckets update gs://gurmat-sidhant-media \
  --cors-file=infra/gcs-media-cors.json \
  --no-public-access-prevention

gcloud storage buckets add-iam-policy-binding gs://gurmat-sidhant-media \
  --member=allUsers \
  --role=roles/storage.objectViewer
```

Then set `PUBLIC_MEDIA_BASE_URL=https://storage.googleapis.com/gurmat-sidhant-media` for production builds (or point to a custom media CDN / Cloudflare R2 domain later).

## CI / GitHub Actions Environment Variables

`.github/workflows/preview.yml` defaults `PUBLIC_MEDIA_BASE_URL` to `https://storage.googleapis.com/gurmat-sidhant-dev-media` for PR previews and `main` staging deploys. Optional Wave 2 public variables can be configured under **GitHub Repository Settings → Secrets and variables → Actions → Variables**:

- `STAGING_PUBLIC_MEDIA_BASE_URL` (defaults to `https://storage.googleapis.com/gurmat-sidhant-dev-media`)
- `STAGING_PUBLIC_FIREBASE_API_KEY`
- `STAGING_PUBLIC_FIREBASE_AUTH_DOMAIN` (defaults to `gurmat-sidhant-dev.firebaseapp.com`)
- `STAGING_PUBLIC_FIREBASE_PROJECT_ID` (defaults to `gurmat-sidhant-dev`)
- `STAGING_PUBLIC_GA4_MEASUREMENT_ID`
- `STAGING_PUBLIC_MEDIA_EVENTS_URL`
