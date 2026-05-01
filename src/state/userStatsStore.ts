import { create } from "zustand";

import {
  createEmptyUserStats,
  mergeResultIntoUserStats,
  normalizeUserStats,
} from "../domain/account/stats";
import type { CompletedPuzzleRecord, UserStats } from "../domain/account/types";
import { loadUserStats, saveUserStats } from "../data/cache/userStatsCache";
import { loadUserStatsFromCloud } from "../data/repositories/userStatsRepository";
import { reportError } from "../data/observability/errorReporter";

interface UserStatsStoreState {
  activeUserId: string | null;
  stats: UserStats;
  isLoading: boolean;
  isRefreshing: boolean;
  hydrate: (userId: string | null) => Promise<void>;
  refreshFromCloud: (userId: string, optimisticResults?: CompletedPuzzleRecord[]) => Promise<void>;
  recordCompletedResult: (userId: string, result: CompletedPuzzleRecord) => Promise<void>;
  clear: () => void;
}

async function persistStats(userId: string | null, stats: UserStats): Promise<void> {
  if (!userId) {
    return;
  }

  await saveUserStats(userId, normalizeUserStats(stats));
}

function selectAuthoritativeStats(localStats: UserStats, cloudStats: UserStats): UserStats {
  const normalizedLocal = normalizeUserStats(localStats);
  const normalizedCloud = normalizeUserStats(cloudStats);

  const localLastCompletedAt = normalizedLocal.lastCompletedAt ?? 0;
  const cloudLastCompletedAt = normalizedCloud.lastCompletedAt ?? 0;

  if (localLastCompletedAt !== cloudLastCompletedAt) {
    return localLastCompletedAt > cloudLastCompletedAt ? normalizedLocal : normalizedCloud;
  }

  if (normalizedLocal.totalCompleted !== normalizedCloud.totalCompleted) {
    return normalizedLocal.totalCompleted > normalizedCloud.totalCompleted
      ? normalizedLocal
      : normalizedCloud;
  }

  if (normalizedLocal.totalScore !== normalizedCloud.totalScore) {
    return normalizedLocal.totalScore > normalizedCloud.totalScore
      ? normalizedLocal
      : normalizedCloud;
  }

  return normalizedCloud;
}

export const useUserStatsStore = create<UserStatsStoreState>((set, get) => ({
  activeUserId: null,
  stats: createEmptyUserStats(),
  isLoading: false,
  isRefreshing: false,

  hydrate: async (userId) => {
    if (!userId) {
      set({
        activeUserId: null,
        stats: createEmptyUserStats(),
        isLoading: false,
        isRefreshing: false,
      });
      return;
    }

    set({ isLoading: true, activeUserId: userId });

    try {
      const cachedStats = await loadUserStats(userId);
      set({
        activeUserId: userId,
        stats: normalizeUserStats(cachedStats),
        isLoading: false,
      });
    } catch (error) {
      reportError(error, { stage: "hydrate-user-stats", userId });
      set({
        activeUserId: userId,
        stats: createEmptyUserStats(),
        isLoading: false,
      });
    }
  },

  refreshFromCloud: async (userId, optimisticResults = []) => {
    set({ isRefreshing: true, activeUserId: userId });

    try {
      const state = get();
      const localStats =
        state.activeUserId === userId
          ? state.stats
          : normalizeUserStats(await loadUserStats(userId));
      const cloudStats = (await loadUserStatsFromCloud(userId)) ?? createEmptyUserStats();
      const authoritativeBase = selectAuthoritativeStats(localStats, cloudStats);
      const mergedStats = [...optimisticResults]
        .sort((left, right) => left.completedAt - right.completedAt)
        .reduce(
          (currentStats, result) => mergeResultIntoUserStats(currentStats, result),
          authoritativeBase,
        );

      set({
        activeUserId: userId,
        stats: mergedStats,
        isRefreshing: false,
      });
      await persistStats(userId, mergedStats);
    } catch (error) {
      reportError(error, { stage: "refresh-user-stats-from-cloud", userId });
      set({ isRefreshing: false });
    }
  },

  recordCompletedResult: async (userId, result) => {
    const state = get();
    const baseStats =
      state.activeUserId === userId ? state.stats : normalizeUserStats(await loadUserStats(userId));
    const nextStats = mergeResultIntoUserStats(baseStats, result);

    set({
      activeUserId: userId,
      stats: nextStats,
    });
    await persistStats(userId, nextStats);
  },

  clear: () => {
    set({
      activeUserId: null,
      stats: createEmptyUserStats(),
      isLoading: false,
      isRefreshing: false,
    });
  },
}));
