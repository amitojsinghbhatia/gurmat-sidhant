# AWS S3 + CloudFront (OAC) Media Delivery Runbook

> **Live Status:** CloudFront OAC distribution is **live and verified** at `https://d1hz62o2wouaxg.cloudfront.net` (`HTTP/2 200`, `Accept-Ranges: bytes`, and CORS verified for `https://gurmat-sidhant-dev.web.app`). `.github/workflows/preview.yml` defaults `PUBLIC_MEDIA_BASE_URL` to this distribution for PR previews and staging deploys (overridable via GitHub Actions Repository Variable `PUBLIC_MEDIA_BASE_URL`).

Gurmat Sidhant v2 keeps its existing audio (`.mp3`), book PDFs (`.pdf`), and author/cover images in the **existing private AWS S3 bucket (`ap-south-1`, under prefix `public/`)**, served globally via **Amazon CloudFront with Origin Access Control (OAC)**.

Why this architecture:
- **Zero data migration:** All 391 catalog-referenced objects (~21.15 GiB) already live in S3 under `public/`.
- **Cost efficiency:** CloudFront includes **1 TB/month always-free data transfer out** and 10M HTTP/HTTPS requests/month (far above current ~39–48 GB/mo egress), while keeping the S3 bucket completely private (`Block Public Access` ON).
- **Decoupled frontend:** All media URLs are resolved through `PUBLIC_MEDIA_BASE_URL` at build time (`src/lib/media.ts`), so switching CDN domains later requires only updating one environment variable.

> **CRITICAL WARNING — NEVER Run `amplify delete` Blindly on the v1 Stack!**
> The existing S3 media bucket was originally provisioned as part of the v1 AWS Amplify stack. Running `amplify delete` or deleting the v1 CloudFormation storage stack without first setting `DeletionPolicy: Retain` / detaching the S3 bucket can **permanently delete the entire 22 GiB kirtan audio and book archive**. When retiring v1 later, remove only the Amplify hosting/branch/API resources (or disconnect the custom domain) and verify the S3 bucket is retained with versioning/backups intact.

---

## Option A: AWS Console Step-by-Step Setup (Recommended)

### Step 1: Create the CORS Response Headers Policy

1. Open **AWS Console → CloudFront → Policies → Response headers → Create response headers policy**.
2. **Name:** `gurmat-sidhant-media-cors`
3. Under **Cross-origin resource sharing (CORS)**:
   - **Configure CORS:** `On`
   - **Access-Control-Allow-Origin:** Select **Customize** and add:
     - `https://gurmat-sidhant-dev.web.app`
     - `https://beta.gurmatsidhant.com`
     - `https://gurmatsidhant.com`
     - `http://localhost:4321`
     - `http://127.0.0.1:4321`
   - **Access-Control-Allow-Headers:** `Range`, `Origin`, `If-None-Match`, `If-Modified-Since`
   - **Access-Control-Allow-Methods:** `GET`, `HEAD`, `OPTIONS`
   - **Access-Control-Expose-Headers:** `Accept-Ranges`, `Content-Range`, `Content-Length`, `Content-Type`, `ETag`
   - **Access-Control-Max-Age:** `86400`
   - **Origin override:** `On`
4. Click **Create**.

### Step 2: Create the CloudFront Distribution with OAC

1. Open **AWS Console → CloudFront → Distributions → Create distribution**.
2. **Origin settings:**
   - **Origin domain:** Select your existing S3 media bucket (`<S3_MEDIA_BUCKET>.s3.ap-south-1.amazonaws.com`).
   - **Origin path:** `/public` *(crucial — maps `/audio/...`, `/books/...`, `/images/...` cleanly to `s3://<S3_MEDIA_BUCKET>/public/...`)*.
   - **Origin access:** Select **Origin access control settings (recommended)**.
   - Click **Create new OAC**:
     - Name: `gurmat-sidhant-media-oac`
     - Signing behavior: **Sign requests (recommended)**
     - Origin type: **S3**
     - Click **Create**.
