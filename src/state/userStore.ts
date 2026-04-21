import { create } from "zustand";

import type { AuthProvider, UserProfile } from "../data/firebase/authRepository";
import {
  createAccountWithEmailPassword,
  loadUserProfile,
  signInWithEmailPassword,
  signInWithProvider,
  signOutUser,
  updateUserUsername,
  reserveUsername,
  isUsernameAvailable,
} from "../data/firebase/authRepository";
import { reportError } from "../data/observability/errorReporter";

interface UserStoreState {
  user: UserProfile | null;
  isLoading: boolean;
  isSwitchingProvider: boolean;
  needsUsername: boolean;
  initializeUser: () => Promise<void>;
  signIn: (provider: AuthProvider) => Promise<UserProfile | null>;
  signInWithEmail: (email: string, password: string) => Promise<UserProfile | null>;
  createAccountWithEmail: (email: string, password: string) => Promise<UserProfile | null>;
  signOut: () => Promise<void>;
  setUsername: (username: string) => Promise<boolean>;
}

export const useUserStore = create<UserStoreState>((set, get) => ({
  user: null,
  isLoading: false,
  isSwitchingProvider: false,
  needsUsername: false,
  initializeUser: async () => {
    set({ isLoading: true });
    try {
      const user = await loadUserProfile();
      set({
        user,
        isLoading: false,
        needsUsername: !user?.isAnonymous && !user?.username,
      });
    } catch (error) {
      reportError(error, { stage: "initialize-user" });
      set({ isLoading: false });
    }
  },
  signIn: async (provider) => {
    set({ isSwitchingProvider: true });
    try {
      const user = await signInWithProvider(provider);
      set({
        user,
        isSwitchingProvider: false,
        needsUsername: user != null && !user.isAnonymous && !user.username,
      });
      return user;
    } catch {
      set({ isSwitchingProvider: false });
      return null;
    }
  },
  signInWithEmail: async (email, password) => {
    set({ isSwitchingProvider: true });
    try {
      const user = await signInWithEmailPassword(email, password);
      set({
        user,
        isSwitchingProvider: false,
        needsUsername: !user.isAnonymous && !user.username,
      });
      return user;
    } catch (error) {
      reportError(error, { stage: "sign-in-email" });
      set({ isSwitchingProvider: false });
      return null;
    }
  },
  createAccountWithEmail: async (email, password) => {
    set({ isSwitchingProvider: true });
    try {
      const user = await createAccountWithEmailPassword(email, password);
      set({
        user,
        isSwitchingProvider: false,
        needsUsername: !user.isAnonymous && !user.username,
      });
      return user;
    } catch (error) {
      reportError(error, { stage: "create-account-email" });
      set({ isSwitchingProvider: false });
      return null;
    }
  },
  signOut: async () => {
    try {
      await signOutUser();
      set({ user: null, needsUsername: false });
    } catch (error) {
      reportError(error, { stage: "sign-out" });
    }
  },
  setUsername: async (username: string) => {
    const user = get().user;
    if (!user || user.username) return false;

    const normalizedUsername = username.trim().toLowerCase();

    const available = await isUsernameAvailable(normalizedUsername);
    if (!available) return false;

    const reserved = await reserveUsername(user.id, normalizedUsername);
    if (!reserved) return false;

    try {
      await updateUserUsername(user.id, normalizedUsername);
    } catch (error) {
      reportError(error, { stage: "set-username" });
      return false;
    }

    set({
      user: { ...user, username: normalizedUsername },
      needsUsername: false,
    });

    return true;
  },
}));
