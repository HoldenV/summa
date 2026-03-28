import { create } from "zustand";
import {
  loadFriendships,
  createFriendship,
  findUserIdByFriendCode,
} from "../data/firebase/friendRepository";
import type { FriendRelationship } from "../domain/friends/types";
import { reportError } from "../data/observability/errorReporter";

interface FriendStoreState {
  relationships: FriendRelationship[];
  isLoading: boolean;
  error: string | null;
  syncFriends: (userId: string) => Promise<void>;
  addFriendByCode: (
    myUserId: string,
    code: string,
  ) => Promise<{ success: boolean; message: string }>;
  acceptFriend: (id: string) => void;
}

export const useFriendStore = create<FriendStoreState>((set) => ({
  relationships: [],
  isLoading: false,
  error: null,
  syncFriends: async (userId: string) => {
    set({ isLoading: true, error: null });
    try {
      const friendships = await loadFriendships(userId);
      set({ relationships: friendships, isLoading: false });
    } catch (error) {
      reportError(error, { stage: "sync-friends" });
      set({ error: "Failed to load friends.", isLoading: false });
    }
  },
  addFriendByCode: async (myUserId: string, code: string) => {
    set({ isLoading: true, error: null });
    try {
      const targetUserId = await findUserIdByFriendCode(code);
      if (!targetUserId) {
        set({ isLoading: false });
        return { success: false, message: "Friend code not found." };
      }

      if (targetUserId === myUserId) {
        set({ isLoading: false });
        return { success: false, message: "You cannot add yourself." };
      }

      await createFriendship(myUserId, targetUserId);
      const friendships = await loadFriendships(myUserId);
      set({ relationships: friendships, isLoading: false });
      return { success: true, message: "Friend added!" };
    } catch (error) {
      reportError(error, { stage: "add-friend-by-code" });
      set({ error: "Failed to add friend.", isLoading: false });
      return { success: false, message: "An unexpected error occurred." };
    }
  },
  acceptFriend: (id: string) => {
    set((state: FriendStoreState) => ({
      relationships: state.relationships.map((friend: FriendRelationship) =>
        friend.id === id ? { ...friend, status: "accepted" } : friend,
      ),
    }));
  },
}));
