import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = new Map<string, string>();

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(async (key: string) => storage.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      storage.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      storage.delete(key);
    }),
  },
}));

import { loadSession, saveSession } from "../../src/data/cache/sessionCache";

describe("session cache", () => {
  beforeEach(() => {
    storage.clear();
  });

  it("round-trips puzzle and note state", async () => {
    const session = {
      puzzle: {
        id: "puzzle-2026-03-28-4-medium",
        dailyDate: "2026-03-28",
        size: 4,
        difficulty: "Medium" as const,
        cages: [],
        solution: [
          [1, 2, 3, 4],
          [2, 3, 4, 1],
          [3, 4, 1, 2],
          [4, 1, 2, 3],
        ],
      },
      grid: [
        [1, 0, 0, 4],
        [0, 3, 0, 0],
        [0, 0, 1, 0],
        [4, 0, 0, 3],
      ],
      notes: [
        [[], [2], [3], []],
        [[1], [], [4], [1, 2]],
        [[2, 3], [4], [], [2]],
        [[], [1, 2], [2], []],
      ],
      struckNotes: [
        [[], [], [3], []],
        [[], [], [], [2]],
        [[3], [], [], []],
        [[], [1], [], []],
      ],
      elapsedSeconds: 321,
      hintsUsed: 1,
      aidsUsed: 2,
      mistakes: 3,
      resetsUsed: 1,
      recoveriesUsed: 0,
    };

    await saveSession(session);

    await expect(loadSession()).resolves.toEqual(session);
  });
});
