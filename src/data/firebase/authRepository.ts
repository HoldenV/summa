import AsyncStorage from "@react-native-async-storage/async-storage";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { Platform } from "react-native";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInAnonymously,
  signInWithCredential,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { doc, getDoc, runTransaction, setDoc } from "firebase/firestore";
import { nanoid } from "nanoid/non-secure";

import { storageKeys } from "../cache/storageKeys";
import { reportError } from "../observability/errorReporter";
import { firebaseAuth, firebaseFirestore } from "./config";
import { firestoreCollections } from "./contracts";

export type AuthProvider = "guest" | "google" | "email";

export interface UserProfile {
  id: string;
  isAnonymous: boolean;
  displayName: string;
  provider: AuthProvider;
  username?: string;
}

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || "";
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || "";
const GOOGLE_ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || "";

try {
  GoogleSignin.configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    iosClientId: GOOGLE_IOS_CLIENT_ID,
  });
} catch {
  // Ignore missing/unsupported configuration safely
}

function getActiveGoogleClientId(): string {
  if (Platform.OS === "ios" && GOOGLE_IOS_CLIENT_ID) return GOOGLE_IOS_CLIENT_ID;
  if (Platform.OS === "android" && GOOGLE_ANDROID_CLIENT_ID) return GOOGLE_ANDROID_CLIENT_ID;
  return GOOGLE_WEB_CLIENT_ID;
}

export function isGoogleSignInConfigured(): boolean {
  return getActiveGoogleClientId().length > 0;
}

async function saveUserProfile(profile: UserProfile): Promise<void> {
  await AsyncStorage.setItem(storageKeys.userProfile, JSON.stringify(profile));
}

export async function clearUserProfile(): Promise<void> {
  await AsyncStorage.removeItem(storageKeys.userProfile);
}

export async function loadUserProfile(): Promise<UserProfile | null> {
  const raw = await AsyncStorage.getItem(storageKeys.userProfile);
  if (!raw) {
    return null;
  }

  try {
    const profile = JSON.parse(raw) as UserProfile;
    if (firebaseFirestore && firebaseAuth?.currentUser?.uid === profile.id) {
      await syncProfileToFirestore(profile);
    }
    return profile;
  } catch (error) {
    reportError(error, { stage: "load-user-profile" });
    await AsyncStorage.removeItem(storageKeys.userProfile);
    return null;
  }
}

async function syncProfileToFirestore(profile: UserProfile): Promise<void> {
  if (!firebaseFirestore) return;

  const userRef = doc(firebaseFirestore, firestoreCollections.users, profile.id);
  await setDoc(
    userRef,
    {
      id: profile.id,
      displayName: profile.displayName,
      username: profile.username ?? "",
      isAnonymous: profile.isAnonymous,
      provider: profile.provider,
      updatedAt: Date.now(),
    },
    { merge: true },
  );
}

async function loadProfileFromFirestore(userId: string): Promise<UserProfile | null> {
  if (!firebaseFirestore) return null;

  try {
    const userRef = doc(firebaseFirestore, firestoreCollections.users, userId);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const data = userSnap.data();
      return {
        id: userId,
        isAnonymous: data.isAnonymous ?? false,
        displayName: data.displayName ?? "",
        provider: data.provider ?? "guest",
        username: data.username ?? undefined,
      };
    }
  } catch (error) {
    reportError(error, { stage: "load-firestore-profile" });
  }

  return null;
}

function defaultDisplayNameFromEmail(email: string): string {
  const localPart = email.trim().split("@")[0] ?? "";
  const cleaned = localPart.replace(/[._-]+/g, " ").trim();

  if (!cleaned) {
    return "Email Solver";
  }

  return cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
    .join(" ");
}

export async function signInWithGoogle(): Promise<UserProfile> {
  if (!firebaseAuth) {
    throw new Error("Firebase Auth is not configured.");
  }

  if (!isGoogleSignInConfigured()) {
    throw new Error("Google Sign-In is not configured.");
  }

  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const userInfo = await GoogleSignin.signIn();

  const idToken = userInfo?.data?.idToken;
  if (!idToken) {
    throw new Error("No ID token returned from Google.");
  }

  const credential = GoogleAuthProvider.credential(idToken);
  const userCredential = await signInWithCredential(firebaseAuth, credential);
  const user = userCredential.user;

  let profile = await loadProfileFromFirestore(user.uid);
  if (!profile) {
    profile = {
      id: user.uid,
      isAnonymous: false,
      displayName: user.displayName ?? "Google Solver",
      provider: "google",
    };
  }

  await saveUserProfile(profile);
  await syncProfileToFirestore(profile);
  return profile;
}

