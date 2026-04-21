import { describe, expect, it } from "vitest";

import {
  buildBestScoresByUser,
  buildRankedLeaderboardEntries,
  type ScoreEntry,
} from "../../src/data/firebase/scoreRepository";

function buildEntry(overrides: Partial<ScoreEntry>): ScoreEntry {
  return {
    userId: "u1",
    displayName: "Solver One",
    puzzleId: "puzzle-2026-03-28-4-medium",
    dailyDate: "2026-03-28",
    size: 4,
    difficulty: "Medium",
    mode: "daily",
    score: 100,
    elapsedSeconds: 120,
    mistakes: 0,
    hintsUsed: 0,
    aidsUsed: 0,
    resetsUsed: 0,
    recoveriesUsed: 0,
    completedAt: 1,
    ...overrides,
  };
}

describe("score repository leaderboard ranking", () => {
  it("keeps only the best result per user", () => {
    const ranked = buildRankedLeaderboardEntries([
      buildEntry({ userId: "u1", score: 250, elapsedSeconds: 150, completedAt: 3 }),
      buildEntry({ userId: "u1", score: 300, elapsedSeconds: 180, completedAt: 4 }),
      buildEntry({ userId: "u2", displayName: "Solver Two", score: 275, elapsedSeconds: 140 }),
    ]);

    expect(ranked).toEqual([
      {
        userId: "u1",
        displayName: "Solver One",
        score: 300,
        elapsedSeconds: 180,
        rank: 1,
      },
      {
        userId: "u2",
        displayName: "Solver Two",
        score: 275,
        elapsedSeconds: 140,
        rank: 2,
      },
    ]);
  });

  it("breaks score ties by faster solve time", () => {
    const ranked = buildRankedLeaderboardEntries([
      buildEntry({ userId: "u1", score: 300, elapsedSeconds: 145 }),
      buildEntry({ userId: "u2", displayName: "Solver Two", score: 300, elapsedSeconds: 132 }),
    ]);

    expect(ranked[0]).toMatchObject({ userId: "u2", rank: 1 });
    expect(ranked[1]).toMatchObject({ userId: "u1", rank: 2 });
  });

  it("builds a best-score map for friend daily summaries", () => {
    const bestScores = buildBestScoresByUser([
      buildEntry({ userId: "u1", score: 260, elapsedSeconds: 160 }),
      buildEntry({ userId: "u1", score: 320, elapsedSeconds: 170 }),
      buildEntry({ userId: "u2", displayName: "Solver Two", score: 295, elapsedSeconds: 150 }),
    ]);

    expect(bestScores).toEqual({
      u1: 320,
      u2: 295,
    });
  });

  it("keeps focused user visible when outside the top slice", () => {
    const ranked = buildRankedLeaderboardEntries(
      [
        buildEntry({ userId: "u1", score: 500, elapsedSeconds: 120 }),
        buildEntry({ userId: "u2", displayName: "Solver Two", score: 420, elapsedSeconds: 130 }),
        buildEntry({ userId: "u3", displayName: "Solver Three", score: 410, elapsedSeconds: 140 }),
        buildEntry({ userId: "u4", displayName: "Solver Four", score: 260, elapsedSeconds: 160 }),
      ],
      3,
      "u4",
    );

    expect(ranked).toEqual([
      {
        userId: "u1",
        displayName: "Solver One",
        score: 500,
        elapsedSeconds: 120,
        rank: 1,
      },
      {
        userId: "u2",
        displayName: "Solver Two",
        score: 420,
        elapsedSeconds: 130,
        rank: 2,
      },
      {
        userId: "u4",
        displayName: "Solver Four",
        score: 260,
        elapsedSeconds: 160,
        rank: 4,
      },
    ]);
  });
});
