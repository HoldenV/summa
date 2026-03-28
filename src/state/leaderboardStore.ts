import { create } from "zustand";

import type { KenKenDifficulty } from "../domain/kenken/types";
import { fetchLeaderboard, fetchFriendLeaderboard } from "../data/firebase/scoreRepository";

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  score: number;
  rank: number;
}

interface LeaderboardStoreState {
  dailyGlobal: LeaderboardEntry[];
  dailyFriends: LeaderboardEntry[];
  lastRefreshedAt: number | null;
  isRefreshing: boolean;
  currentSize: number;
  currentDifficulty: KenKenDifficulty;
  refreshLeaderboards: (
    userId: string,
    friendIds: string[],
    size: number,
    difficulty: KenKenDifficulty,
  ) => Promise<void>;
  ensureFresh: (
    userId: string,
    friendIds: string[],
    size: number,
    difficulty: KenKenDifficulty,
  ) => Promise<void>;
}

export const useLeaderboardStore = create<LeaderboardStoreState>((set, get) => ({
  dailyGlobal: [],
  dailyFriends: [],
  lastRefreshedAt: null,
  isRefreshing: false,
  currentSize: 4,
  currentDifficulty: "Medium",
  refreshLeaderboards: async (userId, friendIds, size, difficulty) => {
    set({ isRefreshing: true });

    const [global, friends] = await Promise.all([
      fetchLeaderboard(size, difficulty),
      friendIds.length > 0
        ? fetchFriendLeaderboard(userId, friendIds, size, difficulty)
        : Promise.resolve([]),
    ]);

    set({
      dailyGlobal: global,
      dailyFriends: friends,
      isRefreshing: false,
      lastRefreshedAt: Date.now(),
      currentSize: size,
      currentDifficulty: difficulty,
    });
  },
  ensureFresh: async (userId, friendIds, size, difficulty) => {
    const state = get();
    const lastRefreshedAt = state.lastRefreshedAt ?? 0;
    const sizeChanged = state.currentSize !== size;
    const difficultyChanged = state.currentDifficulty !== difficulty;
    const isStale = Date.now() - lastRefreshedAt > 5 * 60 * 1000;

    if (isStale || sizeChanged || difficultyChanged || state.dailyGlobal.length === 0) {
      await state.refreshLeaderboards(userId, friendIds, size, difficulty);
    }
  },
}));
