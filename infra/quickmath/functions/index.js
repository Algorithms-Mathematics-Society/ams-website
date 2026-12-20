import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { defineSecret, defineString } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import { createHandler } from "./handler.js";
import { createStore } from "./store.js";

initializeApp();
const adminKey = defineSecret("QUICKMATH_ADMIN_KEY");
const extraOrigins = defineString("QUICKMATH_EXTRA_ORIGINS", { default: "" });
const origins = ["https://amshq.in", "https://www.amshq.in"];
if (process.env.FUNCTIONS_EMULATOR === "true") {
  origins.push("http://localhost:3000", "http://localhost:3100", "http://localhost:3108", "http://127.0.0.1:3000");
}

export const quickMath = onRequest({
  region: "asia-south1", cors: false, invoker: "public", secrets: [adminKey],
  maxInstances: 5, concurrency: 80, memory: "512MiB", timeoutSeconds: 20,
}, createHandler({
  store: createStore({ db: getFirestore() }),
  adminKey: () => adminKey.value(),
  allowedOrigins: () => [...origins, ...extraOrigins.value().split(",").map(origin => origin.trim()).filter(Boolean)],
}));
