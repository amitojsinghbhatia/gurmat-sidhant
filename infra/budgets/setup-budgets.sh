#!/usr/bin/env bash
set -euo pipefail

# Provision monthly Cloud Billing budgets ($10 / $25 / $45 / $50 thresholds)
# and the Pub/Sub topic used by the optional $50 kill-switch Cloud Function.
#
# Usage:
#   BILLING_ACCOUNT_ID="XXXXXX-XXXXXX-XXXXXX" ./infra/budgets/setup-budgets.sh dev
#   BILLING_ACCOUNT_ID="XXXXXX-XXXXXX-XXXXXX" ./infra/budgets/setup-budgets.sh prod --confirm-prod
#
# Never commit real billing account IDs or email addresses to this repository.

ENVIRONMENT="${1:-dev}"
CONFIRM_FLAG="${2:-}"

if [[ -z "${BILLING_ACCOUNT_ID:-}" ]]; then
  echo "ERROR: BILLING_ACCOUNT_ID environment variable is required." >&2
  echo "Find it with: gcloud billing accounts list" >&2
  exit 1
fi

case "$ENVIRONMENT" in
  dev)
    PROJECT_ID="gurmat-sidhant-dev"
    BUDGET_NAME="gurmat-sidhant-dev-monthly-50"
    ;;
  prod)
    if [[ "$CONFIRM_FLAG" != "--confirm-prod" ]]; then
      echo "ERROR: Refusing to modify prod without explicit --confirm-prod flag." >&2
      exit 1
    fi
    PROJECT_ID="gurmat-sidhant"
    BUDGET_NAME="gurmat-sidhant-prod-monthly-50"
    ;;
  *)
    echo "ERROR: Unsupported environment '$ENVIRONMENT'. Use 'dev' or 'prod'." >&2
    exit 1
    ;;
esac

TOPIC_NAME="billing-alerts"
FULL_TOPIC="projects/${PROJECT_ID}/topics/${TOPIC_NAME}"

echo "==> Resolving project number for ${PROJECT_ID}..."
PROJECT_NUMBER="$(gcloud projects describe "${PROJECT_ID}" --format="value(projectNumber)")"

echo "==> Enabling Cloud Billing Budgets & Pub/Sub APIs on ${PROJECT_ID}..."
gcloud services enable \
  billingbudgets.googleapis.com \
  pubsub.googleapis.com \
  --project="${PROJECT_ID}"

echo "==> Ensuring Pub/Sub topic ${FULL_TOPIC} exists..."
if ! gcloud pubsub topics describe "${TOPIC_NAME}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud pubsub topics create "${TOPIC_NAME}" --project="${PROJECT_ID}"
fi

echo "==> Creating monthly \$50 budget with \$10 (20%), \$25 (50%), \$45 (90%), and \$50 (100%) thresholds..."
gcloud billing budgets create \
  --billing-account="${BILLING_ACCOUNT_ID}" \
  --display-name="${BUDGET_NAME}" \
  --budget-amount="50USD" \
  --calendar-period="month" \
  --filter-projects="projects/${PROJECT_NUMBER}" \
  --threshold-rule="percent=0.2,basis=current-spend" \
  --threshold-rule="percent=0.5,basis=current-spend" \
  --threshold-rule="percent=0.9,basis=current-spend" \
  --threshold-rule="percent=1.0,basis=current-spend" \
  --notifications-rule-pubsub-topic="${FULL_TOPIC}"

echo "==> Done! Verify with:"
echo "    gcloud billing budgets list --billing-account=\"${BILLING_ACCOUNT_ID}\""
