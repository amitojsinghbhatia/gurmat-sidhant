# Phase 0: AWS Discovery & Media Migration Assessment

> **Redaction & Read-Only Notice:** All data in this report was gathered via strictly read-only AWS CLI queries (`--profile kirtan-readonly`). AWS account IDs, ARNs containing account IDs, Cognito user emails/usernames/PII, and secrets have been omitted or redacted.

## Executive Summary

| Area | Current State (Legacy AWS v1) | Migration Implication |
|---|---|---|
| **Media Storage (S3)** | `gurmatsidhantbucket33441-prod` (`ap-south-1`): **420 objects**, **22.14 GiB** (23.77 GB), 99.94% `.mp3` audio | Compact archive; 371/371 active recordings, 9/9 PDFs, and 2/2 author images verified in S3 (after 2 key cleanups) |
| **Monthly Egress** | **32.4 – 47.8 GB/month** S3 egress (6-mo avg **38.9 GB/mo**, +47% trend Jun–Nov 2026) | Currently $0 under AWS 100 GB free tier, but growing steadily; **Cloudflare R2** (~$0.21/mo, $0 egress) strongly outperforms GCS + CDN |
| **Database (DynamoDB)** | 4 active prod tables: **2 Authors**, **8 Categories**, **9 Books**, **371 Kirtan recordings** | Fully exported to static JSON in `src/data/`; zero runtime database needed for public read-only site |
| **Auth (Cognito)** | Prod pool: **2 users** (2 `admin`, **0 `general`**) | **100% admin-only** — zero end-user accounts to migrate |
| **DNS & Registrar** | `gurmatsidhant.com` registered in **Route 53 Registrar** (auto-renew enabled, expires 2027-11-30) | **No CAA record** present -> Google Trust Services & Let's Encrypt (Firebase Hosting / Cloudflare) are permitted without CAA edits |
| **Hosting (Amplify)** | App `<redacted-amplify-app-id>` (`ap-south-1`), `AMPLIFY_MANAGED` ACM cert, apex + `www` -> `prod`, `dev` -> `dev` | Clean cutover path via staging `beta.gurmatsidhant.com` -> production apex + `www` |

---

## 1. S3 Media Inventory

Amplify provisioned environment-suffixed buckets rather than a bare `gurmatsidhantbucket` name.

### Buckets Observed
- **`gurmatsidhantbucket33441-prod`** (`ap-south-1`) — **Production media bucket** (420 objects, **22.136 GiB** / 23.768 GB)
- **`gurmatsidhantbucket20759-dev`** (`ap-south-1`) — Dev/staging media subset (162 objects, **6.903 GiB** / 7.412 GB)
- **`amplify-kirtanapp-prod-33441-deployment`** / **`amplify-kirtanapp-dev-20759-deployment`** — Amplify internal deployment artifacts
- **`gurmatsidhant`** — Separate bucket (not readable by `kirtan-readonly`, `AccessDenied` on `s3:ListBucket`)

### Production Bucket Breakdown (`gurmatsidhantbucket33441-prod`)

**By Prefix:**

| Prefix | Objects | Size (MiB) | Size (GiB) | Share |
|---|---:|---:|---:|---:|
| `public/audio/` | 395 | 22,653.65 | 22.123 | 99.94% |
| `public/books/` | 10 | 12.34 | 0.012 | 0.05% |
| `public/images/` | 12 | 1.24 | 0.001 | 0.01% |
| `private/`, `protected/`, `public/` (placeholders) | 3 | 0.00 | 0.000 | 0.00% |
| **Total** | **420** | **22,667.23** | **22.136** | **100.00%** |

**By File Extension:**

| Extension | Objects | Size (MiB) |
|---|---:|---:|
| `.mp3` | 394 | 22,653.65 |
| `.pdf` | 9 | 12.34 |
| `.png` | 10 | 1.19 |
| `.jpg` | 1 | 0.05 |
| `(folder placeholders)` | 6 | 0.00 |

**Top 15 Largest Objects:**

