import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import ReactNativeAsyncStorage from "@react-native-async-storage/async-storage";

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
    firebaseConfig &&
    Object.values(firebaseConfig || {}).every((val) => typeof val === "string" && val.length > 0),
  );
} catch (e) {
  console.error("FIREBASE CONFIG ERROR:", e);
}

export const firebaseApp = hasConfig ? initializeApp(firebaseConfig) : null;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const authModule = require("@firebase/auth");
export const firebaseAuth = firebaseApp
  ? authModule.initializeAuth(firebaseApp, {
      persistence: authModule.getReactNativePersistence(ReactNativeAsyncStorage),
    })
  : null;

export const firebaseFirestore = firebaseApp ? getFirestore(firebaseApp) : null;