3. **Default cache behavior:**
   - **Viewer protocol policy:** `Redirect HTTP to HTTPS`
   - **Allowed HTTP methods:** `GET, HEAD, OPTIONS`
   - **Cache key and origin requests:** Select **Cache policy and origin request policy (recommended)**:
     - **Cache policy:** `CachingOptimized` (AWS managed ID `658327ea-f89d-4fab-a63d-7e88639e58f6`)
     - **Origin request policy:** `CORS-S3Origin` (AWS managed ID `88a5eaf4-2fd4-4709-b370-b4c650ea3fcf`)
     - **Response headers policy:** `gurmat-sidhant-media-cors` (created in Step 1)
   - **Compress objects automatically:** `Yes` (safe for SVG/JSON; MP3/PDF are skipped automatically by CloudFront)
4. **Web Application Firewall (WAF):** Choose **Do not enable security protections** (avoids WAF monthly fees for static media).
5. **Price class:** **Use all edge locations (best performance)** — includes India (Mumbai/Delhi/Chennai) edge POPs for low-latency audio streaming.
6. Click **Create distribution**.

### Step 3: Update the S3 Bucket Policy for OAC

After creating the distribution, CloudFront displays a banner with a **Copy policy** button. Paste it into **AWS Console → S3 → `<S3_MEDIA_BUCKET>` → Permissions → Bucket policy** (merging with any existing statements if needed):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowCloudFrontServicePrincipalReadOnly",
      "Effect": "Allow",
      "Principal": {
        "Service": "cloudfront.amazonaws.com"
      },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::<S3_MEDIA_BUCKET>/public/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::<AWS_ACCOUNT_ID>:distribution/<DISTRIBUTION_ID>"
        }
      }
    }
  ]
}
```

> Notice the resource is scoped strictly to `arn:aws:s3:::<S3_MEDIA_BUCKET>/public/*` and `AWS:SourceArn` is pinned to your specific CloudFront distribution ARN. Keep S3 **Block all public access** enabled!

---

## Option B: AWS CLI Equivalent Commands

Run these manually with an authenticated AWS CLI profile that has CloudFront + S3 bucket policy permissions (never commit account IDs or bucket names to this repository):

```bash
export AWS_PROFILE="<YOUR_ADMIN_PROFILE>"
export S3_MEDIA_BUCKET="<S3_MEDIA_BUCKET>"
export AWS_ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"

# 1. Create Origin Access Control (OAC)
OAC_ID="$(aws cloudfront create-origin-access-control \
  --origin-access-control-config '{
    "Name": "gurmat-sidhant-media-oac",
    "Description": "OAC for Gurmat Sidhant v2 private S3 media bucket",
    "SigningProtocol": "sigv4",
    "SigningBehavior": "always",
    "OriginAccessControlOriginType": "s3"
  }' \
  --query 'OriginAccessControl.Id' --output text)"

# 2. Create CORS Response Headers Policy
CORS_POLICY_ID="$(aws cloudfront create-response-headers-policy \
  --response-headers-policy-config '{
    "Name": "gurmat-sidhant-media-cors",
    "Comment": "CORS + Range headers for Gurmat Sidhant v2 audio and PDF delivery",
    "CorsConfig": {
      "AccessControlAllowCredentials": false,
      "AccessControlAllowHeaders": {
        "Quantity": 4,
        "Items": ["Range", "Origin", "If-None-Match", "If-Modified-Since"]
      },
      "AccessControlAllowMethods": {
        "Quantity": 3,
        "Items": ["GET", "HEAD", "OPTIONS"]
      },
      "AccessControlAllowOrigins": {
        "Quantity": 5,
        "Items": [
          "https://gurmat-sidhant-dev.web.app",
          "https://beta.gurmatsidhant.com",
          "https://gurmatsidhant.com",
          "http://localhost:4321",
          "http://127.0.0.1:4321"
        ]
      },
      "AccessControlExposeHeaders": {
        "Quantity": 5,
        "Items": ["Accept-Ranges", "Content-Range", "Content-Length", "Content-Type", "ETag"]
      },
      "AccessControlMaxAgeSec": 86400,
      "OriginOverride": true
    }
  }' \
  --query 'ResponseHeadersPolicy.Id' --output text)"

# 3. Create CloudFront Distribution (CachingOptimized + CORS-S3Origin + OAC + /public)
cat > /tmp/cf-dist-config.json <<EOF
{
  "CallerReference": "gurmat-sidhant-media-$(date +%s)",
  "Comment": "Gurmat Sidhant v2 Media CDN (S3 OAC /public)",
  "Enabled": true,
  "PriceClass": "PriceClass_All",
  "HttpVersion": "http2and3",
  "Origins": {
    "Quantity": 1,
    "Items": [
      {
        "Id": "s3-media-origin",
        "DomainName": "${S3_MEDIA_BUCKET}.s3.ap-south-1.amazonaws.com",
        "OriginPath": "/public",
        "S3OriginConfig": { "OriginAccessIdentity": "" },
        "OriginAccessControlId": "${OAC_ID}"
      }
    ]
  },
  "DefaultCacheBehavior": {
    "TargetOriginId": "s3-media-origin",
    "ViewerProtocolPolicy": "redirect-to-https",
    "AllowedMethods": {
      "Quantity": 3,
      "Items": ["GET", "HEAD", "OPTIONS"],
      "CachedMethods": {
        "Quantity": 3,
        "Items": ["GET", "HEAD", "OPTIONS"]
      }
    },
    "Compress": true,
    "CachePolicyId": "658327ea-f89d-4fab-a63d-7e88639e58f6",
    "OriginRequestPolicyId": "88a5eaf4-2fd4-4709-b370-b4c650ea3fcf",
    "ResponseHeadersPolicyId": "${CORS_POLICY_ID}"
  }
}
EOF

DIST_JSON="$(aws cloudfront create-distribution --distribution-config file:///tmp/cf-dist-config.json)"
DIST_ID="$(echo "$DIST_JSON" | python3 -c 'import json,sys; print(json.load(sys.stdin)["Distribution"]["Id"])')"
DIST_DOMAIN="$(echo "$DIST_JSON" | python3 -c 'import json,sys; print(json.load(sys.stdin)["Distribution"]["DomainName"])')"
echo "Distribution ID: ${DIST_ID}"
echo "PUBLIC_MEDIA_BASE_URL=https://${DIST_DOMAIN}"
rm -f /tmp/cf-dist-config.json
```

Then attach the S3 bucket policy from Step 3 (replacing `<S3_MEDIA_BUCKET>`, `<AWS_ACCOUNT_ID>`, and `<DISTRIBUTION_ID>`).

---

## Step 4: Verify Delivery, CORS, and Byte-Range Seeking

Wait until the distribution status is **Deployed** (~3–5 minutes), then test an MP3 and PDF from `src/data/media-manifest.json`:

```bash
MEDIA_BASE="https://<your-distribution>.cloudfront.net"

# 1. Verify HTML5 audio Range request + CORS headers
curl -sI \
  -H "Origin: https://gurmat-sidhant-dev.web.app" \
  -H "Range: bytes=0-1023" \
  "${MEDIA_BASE}/audio/<sample-track>.mp3"

# 2. Verify PDF delivery
curl -sI \
  -H "Origin: https://gurmat-sidhant-dev.web.app" \
  "${MEDIA_BASE}/books/<sample-book>.pdf"
```

Expected headers on the Range request:
- `HTTP/2 206` (Partial Content)
- `accept-ranges: bytes`
- `content-range: bytes 0-1023/...`
- `access-control-allow-origin: https://gurmat-sidhant-dev.web.app`
- `x-cache: Miss from cloudfront` (first request) → `Hit from cloudfront` (subsequent requests)

---

## Step 5: Wire `PUBLIC_MEDIA_BASE_URL` in Local Dev & GitHub Actions

1. **Local dev:** Set `PUBLIC_MEDIA_BASE_URL=https://<your-distribution>.cloudfront.net` in `.env` (gitignored).
2. **GitHub Actions (`.github/workflows/preview.yml`):**
   - Go to **GitHub Repository Settings → Secrets and variables → Actions → Variables**.
   - Add Repository Variable `PUBLIC_MEDIA_BASE_URL` = `https://<your-distribution>.cloudfront.net` (or a custom domain like `https://media.gurmatsidhant.com` if you later attach an ACM certificate + Route 53 alias to the distribution).
   - Leave `PUBLIC_MEDIA_BASE_URL` unset if you want PR previews / local builds to fall back to local sample audio.