| Size (MiB) | Key |
|---:|---|
| 113.55 | `public/audio/BSSA6-0102-BSSA6-0102-Lal-Gopal-Dayal-Rangeele.mp3` |
| 111.78 | `public/audio/SA09-0102-SA09-0102-Wah-Mere-Sahiba-Wah.mp3` |
| 109.86 | `public/audio/SA04-0304-SA04-0304-Sun-Vada-Aakhai-Sabh-Koi.mp3` |
| 109.20 | `public/audio/SA03-0304-SA03-0304-Satgur-Paas-Benantiya.mp3` |
| 108.52 | `public/audio/SA02-0102-SA02-0102-Nanak-Deeje-Naam-Daan.mp3` |
| 108.28 | `public/audio/SA11-0102-SA11-0102-Tu-Sultan-Kaha-Hau-Mian.mp3` |
| 108.19 | `public/audio/SA10-0102-SA10-0102-Tu-Samrath-Saran-Ko-Daata.mp3` |
| 106.10 | `public/audio/SA05-0102-SA05-0102-Ik-Nanak-Ki-Ardaas.mp3` |
| 105.96 | `public/audio/BSSA5-0102-BS-SA5-0102-Mool-Mantar---II.mp3` |
| 105.46 | `public/audio/SA04-0102m-SA04-0102-Kirpa-Nidh-Basaho-RIdai-Har-Neet.mp3` |
| 105.22 | `public/audio/SA06-0102-SA06-0102-Bhi-Teri-Kimat-Na-Pave.mp3` |
| 104.92 | `public/audio/SA03-0102-SA03-0102-Nanak-Tumri-Saran-Purakh-Bhagwan.mp3` |
| 104.52 | `public/audio/SA07-0102-SA07-0102-Hum-Apradhi.mp3` |
| 99.38 | `public/audio/BSSA2-1A1B-BSSA2-01AB-Sabh-Gobind-Hai-Sabh-Gobind-Hai.mp3` |
| 98.88 | `public/audio/Gur-Nanak-Ja-Ko-Bhaya-Dayala-KA06.mp3` |

### Data Quality Cross-Check (DynamoDB vs S3)
- **Kirtan Audio:** 369/371 matched `public/audio/{audio_key}` verbatim. Two legacy DynamoDB anomalies were identified and normalized in `scripts/migrate/export_catalog.py`:
  1. Trailing tab character (`\t`) on `Mere-Lal-Jiyo-Tera-Ant-Na-Jana-SA19.mp3\t` -> verified object exists as `public/audio/Mere-Lal-Jiyo-Tera-Ant-Na-Jana-SA19.mp3`.
  2. Typo `AHIB-MERA-MEHARBAAN-KA08.mp3` -> verified object exists as `public/audio/SAHIB-MERA-MEHARBAAN-KA08.mp3`.
  - Result: **371/371 (100%)** active recordings verified against S3.
- **Unreferenced MP3s:** 394 `.mp3` objects exist in S3 vs 371 DynamoDB records (**23 unreferenced/orphaned MP3s**). Recommend syncing only catalog-referenced objects (or archiving orphans separately) during Phase 1 media copy.
- **Books & Authors:** **9/9** books have both `public/books/{key}.pdf` and `public/images/{key}.png`; **2/2** authors have verified portrait images in `public/images/`.

---

## 2. 6-Month Egress, Usage & Cost Metrics

Data retrieved from AWS Cost Explorer (`us-east-1`, Jun 2026 – Nov 2026 full months; Dec 2026 partial 1–6 Dec).

### Monthly Egress & Request Volume

| Month | S3 Egress (`APS3-DataTransfer-Out-Bytes`) | Amplify Egress (`APS3-DataTransferOut`) | S3 GET Requests (`Tier2`) | S3 Storage (`GB-Month`) | Route 53 DNS Queries |
|---|---:|---:|---:|---:|---:|
| 2026-06 | 32.72 GB | 0.55 GB | 4,148 | 29.56 | 15,751 |
| 2026-07 | 32.42 GB | 1.09 GB | 4,816 | 29.56 | 19,955 |
| 2026-08 | 35.91 GB | 1.63 GB | 4,436 | 29.56 | 21,614 |
| 2026-09 | 37.68 GB | 0.54 GB | 4,842 | 29.56 | 23,214 |
| 2026-10 | 46.78 GB | 0.76 GB | 5,279 | 29.56 | 23,233 |
| 2026-11 | 47.78 GB | 0.65 GB | 6,163 | 29.56 | 24,371 |
| **6-Mo Avg** | **38.88 GB/mo** | **0.87 GB/mo** | **4,947/mo** | **29.56** | **21,356/mo** |
| 2026-12 (MTD 6d) | 6.92 GB | 0.05 GB | 889 | 4.77 | 5,226 |

