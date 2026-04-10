import { describe, expect, it } from "vitest";

import {
  calculateAverageScore,
  calculateAverageTimeSeconds,
  calculateBestStreak,
  calculateCurrentStreak,
  createEmptyUserStats,
  inferPuzzleModeFromId,
  mergeResultIntoUserStats,
} from "../../src/domain/account/stats";

describe("account stats helpers", () => {
  it("infers puzzle mode from the puzzle id shape", () => {
    expect(inferPuzzleModeFromId("puzzle-2026-03-28-4-medium")).toBe("daily");
    expect(inferPuzzleModeFromId("puzzle-2026-03-28-4-medium-abc123-z9x8y7")).toBe("custom");
  });

  it("aggregates totals and recent results", () => {
    const stats = mergeResultIntoUserStats(createEmptyUserStats(), {
      puzzleId: "puzzle-2026-03-28-4-medium",
      dailyDate: "2026-03-28",
      size: 4,
      difficulty: "Medium",
      mode: "daily",
      score: 320,
      elapsedSeconds: 180,
      mistakes: 1,
      hintsUsed: 0,
      aidsUsed: 1,
      resetsUsed: 0,
      recoveriesUsed: 0,
      completedAt: 100,
    });

    expect(stats.totalCompleted).toBe(1);
    expect(stats.totalScore).toBe(320);
    expect(stats.highestScore).toBe(320);
    expect(stats.playedDates).toEqual(["2026-03-28"]);
    expect(stats.recentResults).toHaveLength(1);
    expect(calculateAverageScore(stats)).toBe(320);
    expect(calculateAverageTimeSeconds(stats)).toBe(180);
  });

  it("replaces an existing puzzle result without double-counting", () => {
    const initial = mergeResultIntoUserStats(createEmptyUserStats(), {
      puzzleId: "puzzle-2026-03-28-4-medium",
      dailyDate: "2026-03-28",
      size: 4,
      difficulty: "Medium",
      mode: "daily",
      score: 280,
      elapsedSeconds: 220,
      mistakes: 3,
      hintsUsed: 1,
      aidsUsed: 0,
      resetsUsed: 0,
      recoveriesUsed: 0,
      completedAt: 100,
    });

    const upgraded = mergeResultIntoUserStats(initial, {
      puzzleId: "puzzle-2026-03-28-4-medium",
      dailyDate: "2026-03-28",
      size: 4,
      difficulty: "Medium",
      mode: "daily",
      score: 340,
      elapsedSeconds: 190,
      mistakes: 1,
      hintsUsed: 0,
      aidsUsed: 0,
      resetsUsed: 0,
      recoveriesUsed: 0,
      completedAt: 150,
    });

    expect(upgraded.totalCompleted).toBe(1);
    expect(upgraded.totalScore).toBe(340);
    expect(upgraded.totalMistakes).toBe(1);
    expect(upgraded.recentResults[0]?.score).toBe(340);
  });

  it("calculates current and best streaks from unique played dates", () => {
    const playedDates = ["2026-03-24", "2026-03-25", "2026-03-27", "2026-03-28", "2026-03-29"];

    expect(calculateBestStreak(playedDates)).toBe(3);
    expect(calculateCurrentStreak(playedDates, "2026-03-29")).toBe(3);
    expect(calculateCurrentStreak(playedDates, "2026-03-30")).toBe(3);
    expect(calculateCurrentStreak(playedDates, "2026-04-02")).toBe(0);
  });
});
