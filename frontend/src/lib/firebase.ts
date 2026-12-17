import type { FirebaseApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import { env, isFirebaseConfigured } from "../config/env";

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

/**
 * Lazily loads and initializes the Firebase Auth SDK only when Firebase config is present.
 * Dynamic imports keep the Firebase bundle out of the initial public landing chunk.
 */
export async function getFirebaseAuth(): Promise<Auth | null> {
  if (!isFirebaseConfigured) {
    return null;
  }
  if (!cachedApp) {
    const { getApp, getApps, initializeApp } = await import("firebase/app");
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(env.firebase);
  }
  if (!cachedAuth) {
    const { getAuth } = await import("firebase/auth");
    cachedAuth = getAuth(cachedApp);
  }
  return cachedAuth;
}
