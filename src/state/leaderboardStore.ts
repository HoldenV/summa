import { create } from "zustand";

import type { PuzzleDifficulty } from "../domain/puzzle/types";
import { reportError } from "../data/observability/errorReporter";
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
  currentDifficulty: PuzzleDifficulty;
  currentDailyDate: string | null;
  refreshLeaderboards: (
    userId: string,
    friendIds: string[],
    size: number,
    difficulty: PuzzleDifficulty,
    dailyDate: string,
  ) => Promise<void>;
  ensureFresh: (
    userId: string,
    friendIds: string[],
    size: number,
    difficulty: PuzzleDifficulty,
    dailyDate: string,
  ) => Promise<void>;
}

export const useLeaderboardStore = create<LeaderboardStoreState>((set, get) => ({
  dailyGlobal: [],
  dailyFriends: [],
  lastRefreshedAt: null,
  isRefreshing: false,
  currentSize: 4,
  currentDifficulty: "Medium",
  currentDailyDate: null,
  refreshLeaderboards: async (userId, friendIds, size, difficulty, dailyDate) => {
    set({ isRefreshing: true });

    try {
      const [global, friends] = await Promise.all([
        fetchLeaderboard(size, difficulty, dailyDate),
        friendIds.length > 0
          ? fetchFriendLeaderboard(userId, friendIds, size, difficulty, dailyDate)
          : Promise.resolve([]),
      ]);

      set({
        dailyGlobal: global,
        dailyFriends: friends,
        lastRefreshedAt: Date.now(),
        currentSize: size,
        currentDifficulty: difficulty,
        currentDailyDate: dailyDate,
      });
    } catch (error) {
      reportError(error, { stage: "refresh-leaderboards", dailyDate, size, difficulty });
    } finally {
      set({ isRefreshing: false });
    }
  },
  ensureFresh: async (userId, friendIds, size, difficulty, dailyDate) => {
    const state = get();
    const lastRefreshedAt = state.lastRefreshedAt ?? 0;
    const sizeChanged = state.currentSize !== size;
    const difficultyChanged = state.currentDifficulty !== difficulty;
    const dailyDateChanged = state.currentDailyDate !== dailyDate;
    const isStale = Date.now() - lastRefreshedAt > 5 * 60 * 1000;

    if (
      isStale ||
      sizeChanged ||
      difficultyChanged ||
      dailyDateChanged ||
      state.dailyGlobal.length === 0
    ) {
      await state.refreshLeaderboards(userId, friendIds, size, difficulty, dailyDate);
    }
  },
}));
