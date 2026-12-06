# Manual Route 53 DNS & ACME Verification for `beta.gurmatsidhant.com`

This runbook provides the exact manual steps to map **`beta.gurmatsidhant.com`** to the Firebase Hosting staging site on **`gurmat-sidhant-dev`**.

> **Guardrail:** AWS Route 53 records are applied **manually by the repository owner** in the AWS Console. No automated scripts in this repo modify Route 53.

## Pre-Flight Checks (Before Editing Route 53)

1. **Check existing CAA records on `gurmatsidhant.com`:**
   ```bash
   dig +short CAA gurmatsidhant.com
   ```
   - If the output is **empty**, all CAs (including Google Trust Services & Let's Encrypt used by Firebase Hosting) are permitted.
   - If `CAA` records **exist**, ensure at least one of the following is present so Firebase can issue the managed TLS certificate:
     - `0 issue "pki.goog"` (Google Trust Services — preferred by Firebase Hosting)
     - `0 issue "letsencrypt.org"` (Let's Encrypt fallback)
2. **Confirm no conflicting records exist for `beta.gurmatsidhant.com`:**
   ```bash
   dig +short ANY beta.gurmatsidhant.com
   ```
   Remove any stale `CNAME`, `A`, or `AAAA` record for `beta.gurmatsidhant.com` before adding the new records.

## Step 1: Register `beta.gurmatsidhant.com` in Firebase Hosting (`gurmat-sidhant-dev`)

1. Open **Firebase Console → `gurmat-sidhant-dev` → Build → Hosting**.
2. Click **Add custom domain**.
3. Enter: `beta.gurmatsidhant.com` (leave "Redirect to an existing website" **unchecked**).
4. Click **Continue**. Firebase will display the exact DNS records required for:
   - **Domain ownership / quick-setup verification** (`TXT` record)
   - **SSL certificate ACME HTTP/DNS challenge** (`_acme-challenge.beta.gurmatsidhant.com` `TXT` record)
   - **Hosting target IP** (`A` record, typically `199.36.158.100`)

*(Alternative via CLI / REST API using your authenticated `gcloud` session):*
```bash
TOKEN=$(gcloud auth print-access-token)
curl -sS -X POST \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "x-goog-user-project: gurmat-sidhant-dev" \
  -H "Content-Type: application/json" \
  -d '{}' \
  "https://firebasehosting.googleapis.com/v1beta1/projects/gurmat-sidhant-dev/sites/gurmat-sidhant-dev/customDomains?customDomainId=beta.gurmatsidhant.com"
```
Inspect `requiredDnsUpdates.discovered[].desired[].records[]` in the JSON response for the exact `TXT` and `A` values.

## Step 2: Apply DNS Records Manually in AWS Route 53

In **AWS Console → Route 53 → Hosted zones → `gurmatsidhant.com`**, create the following records with **Simple routing** and **TTL = `300`** seconds:

| Record Name | Record Type | Value | TTL | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `beta.gurmatsidhant.com` | `TXT` | `"hosting-site=gurmat-sidhant-dev"` *(or exact ownership token shown in Firebase Console)* | `300` | Proves domain ownership to Firebase Hosting |
| `_acme-challenge.beta.gurmatsidhant.com` | `TXT` | `"<ACME_TOKEN_FROM_FIREBASE_CONSOLE>"` | `300` | Authorizes managed TLS certificate issuance via ACME DNS-01 |
| `beta.gurmatsidhant.com` | `A` | `<IPv4_FROM_FIREBASE_CONSOLE>` *(e.g. `199.36.158.100`)* | `300` | Points `beta.gurmatsidhant.com` to Firebase Hosting edge |

> **Route 53 formatting note:** Wrap `TXT` record values in double quotes (`"..."`) in Route 53. Do **not** create a `CNAME` record on `beta.gurmatsidhant.com` alongside `A`/`TXT` records (DNS RFC prohibits `CNAME` coexisting with other record types at the same node).

## Step 3: Verify DNS Propagation & TLS Certificate

Wait 2–10 minutes for DNS propagation, then run:

```bash
# 1. Verify A record resolves to Firebase Hosting IP
dig +short A beta.gurmatsidhant.com

# 2. Verify ownership TXT record
dig +short TXT beta.gurmatsidhant.com

# 3. Verify ACME TXT challenge record
dig +short TXT _acme-challenge.beta.gurmatsidhant.com
```

Once all three resolve cleanly, return to **Firebase Console → Hosting → `beta.gurmatsidhant.com`** and click **Verify** (SSL provisioning typically completes within 15–60 minutes, occasionally up to 24 hours).

## Step 4: Confirm Staging Headers & `noindex` Enforcement

Once Firebase shows **Connected** with a valid SSL certificate, verify HTTPS and confirm search engine indexing is blocked:

```bash
curl -sSI https://beta.gurmatsidhant.com
```

Expected response headers (served by the `staging` target in `firebase.json`):
- `HTTP/2 200`
- `x-robots-tag: noindex, nofollow`
- `x-content-type-options: nosniff`
- `x-frame-options: SAMEORIGIN`
- `strict-transport-security: max-age=31556926; includeSubDomains; preload`

## Post-Setup Notes

- **Keep** the `A` record and `hosting-site=gurmat-sidhant-dev` `TXT` record in Route 53 permanently while `beta.gurmatsidhant.com` is active.
- The `_acme-challenge.beta.gurmatsidhant.com` `TXT` record may be removed after initial issuance (Firebase uses HTTP-01 via the `A` record for automatic certificate renewals).
- Never point `gurmatsidhant.com` (production apex) to `gurmat-sidhant-dev`; production cutover will target the `gurmat-sidhant` project separately.
