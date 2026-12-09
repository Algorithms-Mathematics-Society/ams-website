import { initializeApp } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { createTokens, createConfirmation, createManageStore, createManageHandler } from "./lifecycle.js";
import { createResendSender, createMailWorker } from "./mail-worker.js";
import { onRequest } from "firebase-functions/v2/https";
import { getAppCheck } from "firebase-admin/app-check";
import { createAttestationVerifier } from "./attestation.js";
import { defineSecret, defineString } from "firebase-functions/params";
import { createSignupHandler } from "./signup.js";
import { createSignupStore } from "./store.js";

initializeApp();
const appId = defineString("UPDATES_APP_ID", { default: "" });
const rateLimitKey = defineSecret("UPDATES_RATE_LIMIT_KEY");
const linkKey = defineSecret("UPDATES_LINK_KEY");
const resendKey = defineSecret("UPDATES_RESEND_API_KEY");
const fromEmail = defineString("UPDATES_FROM_EMAIL", { default: "AMS <team@amsderive.in>" });
const tokens = createTokens({ key: () => linkKey.value() });
const origins = ["https://www.amshq.in", "https://amshq.in"];
if (process.env.FUNCTIONS_EMULATOR === "true") origins.push("http://localhost:3100", "http://localhost:3108");
const save = createSignupStore({ db: getFirestore(), Timestamp, rateLimitKey: () => rateLimitKey.value(), prepareConfirmation: createConfirmation({ tokens, from: () => fromEmail.value() }) });

export const subscribeToUpdates = onRequest({
  region: "asia-south1", cors: origins, invoker: "public", secrets: [rateLimitKey, linkKey],
  maxInstances: 2, concurrency: 20, memory: "256MiB", timeoutSeconds: 15,
}, createSignupHandler({
  save, allowedOrigins: origins,
  verifyAttestation: process.env.FUNCTIONS_EMULATOR === "true" ? async () => true : createAttestationVerifier({ appCheck: getAppCheck(), appId: () => appId.value() }),
}));


export const manageUpdates = onRequest({
  region: "asia-south1", cors: origins, invoker: "public", secrets: [linkKey],
  maxInstances: 2, concurrency: 20, memory: "256MiB", timeoutSeconds: 15,
}, createManageHandler({ allowedOrigins: origins, manage: createManageStore({ db: getFirestore(), Timestamp, tokens }) }));

const deliver = createMailWorker({ db: getFirestore(), send: createResendSender({ apiKey: () => resendKey.value() }) });
export const deliverUpdateEmail = onDocumentCreated({
  document: "updateMailJobs/{jobId}", region: "asia-south1", retry: true,
  secrets: [resendKey], maxInstances: 2, concurrency: 10, memory: "256MiB", timeoutSeconds: 60,
}, event => deliver(event.params.jobId));