> **Trend:** S3 audio egress grew **+46%** over the 6-month window (32.7 GB -> 47.8 GB/month). S3 egress currently bills `$0.00` only because it falls within AWS's 100 GB/month internet egress free tier.

### Monthly AWS Cost Breakdown (USD)

| Month | S3 | Route 53 | Amplify | AppSync | DynamoDB | Other (EC2 / Registrar) | Total |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2026-06 | $0.74 | $0.51 | $0.08 | $0.003 | $0.002 | $1.98 | $3.32 |
| 2026-07 | $0.74 | $0.51 | $0.16 | $0.003 | $0.002 | $1.98 | $3.40 |
| 2026-08 | $0.74 | $0.51 | $0.25 | $0.003 | $0.002 | $1.98 | $3.48 |
| 2026-09 | $0.74 | $0.51 | $0.08 | $0.003 | $0.003 | $1.98 | $3.32 |
| 2026-10 | $0.74 | $0.51 | $0.12 | $0.003 | $0.002 | $17.98* | $19.35 |
| 2026-11 | $0.74 | $0.51 | $0.10 | $0.003 | $0.002 | $1.98 | $3.34 |

*\*Includes `$16.00` annual Route 53 domain renewal (`Amazon Registrar`) in Oct 2026 plus `$1.98/mo` `EC2 - Other` (unrelated to Amplify/kirtan app).*

---

## 3. DynamoDB Tables & Schema Summary

All tables are in `ap-south-1` (Amplify GraphQL / DataStore schema, both `prod` and `dev` environments).

| Table (`prod` / `dev`) | Prod Items | Prod Size | Dev Items | GSIs | Key Fields |
|---|---:|---:|---:|---|---|
| `Author` | 2 | 527 B | 2 | — | `id`, `name`, `brief`, `about`, `img_key`, `order` |
| `KirtanCategory` | 8 | 2,295 B | 6 | `byAuthor` | `id`, `name`, `authorID`, `order` |
| `Book` | 9 | 2,381 B | 4 | `idxBookByAuthor` | `id`, `title`, `key`, `language`, `authorID`, `order` |
| `Kirtan` | 371 | 158,516 B | 116 | `byCategory` | `id`, `code`, `title`, `gurmukhi_title`, `description`, `audio_key`, `seconds`, `youtube_link`, `kirtanKirtanCategoryId`, `kirtanAuthorId` |
| `AmplifyDataStore` | 0 | 0 B | 0 | — | Unused DataStore sync table |

**Notable Finding:**
- **0 soft-deleted records** (`_deleted: true`) in prod tables.
- **28 uncategorized Kirtan rows** (`kirtanKirtanCategoryId = null` in DynamoDB): audited and confirmed to consist of **22 exact duplicates** of categorized tracks plus **6 superseded unsplit cassette masters**. These 28 orphaned rows were pruned from `src/data/recordings.json`, leaving **343 curated recordings** across the 7 collections (matching v1 parity; `src/data/media-manifest.json` retains all 391 S3 asset paths).
- **172/371** legacy DynamoDB recordings also include a `youtube_link` video ID (`youtubeId` in v2 JSON).

---

## 4. Cognito User Pools (Counts Only — No PII)

| User Pool Name | Environment | Total Users | Groups & Member Counts | Assessment |
|---|---|---:|---|---|
| `kirtanapp64d253ff_userpool_64d253ff-prod` | Production | **2** | `admin`: 2, `general`: 0 | **Admin-only** (no end-user accounts) |
| `kirtanapp64d253ff_userpool_64d253ff-dev` | Dev | **2** | `admin`: 2, `general`: 1 | Dev/test only |
| `amplify_backend_manager_<redacted-amplify-app-id>` | Amplify Studio | **4** | — | AWS Amplify Studio backend manager |

**Conclusion:** No public user accounts exist in production. v2 does not require any Cognito user migration.

---

## 5. Route 53 DNS, CAA Check & Registrar

- **Domain Registrar:** AWS Route 53 Registrar (`gurmatsidhant.com`)
  - `AutoRenew`: `true`
  - `TransferLock`: `false`
  - `Expiry`: `2027-11-30`
