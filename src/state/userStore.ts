import { create } from "zustand";

import type { AuthProvider, UserProfile } from "../data/firebase/authRepository";
import {
  loadUserProfile,
  signInWithProvider,
  clearUserProfile,
} from "../data/firebase/authRepository";
import { reportError } from "../data/observability/errorReporter";

interface UserStoreState {
  user: UserProfile | null;
  isLoading: boolean;
  isSwitchingProvider: boolean;
  initializeUser: () => Promise<void>;
  signIn: (provider: AuthProvider) => Promise<UserProfile | null>;
  signOut: () => Promise<void>;
}

export const useUserStore = create<UserStoreState>((set) => ({
  user: null,
  isLoading: false,
  isSwitchingProvider: false,
  initializeUser: async () => {
    set({ isLoading: true });
    try {
      const user = await loadUserProfile();
      set({ user, isLoading: false });
    } catch (error) {
      reportError(error, { stage: "initialize-user" });
      set({ isLoading: false });
    }
  },
  signIn: async (provider) => {
    set({ isSwitchingProvider: true });
    try {
      const user = await signInWithProvider(provider);
      set({ user, isSwitchingProvider: false });
      return user;
    } catch {
      set({ isSwitchingProvider: false });
      return null;
    }
  },
  signOut: async () => {
    try {
      await clearUserProfile();
      set({ user: null });
    } catch (error) {
      reportError(error, { stage: "sign-out" });
    }
  },
}));