async function buildEmailUserProfile(userId: string, email: string): Promise<UserProfile> {
  let profile = await loadProfileFromFirestore(userId);

  if (!profile) {
    profile = {
      id: userId,
      isAnonymous: false,
      displayName: defaultDisplayNameFromEmail(email),
      provider: "email",
    };
  }

  await saveUserProfile(profile);
  await syncProfileToFirestore(profile);
  return profile;
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
): Promise<UserProfile> {
  if (!firebaseAuth) {
    throw new Error("Firebase Auth is not configured.");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const credential = await signInWithEmailAndPassword(firebaseAuth, normalizedEmail, password);

  return buildEmailUserProfile(credential.user.uid, normalizedEmail);
}

export async function createAccountWithEmailPassword(
  email: string,
  password: string,
): Promise<UserProfile> {
  if (!firebaseAuth) {
    throw new Error("Firebase Auth is not configured.");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const credential = await createUserWithEmailAndPassword(firebaseAuth, normalizedEmail, password);

  return buildEmailUserProfile(credential.user.uid, normalizedEmail);
}

export async function signInWithProvider(provider: AuthProvider): Promise<UserProfile> {
  if (provider === "google") {
    return signInWithGoogle();
  }

  // Guest / Anonymous
  if (firebaseAuth) {
    try {
      const userCredential = await signInAnonymously(firebaseAuth);
      const profile: UserProfile = {
        id: userCredential.user.uid,
        isAnonymous: true,
        displayName: "Anonymous Solver",
        provider,
      };
      await saveUserProfile(profile);
      await syncProfileToFirestore(profile);
      return profile;
    } catch (error) {
      reportError(error, { stage: "sign-in-anonymous" });
    }
  }

  const localProfile: UserProfile = {
    id: `local-${nanoid(10)}`,
    isAnonymous: true,
    displayName: "Anonymous Solver",
    provider,
  };
  await saveUserProfile(localProfile);
  return localProfile;
}

export async function signOutUser(): Promise<void> {
  if (firebaseAuth) {
    try {
      await firebaseSignOut(firebaseAuth);
    } catch (error) {
      reportError(error, { stage: "firebase-sign-out" });
    }
  }
  await clearUserProfile();
}

export async function updateUserUsername(userId: string, username: string): Promise<void> {
  const profile = await loadUserProfile();
  if (!profile || profile.id !== userId) return;

  profile.username = username.trim().toLowerCase();
  await saveUserProfile(profile);

  if (firebaseFirestore) {
    const userRef = doc(firebaseFirestore, firestoreCollections.users, userId);
    await setDoc(userRef, { username: profile.username, updatedAt: Date.now() }, { merge: true });
  }
}

export async function isUsernameAvailable(username: string): Promise<boolean> {
  if (!firebaseFirestore) return true;

  const lookupRef = doc(firebaseFirestore, "usernameIndex", username.trim().toLowerCase());
  const lookupSnap = await getDoc(lookupRef);
  return !lookupSnap.exists();
}

export async function reserveUsername(userId: string, username: string): Promise<boolean> {
  if (!firebaseFirestore) return true;

  const normalized = username.trim().toLowerCase();
  const lookupRef = doc(firebaseFirestore, "usernameIndex", normalized);

  try {
    await runTransaction(firebaseFirestore, async (transaction) => {
      const existing = await transaction.get(lookupRef);

      if (existing.exists()) {
        const existingUserId = existing.data().userId;
        if (existingUserId !== userId) {
          throw new Error("username-already-reserved");
        }

        return;
      }

      transaction.set(lookupRef, {
        userId,
        username: normalized,
        createdAt: Date.now(),
      });
    });
    return true;
  } catch {
    return false;
  }
}

export async function getOrCreateAnonymousUser(): Promise<UserProfile> {
  const saved = await loadUserProfile();
  if (saved) {
    return saved;
  }

  if (firebaseAuth) {
    try {
      const userCredential = await signInAnonymously(firebaseAuth);
      const profile: UserProfile = {
        id: userCredential.user.uid,
        isAnonymous: true,
        displayName: "Anonymous Solver",
        provider: "guest",
      };

      await saveUserProfile(profile);
      await syncProfileToFirestore(profile);
      return profile;
    } catch (error) {
      reportError(error, { stage: "bootstrap-anonymous-auth" });
    }
  }

  const profile: UserProfile = {
    id: `local-${nanoid(10)}`,
    isAnonymous: true,
    displayName: "Anonymous Solver",
    provider: "guest",
  };
  await saveUserProfile(profile);
  return profile;
}
