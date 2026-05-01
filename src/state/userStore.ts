import { create } from "zustand";

import type { AuthOutcome, AuthProvider, UserProfile } from "../data/firebase/authRepository";
import {
  createAccountWithEmailPassword,
  loadUserProfile,
  signInWithEmailPassword,
  signInWithProvider,
  signOutUser,
} from "../data/firebase/authRepository";
import { reportError } from "../data/observability/errorReporter";

interface UserStoreState {
  user: UserProfile | null;
  isLoading: boolean;
  isSwitchingProvider: boolean;
  lastAuthIsNew: boolean;
  initializeUser: () => Promise<void>;
  signIn: (provider: AuthProvider) => Promise<UserProfile | null>;
  signInWithEmail: (email: string, password: string) => Promise<UserProfile | null>;
  createAccountWithEmail: (email: string, password: string) => Promise<UserProfile | null>;
  signOut: () => Promise<void>;
}

export const useUserStore = create<UserStoreState>((set) => ({
  user: null,
  isLoading: false,
  isSwitchingProvider: false,
  lastAuthIsNew: false,
  initializeUser: async () => {
    set({ isLoading: true });
    try {
      const user = await loadUserProfile();
      set({
        user,
        isLoading: false,
      });
    } catch (error) {
      reportError(error, { stage: "initialize-user" });
      set({ isLoading: false });
    }
  },
  signIn: async (provider): Promise<UserProfile | null> => {
    set({ isSwitchingProvider: true });
    try {
      const result: AuthOutcome = await signInWithProvider(provider);
      set({
        user: result.profile,
        isSwitchingProvider: false,
        lastAuthIsNew: result.isNewUser,
      });
      return result.profile;
    } catch {
      set({ isSwitchingProvider: false });
      return null;
    }
  },
  signInWithEmail: async (email, password): Promise<UserProfile | null> => {
    set({ isSwitchingProvider: true });
    try {
      const result: AuthOutcome = await signInWithEmailPassword(email, password);
      set({
        user: result.profile,
        isSwitchingProvider: false,
        lastAuthIsNew: result.isNewUser,
      });
      return result.profile;
    } catch (error) {
      reportError(error, { stage: "sign-in-email" });
      set({ isSwitchingProvider: false });
      return null;
    }
  },
  createAccountWithEmail: async (email, password): Promise<UserProfile | null> => {
    set({ isSwitchingProvider: true });
    try {
      const result: AuthOutcome = await createAccountWithEmailPassword(email, password);
      set({
        user: result.profile,
        isSwitchingProvider: false,
        lastAuthIsNew: result.isNewUser,
      });
      return result.profile;
    } catch (error) {
      reportError(error, { stage: "create-account-email" });
      set({ isSwitchingProvider: false });
      return null;
    }
  },
  signOut: async () => {
    try {
      await signOutUser();
      set({ user: null, lastAuthIsNew: false });
    } catch (error) {
      reportError(error, { stage: "sign-out" });
    }
  },
}));
