import ReactNativeAsyncStorage from "@react-native-async-storage/async-storage";
import type { FirebaseApp } from "firebase/app";
import { getApp, getApps, initializeApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || "",
};

let hasConfig = false;
try {
  hasConfig = Boolean(
    Object.values(firebaseConfig).every((value) => typeof value === "string" && value.length > 0),
  );
} catch (e) {
  console.error("FIREBASE CONFIG ERROR:", e);
}

let firebaseAppInstance: FirebaseApp | null = null;
if (hasConfig) {
  firebaseAppInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

export const firebaseApp = firebaseAppInstance;

type FirebaseAuthModule = {
  getAuth: (app?: FirebaseApp) => Auth;
  getReactNativePersistence: (storage: typeof ReactNativeAsyncStorage) => unknown;
  initializeAuth: (app: FirebaseApp, options: { persistence: unknown }) => Auth;
};

// `@firebase/auth` exposes the React Native persistence helper without breaking Node-based tests.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const authModule = require("@firebase/auth") as FirebaseAuthModule;

export const firebaseAuth = firebaseApp
  ? (() => {
      try {
        return authModule.initializeAuth(firebaseApp, {
          persistence: authModule.getReactNativePersistence(ReactNativeAsyncStorage),
        });
      } catch {
        return authModule.getAuth(firebaseApp);
      }
    })()
  : null;

export const firebaseFirestore = firebaseApp ? getFirestore(firebaseApp) : null;
