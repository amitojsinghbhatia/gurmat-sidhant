import functions from '@google-cloud/functions-framework';
import { CloudBillingClient } from '@google-cloud/billing';

const billingClient = new CloudBillingClient();

const PROJECT_ID = process.env.TARGET_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;
const THRESHOLD_USD = Number(process.env.KILL_SWITCH_THRESHOLD_USD ?? '50');
// Safe-by-default: set DRY_RUN=false only after testing and explicit review.
const DRY_RUN = (process.env.DRY_RUN ?? 'true').toLowerCase() !== 'false';

/**
 * CloudEvent handler triggered by Cloud Billing Budget Pub/Sub notifications
 * on topic `billing-alerts`.
 */
functions.cloudEvent('stopBillingOnBudget', async (cloudEvent) => {
  const encoded = cloudEvent?.data?.message?.data;
  if (!encoded) {
    console.warn(JSON.stringify({ event: 'ignored', reason: 'missing_pubsub_payload' }));
    return;
  }

  let notification;
  try {
    const raw = Buffer.from(encoded, 'base64').toString('utf8');
    notification = JSON.parse(raw);
  } catch (err) {
    console.error(JSON.stringify({ event: 'error', reason: 'invalid_json', message: err.message }));
    return;
  }

  const costAmount = Number(notification.costAmount ?? 0);
  const budgetAmount = Number(notification.budgetAmount ?? THRESHOLD_USD);
  const currencyCode = notification.currencyCode || 'USD';
  const budgetDisplayName = notification.budgetDisplayName || 'unknown';
  const alertThresholdExceeded = notification.alertThresholdExceeded ?? null;

  console.info(
    JSON.stringify({
      event: 'budget_notification_received',
      projectId: PROJECT_ID,
      budgetDisplayName,
      costAmount,
      budgetAmount,
      currencyCode,
      alertThresholdExceeded,
      configuredThresholdUsd: THRESHOLD_USD,
      dryRun: DRY_RUN,
    })
  );

  if (!PROJECT_ID) {
    console.error(JSON.stringify({ event: 'error', reason: 'missing_project_id' }));
    return;
  }

  if (currencyCode !== 'USD') {
    console.warn(
      JSON.stringify({
        event: 'ignored',
        reason: 'unexpected_currency',
        currencyCode,
      })
    );
    return;
  }

  if (costAmount < THRESHOLD_USD) {
    console.info(
      JSON.stringify({
        event: 'below_threshold',
        costAmount,
        thresholdUsd: THRESHOLD_USD,
      })
    );
    return;
  }

  const projectName = `projects/${PROJECT_ID}`;
  const [billingInfo] = await billingClient.getProjectBillingInfo({ name: projectName });

  if (!billingInfo.billingEnabled) {
    console.info(
      JSON.stringify({
        event: 'noop',
        reason: 'billing_already_disabled',
        projectName,
      })
    );
    return;
  }

  if (DRY_RUN) {
    console.warn(
      JSON.stringify({
        event: 'dry_run_kill_switch_triggered',
        message: 'DRY_RUN=true: would have detached billing account from project.',
        projectName,
        costAmount,
        thresholdUsd: THRESHOLD_USD,
      })
    );
    return;
  }

  console.warn(
    JSON.stringify({
      event: 'disabling_billing',
      projectName,
      costAmount,
      thresholdUsd: THRESHOLD_USD,
    })
  );

  await billingClient.updateProjectBillingInfo({
    name: projectName,
    projectBillingInfo: {
      billingAccountName: '', // Empty string detaches the billing account
    },
  });

  console.warn(
    JSON.stringify({
      event: 'billing_disabled',
      projectName,
      costAmount,
      thresholdUsd: THRESHOLD_USD,
    })
  );
});