- **Hosted Zone Records (6 total):**
  - `gurmatsidhant.com.` — `A` (Alias -> Amplify CloudFront distribution)
  - `gurmatsidhant.com.` — `NS` (4 Route 53 authoritative nameservers)
  - `gurmatsidhant.com.` — `SOA`
  - `www.gurmatsidhant.com.` — `CNAME` (TTL 500 -> Amplify CloudFront)
  - `dev.gurmatsidhant.com.` — `CNAME` (TTL 500 -> Amplify CloudFront)
  - `_<acm-token>.gurmatsidhant.com.` — `CNAME` (TTL 500 -> `acm-validations.aws.`)
- **Record Types Present:** `A`, `NS`, `SOA`, `CNAME`
- **Record Types Absent:** `AAAA`, `MX`, `TXT`, **`CAA`**
- **CAA Check:** **PASS.** Because no `CAA` record exists on `gurmatsidhant.com`, **Google Trust Services (`pki.goog`)** and **Let's Encrypt (`letsencrypt.org`)** — used by Firebase Hosting and Cloudflare — are both permitted to issue SSL/TLS certificates for `beta.gurmatsidhant.com`, `media.gurmatsidhant.com`, `gurmatsidhant.com`, and `www.gurmatsidhant.com` without any CAA changes.

---

## 6. Amplify Custom Domain & SSL Setup (`<redacted-amplify-app-id>`)

- **App:** `kirtanapp` (`<redacted-amplify-app-id>`, region `ap-south-1`, default domain `<redacted-amplify-app-id>.amplifyapp.com`, platform `WEB`)
- **Domain Association:** `gurmatsidhant.com` (`domainStatus: AVAILABLE`)
- **Certificate:** `AMPLIFY_MANAGED` (ACM DNS-validated via `_<token>.gurmatsidhant.com` CNAME)
- **Subdomain Routing:**
  - Apex (`*`) -> `prod` branch
  - `www` -> `prod` branch
  - `dev` -> `dev` branch
- **Custom Rewrite/Redirect Rules:**
  - `302`: `https://gurmatsidhant.com` -> `https://www.gurmatsidhant.com`
  - `200` SPA fallback: non-asset routes -> `/`

---

## 7. Media Hosting Cost Estimate & Recommendation: GCS + CDN vs Cloudflare R2

All catalog JSON files store relative paths (`audio/...`, `books/...`, `images/...`) resolved at runtime against `PUBLIC_MEDIA_BASE_URL`, keeping media storage provider-agnostic.

### Cost Comparison (Based on Observed 23.8 GB Media Archive & Growth Trajectory)

| Scenario | Cloudflare R2 (Custom Domain + Free CDN) | Firebase Storage / GCS Direct (No LB) | GCS + Cloud CDN (External HTTP/S LB) |
|---|---:|---:|---:|
| **Current (~50 GB/mo egress, 6k GETs)** | **$0.21 / mo** | ~$2.89 / mo *(Firebase Blaze)* / ~$6.48 / mo *(raw GCS)* | ~$22.50 / mo *(~$18 LB base + $4 egress + $0.48 storage)* |
| **3x Growth (150 GB/mo egress, 20k GETs)** | **$0.21 / mo** | ~$14.89 / mo *(Firebase)* / ~$18.48 / mo *(GCS)* | ~$30.50 / mo |
| **10x Growth (500 GB/mo egress, 60k GETs)** | **$0.21 / mo** | ~$56.89 / mo *(Firebase)* / ~$60.48 / mo *(GCS)* | ~$58.50 / mo |

*Pricing basis:*
- **Cloudflare R2:** 10 GB free storage + $0.015/GB-month (`13.8 GB × $0.015 = $0.21/mo`), 10M free Class B (GET) ops/month, **$0.00 egress fees** globally.
- **Firebase Storage (Blaze):** 5 GB free storage + $0.026/GB-month (`~$0.49/mo`), 1 GB/day (~30 GB/mo) free download + $0.12/GB egress beyond free tier.
- **GCS Standard + Cloud CDN:** $0.020/GB-month storage (`$0.48/mo`) + ~$18/month minimum External Application Load Balancer forwarding rule + ~$0.08/GB Cloud CDN cache egress.

