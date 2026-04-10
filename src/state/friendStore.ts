import { create } from "zustand";
import {
  loadFriendships,
  createFriendship,
  findUserIdByUsername,
  updateFriendshipStatus,
  deleteFriendship,
} from "../data/firebase/friendRepository";
import type { FriendRelationship } from "../domain/friends/types";
import { reportError } from "../data/observability/errorReporter";

interface FriendStoreState {
  relationships: FriendRelationship[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  lastSyncedAt: number | null;
  loadedUserId: string | null;
  syncFriends: (userId: string, options?: { force?: boolean }) => Promise<void>;
  clearFriends: () => void;
  addFriendByUsername: (
    myUserId: string,
    username: string,
  ) => Promise<{ success: boolean; message: string }>;
  acceptFriendRequest: (myUserId: string, targetUserId: string) => Promise<void>;
  declineFriendRequest: (myUserId: string, targetUserId: string) => Promise<void>;
}

export const useFriendStore = create<FriendStoreState>((set, get) => ({
  relationships: [],
  isLoading: false,
  isRefreshing: false,
  error: null,
  lastSyncedAt: null,
  loadedUserId: null,
  syncFriends: async (userId: string, options) => {
    const state = get();
    const isFresh =
      state.loadedUserId === userId &&
      state.lastSyncedAt != null &&
      Date.now() - state.lastSyncedAt < 5 * 60 * 1000;

    if (!options?.force && isFresh) {
      return;
    }

    set({ isRefreshing: true, error: null });
    try {
      const friendships = await loadFriendships(userId);
      set({
        relationships: friendships,
        isRefreshing: false,
        lastSyncedAt: Date.now(),
        loadedUserId: userId,
      });
    } catch (error) {
      reportError(error, { stage: "sync-friends" });
      set({ error: "Failed to load friends.", isRefreshing: false });
    }
  },
  clearFriends: () => {
    set({
      relationships: [],
      error: null,
      isLoading: false,
      isRefreshing: false,
      lastSyncedAt: null,
      loadedUserId: null,
    });
  },
  addFriendByUsername: async (myUserId: string, username: string) => {
    set({ isLoading: true, error: null });
    try {
      const targetUserId = await findUserIdByUsername(username);
      if (!targetUserId) {
        set({ isLoading: false });
        return { success: false, message: "Username not found." };
      }

      if (targetUserId === myUserId) {
        set({ isLoading: false });
        return { success: false, message: "You cannot add yourself." };
      }

      // Check if relationship already exists
      const existing = get().relationships.find((r) => r.id === targetUserId);
      if (existing) {
        set({ isLoading: false });
        return {
          success: false,
          message: existing.status === "accepted" ? "Already friends." : "Request already pending.",
        };
      }

      await createFriendship(myUserId, targetUserId);
      await get().syncFriends(myUserId, { force: true });
      set({ isLoading: false });
      return { success: true, message: "Friend request sent!" };
    } catch (error) {
      reportError(error, { stage: "add-friend-by-username" });
      set({ error: "Failed to add friend.", isLoading: false });
      return { success: false, message: "An unexpected error occurred." };
    }
  },
  acceptFriendRequest: async (myUserId: string, targetUserId: string) => {
    set({ isLoading: true });
    try {
      await updateFriendshipStatus(myUserId, targetUserId, "accepted");
      await get().syncFriends(myUserId, { force: true });
      set({ isLoading: false });
    } catch (error) {
      reportError(error, { stage: "accept-friend-request" });
      set({ isLoading: false });
    }
  },
  declineFriendRequest: async (myUserId: string, targetUserId: string) => {
    set({ isLoading: true });
    try {
      await deleteFriendship(myUserId, targetUserId);
      await get().syncFriends(myUserId, { force: true });
      set({ isLoading: false });
    } catch (error) {
      reportError(error, { stage: "decline-friend-request" });
      set({ isLoading: false });
    }
  },
}));
