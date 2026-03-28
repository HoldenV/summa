import AsyncStorage from "@react-native-async-storage/async-storage";
import { signInAnonymously } from "firebase/auth";
import { nanoid } from "nanoid/non-secure";

import { storageKeys } from "../cache/storageKeys";
import { reportError } from "../observability/errorReporter";
import { firebaseAuth } from "./config";
import { syncProfileToFirestore } from "./friendRepository";

export type AuthProvider = "guest" | "google" | "apple";

export interface UserProfile {
  id: string;
  isAnonymous: boolean;
  displayName: string;
  provider: AuthProvider;
  friendCode: string;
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
    if (!profile.friendCode) {
      profile.friendCode = nanoid(6).toUpperCase();
      await saveUserProfile(profile);
    }
    if (profile) {
      await syncProfileToFirestore(profile);
    }
    return profile;
  } catch (error) {
    reportError(error, { stage: "load-user-profile" });
    await AsyncStorage.removeItem(storageKeys.userProfile);
    return null;
  }
}

function buildLocalProfile(provider: AuthProvider): UserProfile {
  const friendCode = nanoid(6).toUpperCase();
  if (provider === "google") {
    return {
      id: `google-${nanoid(10)}`,
      isAnonymous: false,
      displayName: "Google Solver",
      provider,
      friendCode,
    };
  }

  if (provider === "apple") {
    return {
      id: `apple-${nanoid(10)}`,
      isAnonymous: false,
      displayName: "Apple Solver",
      provider,
      friendCode,
    };
  }

  return {
    id: `local-${nanoid(10)}`,
    isAnonymous: true,
    displayName: "Anonymous Solver",
    provider,
    friendCode,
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
        friendCode: nanoid(6).toUpperCase(),
      };
      await saveUserProfile(profile);
      await syncProfileToFirestore(profile);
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
        friendCode: nanoid(6).toUpperCase(),
      };

      await saveUserProfile(profile);
      await syncProfileToFirestore(profile);
      return profile;
    } catch (error) {
      reportError(error, { stage: "bootstrap-anonymous-auth" });
    }
  }

  const profile = buildLocalProfile("guest");
  await saveUserProfile(profile);
  await syncProfileToFirestore(profile);
  return profile;
}