### Recommendation: **Cloudflare R2** behind `PUBLIC_MEDIA_BASE_URL`
1. **Zero egress bill-shock:** Audio files are 50–113 MiB each; a single viral share or podcast/bot crawl on GCS/Firebase Storage could easily breach the $50/month budget kill-switch, whereas R2 stays at **~$0.21/month** regardless of egress volume.
2. **Native HTTP Range support:** Cloudflare R2 + custom domain (`https://media.gurmatsidhant.com`) supports `Accept-Ranges: bytes` out of the box for instant audio seeking in the persistent mini-player.
3. **Zero lock-in:** Because `src/data/*.json` stores relative paths (`audio/...`, `books/...`, `images/...`), switching `PUBLIC_MEDIA_BASE_URL` between R2, GCS, or a local dev server requires only an environment variable change.

### Wave 2 Decision Addendum — Keeping Media on AWS S3 (`ap-south-1`) + CloudFront (OAC)
- **Final Decision (2026-12):** After evaluating GCS (`us-west1`), Cloudflare R2, and AWS CloudFront, the team chose to **keep all media in the existing private AWS S3 bucket (`ap-south-1`) behind Amazon CloudFront with Origin Access Control (OAC)**:
  - **Origin Path:** `/public` (maps S3 `public/audio/...`, `public/books/...`, `public/images/...` directly to relative catalog paths `audio/...`, `books/...`, `images/...`).
  - **Cost:** CloudFront includes **1 TB/month of always-free data transfer out** and 10M free HTTP/HTTPS requests/month (far exceeding current ~48 GB/month egress and 6k GETs/month), leaving only S3 storage (~$0.55/month for the 22.14 GiB prod bucket).
  - **Zero data copy & private origin:** All 391 catalog-referenced objects (371 recordings, 9 book PDFs, 9 book covers, 2 author portraits) are already verified in S3 `ap-south-1`; S3 remains private (no public bucket ACLs) and only CloudFront OAC can read it.
  - **Provider-agnostic:** Configured via `PUBLIC_MEDIA_BASE_URL` (e.g. `https://<distribution>.cloudfront.net` or `https://media.gurmatsidhant.com`), with `src/data/media-manifest.json` (`mode: "aws-s3-cloudfront"`, `synced: true`, 391 paths) enabling instant streaming once `PUBLIC_MEDIA_BASE_URL` is set while falling back cleanly to local sample audio when unset.
  - **Decommissioning guardrail:** Never run `amplify delete` blindly on the legacy v1 stack, as Amplify manages the S3 bucket lifecycle. Keep the media bucket (or retain its CloudFormation resource) when retiring legacy Amplify Hosting / AppSync / DynamoDB.

---

## 8. Complete v1 -> v2 URL Mapping Table

Machine-readable source of truth: [`src/data/legacy-redirects.json`](../src/data/legacy-redirects.json).

### Language Parameter Normalization (`?l=`)
- `pb` (or omitted) -> `pa` (Punjabi / Gurmukhi, default)
- `hn` -> `hi` (Hindi / Devanagari)
- `en` -> `en` (English UI)

### Route-Level Redirects

| Legacy v1 Route | v2 Destination | Notes |
|---|---|---|
| `/` | `/pa/` | Default root redirect |
| `/home` (no params) | `/pa/books/intro` | Default v1 home showed `intro/intro` in `pb` |
| `/home?l=pb` / `/home?l=hn` | `/pa/books/intro` / `/hi/books/intro` | Language-only home query |
| `/home?p=intro/intro&l=pb` | `/pa/books/intro` | Introduction (Punjabi) |
| `/home?p=intro/intro&l=hn` | `/hi/books/intro` | Introduction (Hindi) |
| `/home?p=gdms/ch01&l=pb` .. `ch18` | `/pa/books/gdms/ch01` .. `ch18` | All 18 chapters of *Gurmat De Moolik Sidhant* (Punjabi) |
| `/home?p=gdms/ch01&l=hn` .. `ch18` | `/hi/books/gdms/ch01` .. `ch18` | All 18 chapters of *Gurmat Ke Maulik Sidhant* (Hindi) |
| `/kirtan` / `/kirtan?l=pb` | `/pa/kirtan` | Kirtan & audio archive (Punjabi) |
| `/kirtan?l=hn` | `/hi/kirtan` | Kirtan & audio archive (Hindi) |
| `/books` / `/books?l=pb` | `/pa/books` | Downloadable PDF books library (Punjabi) |
| `/books?l=hn` | `/hi/books` | Downloadable PDF books library (Hindi) |
| `/admin`, `/admin/kirtan` | `/pa/` | Deprecated v1 Amplify admin routes |
