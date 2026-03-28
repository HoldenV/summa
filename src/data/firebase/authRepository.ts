import AsyncStorage from "@react-native-async-storage/async-storage";
import { signInAnonymously } from "firebase/auth";
import { nanoid } from "nanoid/non-secure";

import { storageKeys } from "../cache/storageKeys";
import { reportError } from "../observability/errorReporter";
import { firebaseAuth } from "./config";

export type AuthProvider = "guest" | "google" | "apple";

export interface UserProfile {
  id: string;
  isAnonymous: boolean;
  displayName: string;
  provider: AuthProvider;
}

async function saveUserProfile(profile: UserProfile): Promise<void> {
  await AsyncStorage.setItem(storageKeys.userProfile, JSON.stringify(profile));
}

async function loadUserProfile(): Promise<UserProfile | null> {
  const raw = await AsyncStorage.getItem(storageKeys.userProfile);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as UserProfile;
  } catch (error) {
    reportError(error, { stage: "load-user-profile" });
    await AsyncStorage.removeItem(storageKeys.userProfile);
    return null;
  }
}

function buildLocalProfile(provider: AuthProvider): UserProfile {
  if (provider === "google") {
    return {
      id: `google-${nanoid(10)}`,
      isAnonymous: false,
      displayName: "Google Solver",
      provider,
    };
  }

  if (provider === "apple") {
    return {
      id: `apple-${nanoid(10)}`,
      isAnonymous: false,
      displayName: "Apple Solver",
      provider,
    };
  }

  return {
    id: `local-${nanoid(10)}`,
    isAnonymous: true,
    displayName: "Anonymous Solver",
    provider,
  };
}

export async function signInWithProvider(provider: AuthProvider): Promise<UserProfile> {
  if (provider === "guest" && firebaseAuth) {
    try {
      const userCredential = await signInAnonymously(firebaseAuth);
      const profile: UserProfile = {
        id: userCredential.user.uid,
        isAnonymous: true,
        displayName: "Anonymous Solver",
        provider,
      };
      await saveUserProfile(profile);
      return profile;
    } catch (error) {
      reportError(error, { stage: "sign-in-anonymous" });
    }
  }

  const localProfile = buildLocalProfile(provider);
  await saveUserProfile(localProfile);
  return localProfile;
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
      return profile;
    } catch (error) {
      reportError(error, { stage: "bootstrap-anonymous-auth" });
    }
  }

  const profile = buildLocalProfile("guest");
  await saveUserProfile(profile);
  return profile;
}
