import { create } from "zustand";

import type { PuzzleDifficulty } from "../domain/puzzle/types";
import { reportError } from "../data/observability/errorReporter";
import { fetchLeaderboard, fetchFriendLeaderboard } from "../data/firebase/scoreRepository";

interface LeaderboardEntry {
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
  currentBoardKey: string | null;
  activeRequestKey: string | null;
  refreshLeaderboards: (
    userId: string,
    friendIds: string[],
    puzzleId: string,
    size: number,
    difficulty: PuzzleDifficulty,
    dailyDate: string,
  ) => Promise<void>;
  ensureFresh: (
    userId: string,
    friendIds: string[],
    puzzleId: string,
    size: number,
    difficulty: PuzzleDifficulty,
    dailyDate: string,
  ) => Promise<void>;
}

function normalizeFriendIds(friendIds: string[]): string[] {
  return [...new Set(friendIds)].sort((left, right) => left.localeCompare(right));
}

export function buildLeaderboardScopeKey(
  userId: string,
  friendIds: string[],
  puzzleId: string,
): string {
  return `${userId}__${puzzleId}__${normalizeFriendIds(friendIds).join(",")}`;
}

export const useLeaderboardStore = create<LeaderboardStoreState>((set, get) => ({
  dailyGlobal: [],
  dailyFriends: [],
  lastRefreshedAt: null,
  isRefreshing: false,
  currentBoardKey: null,
  activeRequestKey: null,
  refreshLeaderboards: async (userId, friendIds, puzzleId, size, difficulty, dailyDate) => {
    const normalizedFriendIds = normalizeFriendIds(friendIds);
    const requestKey = buildLeaderboardScopeKey(userId, normalizedFriendIds, puzzleId);

    if (get().activeRequestKey === requestKey) {
      return;
    }

    set({ isRefreshing: true, activeRequestKey: requestKey });

    try {
      const [global, friends] = await Promise.all([
        fetchLeaderboard(puzzleId, 20, userId),
        fetchFriendLeaderboard(userId, normalizedFriendIds, puzzleId),
      ]);

      if (get().activeRequestKey !== requestKey) {
        return;
      }

      set({
        dailyGlobal: global,
        dailyFriends: friends,
        lastRefreshedAt: Date.now(),
        currentBoardKey: requestKey,
      });
    } catch (error) {
      reportError(error, {
        stage: "refresh-leaderboards",
        dailyDate,
        difficulty,
        puzzleId,
        size,
      });
    } finally {
      if (get().activeRequestKey === requestKey) {
        set({ isRefreshing: false, activeRequestKey: null });
      }
    }
  },
  ensureFresh: async (userId, friendIds, puzzleId, size, difficulty, dailyDate) => {
    const state = get();
    const lastRefreshedAt = state.lastRefreshedAt ?? 0;
    const isStale = Date.now() - lastRefreshedAt > 5 * 60 * 1000;
    const requestKey = buildLeaderboardScopeKey(userId, friendIds, puzzleId);
    const boardChanged = state.currentBoardKey !== requestKey;

    if (state.activeRequestKey === requestKey) {
      return;
    }

    if (isStale || boardChanged) {
      await state.refreshLeaderboards(userId, friendIds, puzzleId, size, difficulty, dailyDate);
    }
  },
}));
