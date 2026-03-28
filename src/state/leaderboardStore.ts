import { create } from "zustand";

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
  refreshLeaderboards: () => Promise<void>;
  ensureFresh: () => Promise<void>;
}

async function fetchMockLeaderboardData(): Promise<{
  global: LeaderboardEntry[];
  friends: LeaderboardEntry[];
}> {
  await new Promise((resolve) => setTimeout(resolve, 100));
  return {
    global: [
      { userId: "u1", displayName: "Ari", score: 980, rank: 1 },
      { userId: "u2", displayName: "Sage", score: 930, rank: 2 },
      { userId: "u3", displayName: "Mina", score: 905, rank: 3 },
    ],
    friends: [
      { userId: "f1", displayName: "River", score: 890, rank: 1 },
      { userId: "f2", displayName: "Kai", score: 860, rank: 2 },
      { userId: "f3", displayName: "You", score: 840, rank: 3 },
    ],
  };
}

export const useLeaderboardStore = create<LeaderboardStoreState>((set) => ({
  dailyGlobal: [],
  dailyFriends: [],
  lastRefreshedAt: null,
  isRefreshing: false,
  refreshLeaderboards: async () => {
    set({ isRefreshing: true });

    const { global, friends } = await fetchMockLeaderboardData();

    set({
      dailyGlobal: global,
      dailyFriends: friends,
      isRefreshing: false,
      lastRefreshedAt: Date.now(),
    });
  },
  ensureFresh: async () => {
    const state = useLeaderboardStore.getState();
    const lastRefreshedAt = state.lastRefreshedAt ?? 0;
    const isStale = Date.now() - lastRefreshedAt > 5 * 60 * 1000;

    if (isStale || state.dailyGlobal.length === 0) {
      await state.refreshLeaderboards();
    }
  },
}));
