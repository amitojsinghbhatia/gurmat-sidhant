# Cloud Billing Budgets ($10 / $25 / $50)

This directory defines monthly GCP/Firebase spend guardrails for **Gurmat Sidhant v2**.

## Thresholds

A single **$50/month** budget per project fires notifications at:

| Threshold | Monthly Spend | Action |
| :--- | :--- | :--- |
| `20%` | **$10 USD** | Email alert to Billing Admins / Project Owners |
| `50%` | **$25 USD** | Email alert — investigate traffic or query spikes |
| `90%` | **$45 USD** | Final warning before kill-switch threshold |
| `100%` | **$50 USD** | Pub/Sub event on `billing-alerts` triggers optional kill-switch (`infra/kill-switch/`) |

> **Important:** Cloud Billing budgets are *not* instant hard caps — billing usage data can lag by several hours. Pair budgets with Firebase App Check (`infra/app-check.md`), Firestore Security Rules, and Cloud Functions concurrency caps (`--max-instances`) for defense in depth.

## Setup (Staging: `gurmat-sidhant-dev`)

1. Look up your Billing Account ID locally (never commit it to Git):
   ```bash
   gcloud billing accounts list
   ```
2. Run the provisioning script for `dev`:
   ```bash
   chmod +x infra/budgets/setup-budgets.sh
   BILLING_ACCOUNT_ID="<BILLING_ACCOUNT_ID>" ./infra/budgets/setup-budgets.sh dev
   ```
3. Verify the budget was created:
   ```bash
   gcloud billing budgets list --billing-account="<BILLING_ACCOUNT_ID>"
   ```

## Setup (Production Template: `gurmat-sidhant`)

When ready to configure production, pass `prod --confirm-prod`:

```bash
BILLING_ACCOUNT_ID="<BILLING_ACCOUNT_ID>" ./infra/budgets/setup-budgets.sh prod --confirm-prod
```

## Files

- `budget-dev.json` — Reference Cloud Billing Budget payload for `gurmat-sidhant-dev` (project number `472656725076`).
- `budget-prod.template.json` — Reference template for `gurmat-sidhant` (replace `<PROD_PROJECT_NUMBER>`).
- `setup-budgets.sh` — Idempotent `gcloud` script creating the `billing-alerts` Pub/Sub topic and monthly budget.
