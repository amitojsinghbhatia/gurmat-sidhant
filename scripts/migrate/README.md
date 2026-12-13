# Migration & Discovery Scripts (`scripts/migrate/`)

Read-only Python 3 scripts (standard library + AWS CLI only; zero third-party dependencies) for Phase 0 AWS discovery and v1 -> v2 catalog export.

## Safety & Guardrails
- **Strictly read-only:** Neither script performs any AWS write, S3 upload, DynamoDB mutation, or Route 53 change.
- **No secrets or PII:** Cognito queries extract aggregate counts only (never usernames or emails); 12-digit AWS account IDs are redacted automatically.

## Usage

### 1. Re-run Phase 0 AWS Discovery
Pass AWS resource identifiers via CLI flags or environment variables (`AWS_MEDIA_BUCKET`, `AWS_AMPLIFY_APP_ID`, `AWS_HOSTED_ZONE_ID`):
```bash
python3 scripts/migrate/discover_aws.py \
  --profile kirtan-readonly \
  --region ap-south-1 \
  --bucket <your-s3-media-bucket> \
  --amplify-app-id <your-amplify-app-id> \
  --hosted-zone-id <your-route53-zone-id>
```

### 2. Export Catalog JSON to `src/data/`
Live read from DynamoDB + S3 (pass `--table-suffix` / `--bucket` or set `AWS_DDB_TABLE_SUFFIX` / `AWS_MEDIA_BUCKET`):
```bash
python3 scripts/migrate/export_catalog.py \
  --profile kirtan-readonly \
  --region ap-south-1 \
  --table-suffix <your-ddb-table-suffix> \
  --bucket <your-s3-media-bucket> \
  --out-dir src/data
```

Offline export from pre-dumped AWS CLI JSON files:
```bash
python3 scripts/migrate/export_catalog.py \
  --from-dir /path/to/dumped-json \
  --table-suffix <your-ddb-table-suffix> \
  --bucket <your-s3-media-bucket> \
  --out-dir src/data
```

Outputs generated in `src/data/`:
- `authors.json` — Authors with relative `imagePath`
- `categories.json` — Kirtan categories ordered by `order`
- `recordings.json` — All 343 curated kirtan/lecture recordings across the 7 collections with relative `audioPath`, S3 byte size, duration, optional `youtubeId`, and `visibility: "public"` (28 orphaned `categoryId: null` DynamoDB rows — 22 duplicates + 6 superseded unsplit cassette masters — were audited and pruned to match v1 parity)
- `books.json` — All 9 downloadable PDF books with relative `pdfPath` and `coverImagePath`
- `chapters.json` — All 19 static web chapters (`intro` + `gdms/ch01`..`ch18`) with Punjabi/Hindi/English titles
- `legacy-redirects.json` — Complete v1 -> v2 URL mapping table for `/home`, `/kirtan`, `/books`, `/admin`

### 3. Sync Media from S3 (Read-Only) to GCS (`us-west1`)
Idempotently copies catalog-referenced objects from legacy AWS S3 (`--profile kirtan-readonly`) to GCS with `Content-Type` and `Cache-Control: public, max-age=31536000, immutable`, and writes `src/data/media-manifest.json`.

Starter subset (< 4.2 GiB, stays under 5 GB GCS Always Free limit):
```bash
python3 scripts/migrate/sync_media_to_gcs.py \
  --aws-bucket <your-s3-media-bucket> \
  --gcs-bucket gurmat-sidhant-dev-media \
  --mode starter
```

Full archive (~22.14 GiB):
```bash
python3 scripts/migrate/sync_media_to_gcs.py \
  --aws-bucket <your-s3-media-bucket> \
  --gcs-bucket <your-target-gcs-bucket> \
  --mode all
```
