import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getAppCheck } from 'firebase-admin/app-check';
import { getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onCall, onRequest } from 'firebase-functions/v2/https';
import { REGION } from './config';
import { ConfigurableEmailAdapter } from './emailAdapter';
import { FirestoreRateLimiter } from './rateLimit';
import {
  handleDeleteUserAccount,
  handleExportUserData,
  handleGetAdminDashboardStats,
  handleLogAuthEvent,
  handleRecordMediaEvent,
  handleRequestSignInLink,
  type CallableAuthContext,
  type HandlerDeps,
} from './handlers';

if (getApps().length === 0) {
  initializeApp();
}

setGlobalOptions({
  region: REGION,
  maxInstances: 10,
});

function getDeps(): HandlerDeps {
  const db = getFirestore();
  return {
    db,
    auth: getAuth(),
    appCheck: getAppCheck(),
    emailAdapter: new ConfigurableEmailAdapter(),
    rateLimiter: new FirestoreRateLimiter(db),
  };
}

export const requestSignInLink = onRequest(
  { region: REGION, invoker: 'public' },
  async (req, res) => {
    await handleRequestSignInLink(req, res, getDeps());
  }
);

export const logAuthEvent = onCall({ region: REGION }, async (request) => {
  const deps = getDeps();
  return handleLogAuthEvent(
    request.data,
    request.auth as CallableAuthContext | undefined,
    request.rawRequest,
    deps
  );
});

export const recordMediaEvent = onRequest(
  { region: REGION, invoker: 'public' },
  async (req, res) => {
    await handleRecordMediaEvent(req, res, getDeps());
  }
);

export const exportUserData = onCall({ region: REGION }, async (request) => {
  const deps = getDeps();
  return handleExportUserData(
    request.auth as CallableAuthContext | undefined,
    deps
  );
});

export const deleteUserAccount = onCall({ region: REGION }, async (request) => {
  const deps = getDeps();
  return handleDeleteUserAccount(
    request.auth as CallableAuthContext | undefined,
    request.rawRequest,
    deps
  );
});

export const getAdminDashboardStats = onCall({ region: REGION }, async (request) => {
  const deps = getDeps();
  return handleGetAdminDashboardStats(
    request.auth as CallableAuthContext | undefined,
    deps
  );
});
