# Automated $50 Budget Kill-Switch (Cloud Function Gen 2 Template)

This template deploys an event-driven Cloud Function (`stopBillingOnBudget`) subscribed to the `billing-alerts` Pub/Sub topic. When reported monthly spend for the target project reaches `$50 USD`, it detaches the project's billing account to cap runaway charges.

> **WARNING — Blast Radius:** Detaching a GCP project's billing account immediately disables **all** billable services in that project (including Firebase Hosting over free limits, Cloud Functions, Firestore, Cloud Storage, and custom domain traffic). It is safe-by-default (`DRY_RUN=true`) so you can test and review before arming it.

## Prerequisites

1. Run `infra/budgets/setup-budgets.sh dev` to create the `billing-alerts` Pub/Sub topic and the `$50` monthly budget.
2. Enable required APIs on `gurmat-sidhant-dev`:
   ```bash
   gcloud services enable \
     cloudfunctions.googleapis.com \
     cloudbuild.googleapis.com \
     run.googleapis.com \
     eventarc.googleapis.com \
     cloudbilling.googleapis.com \
     --project=gurmat-sidhant-dev
   ```

## Step 1: Create a Least-Privilege Service Account

Do **not** grant org-wide billing roles. Bind `roles/billing.projectManager` strictly on the single target project:

```bash
PROJECT_ID="gurmat-sidhant-dev"
SA_NAME="billing-kill-switch"
SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

gcloud iam service-accounts create "${SA_NAME}" \
  --display-name="Billing Kill-Switch Function" \
  --project="${PROJECT_ID}"

gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/billing.projectManager"
```

## Step 2: Deploy in Safe Dry-Run Mode (`DRY_RUN=true`)

```bash
PROJECT_ID="gurmat-sidhant-dev"
SA_EMAIL="billing-kill-switch@${PROJECT_ID}.iam.gserviceaccount.com"

gcloud functions deploy stopBillingOnBudget \
  --gen2 \
  --runtime=nodejs22 \
  --region=us-central1 \
  --source=./infra/kill-switch \
  --entry-point=stopBillingOnBudget \
  --trigger-topic=billing-alerts \
  --service-account="${SA_EMAIL}" \
  --max-instances=1 \
  --set-env-vars="TARGET_PROJECT_ID=${PROJECT_ID},KILL_SWITCH_THRESHOLD_USD=50,DRY_RUN=true" \
  --project="${PROJECT_ID}"
```

## Step 3: Test with a Simulated Pub/Sub Budget Event

```bash
gcloud pubsub topics publish billing-alerts \
  --project=gurmat-sidhant-dev \
  --message='{"budgetDisplayName":"gurmat-sidhant-dev-monthly-50","costAmount":51.25,"budgetAmount":50,"currencyCode":"USD","alertThresholdExceeded":1.0}'
```

Inspect Cloud Logging to confirm `dry_run_kill_switch_triggered` was logged without disabling billing:

```bash
gcloud functions logs read stopBillingOnBudget \
  --gen2 \
  --region=us-central1 \
  --project=gurmat-sidhant-dev \
  --limit=20
```

## Step 4: Arm the Kill-Switch (When Ready)

Only after verifying dry-run logs and reviewing the blast radius, redeploy with `DRY_RUN=false`:

```bash
gcloud functions deploy stopBillingOnBudget \
  --gen2 \
  --runtime=nodejs22 \
  --region=us-central1 \
  --source=./infra/kill-switch \
  --entry-point=stopBillingOnBudget \
  --trigger-topic=billing-alerts \
  --service-account="billing-kill-switch@gurmat-sidhant-dev.iam.gserviceaccount.com" \
  --max-instances=1 \
  --set-env-vars="TARGET_PROJECT_ID=gurmat-sidhant-dev,KILL_SWITCH_THRESHOLD_USD=50,DRY_RUN=false" \
  --project=gurmat-sidhant-dev
```

## Recovery Runbook (Re-Enabling Billing)

If the kill-switch fires:

1. Investigate the root cause in **Cloud Billing → Reports** and **Cloud Logging** before re-enabling.
2. Re-attach the billing account:
   ```bash
   gcloud billing projects link gurmat-sidhant-dev \
     --billing-account="<BILLING_ACCOUNT_ID>"
   ```
3. Confirm services recover (redeploy Hosting / Functions if needed).
