import AsyncStorage from "@react-native-async-storage/async-storage";
import * as AppleAuthentication from "expo-apple-authentication";
import { AuthRequest, makeRedirectUri, ResponseType } from "expo-auth-session";
import {
  GoogleAuthProvider,
  OAuthProvider,
  signInAnonymously,
  signInWithCredential,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { nanoid } from "nanoid/non-secure";
import { Platform } from "react-native";

import { storageKeys } from "../cache/storageKeys";
import { reportError } from "../observability/errorReporter";
import { firebaseAuth, firebaseFirestore } from "./config";
import { firestoreCollections } from "./contracts";

export type AuthProvider = "guest" | "google" | "apple";

export interface UserProfile {
  id: string;
  isAnonymous: boolean;
  displayName: string;
  provider: AuthProvider;
  friendCode: string;
  username?: string;
}

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_FIREBASE_APP_ID || "";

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
      friendCode: profile.friendCode,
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
        friendCode: data.friendCode ?? nanoid(6).toUpperCase(),
        username: data.username ?? undefined,
      };
    }
  } catch (error) {
    reportError(error, { stage: "load-firestore-profile" });
  }

  return null;
}

export async function signInWithGoogle(): Promise<UserProfile> {
  if (!firebaseAuth) {
    throw new Error("Firebase Auth is not configured.");
  }

  const redirectUri = makeRedirectUri({ scheme: "summa", path: "auth" });
  const authRequest = new AuthRequest({
    clientId: GOOGLE_WEB_CLIENT_ID,
    redirectUri,
    responseType: ResponseType.IdToken,
    scopes: ["openid", "profile", "email"],
    extraParams: { nonce: nanoid(16) },
  });

  const result = await authRequest.promptAsync({
    authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  });

  if (result.type !== "success") {
    throw new Error("Google sign-in was cancelled or failed.");
  }

  const idToken = result.params.id_token;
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
      friendCode: nanoid(6).toUpperCase(),
    };
  }

  await saveUserProfile(profile);
  await syncProfileToFirestore(profile);
  return profile;
}

export async function signInWithApple(): Promise<UserProfile> {
  if (!firebaseAuth) {
    throw new Error("Firebase Auth is not configured.");
  }

  if (Platform.OS !== "ios") {
    throw new Error("Apple Sign-In is only available on iOS.");
  }

  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
  });

  const identityToken = credential.identityToken;
  if (!identityToken) {
    throw new Error("No identity token returned from Apple.");
  }

  const oauthCredential = new OAuthProvider("apple.com").credential({
    idToken: identityToken,
  });
  const userCredential = await signInWithCredential(firebaseAuth, oauthCredential);
  const user = userCredential.user;

  let profile = await loadProfileFromFirestore(user.uid);
  if (!profile) {
    const fullName = credential.fullName;
    const displayName =
      fullName?.givenName && fullName.familyName
        ? `${fullName.givenName} ${fullName.familyName}`
        : (user.displayName ?? "Apple Solver");

    profile = {
      id: user.uid,
      isAnonymous: false,
      displayName,
      provider: "apple",
      friendCode: nanoid(6).toUpperCase(),
    };
  }

  await saveUserProfile(profile);
  await syncProfileToFirestore(profile);
  return profile;
}

export async function signInWithProvider(provider: AuthProvider): Promise<UserProfile> {
  if (provider === "google") {
    return signInWithGoogle();
  }

  if (provider === "apple") {
    return signInWithApple();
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
        friendCode: nanoid(6).toUpperCase(),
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
    friendCode: nanoid(6).toUpperCase(),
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

  profile.username = username;
  await saveUserProfile(profile);

  if (firebaseFirestore) {
    const userRef = doc(firebaseFirestore, firestoreCollections.users, userId);
    await setDoc(userRef, { username, updatedAt: Date.now() }, { merge: true });
  }
}

export async function isUsernameAvailable(username: string): Promise<boolean> {
  if (!firebaseFirestore) return true;

  const lookupRef = doc(firebaseFirestore, "usernameIndex", username.toLowerCase());
  const lookupSnap = await getDoc(lookupRef);
  return !lookupSnap.exists();
}

export async function reserveUsername(userId: string, username: string): Promise<boolean> {
  if (!firebaseFirestore) return true;

  const normalized = username.toLowerCase();
  const lookupRef = doc(firebaseFirestore, "usernameIndex", normalized);

  try {
    await setDoc(lookupRef, { userId, username: normalized, createdAt: Date.now() });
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
        friendCode: nanoid(6).toUpperCase(),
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
    friendCode: nanoid(6).toUpperCase(),
  };
  await saveUserProfile(profile);
  return profile;
}
