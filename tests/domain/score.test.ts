import { describe, expect, it } from "vitest";

import { buildScoreReceipt } from "../../src/domain/scoring/score";
import type { PuzzleAttemptMetrics } from "../../src/domain/puzzle/types";

function buildMetrics(elapsedSeconds: number): PuzzleAttemptMetrics {
  return {
    elapsedSeconds,
    hintsUsed: 0,
    aidsUsed: 0,
    mistakes: 0,
    resetsUsed: 0,
    recoveriesUsed: 0,
  };
}

describe("score throughput pacing", () => {
  it("awards a larger speed bonus for faster solves", () => {
    const slower = buildScoreReceipt("puzzle-slow", "Medium", 4, buildMetrics(300));
    const faster = buildScoreReceipt("puzzle-fast", "Medium", 4, buildMetrics(60));

    expect(faster.breakdown.timeBonus).toBeGreaterThan(slower.breakdown.timeBonus);
    expect(faster.totalScore).toBeGreaterThan(slower.totalScore);
  });

  it("does not apply time penalties for slow completion times", () => {
    const verySlow = buildScoreReceipt("puzzle-very-slow", "Medium", 4, buildMetrics(3600));

    expect(verySlow.breakdown.timePenalty).toBe(0);
    expect(verySlow.breakdown.timeBonus).toBeGreaterThanOrEqual(0);
  });

  it("awards more speed bonus when more cells are filled in the same time", () => {
    const fourByFour = buildScoreReceipt("puzzle-4x4", "Medium", 4, buildMetrics(180));
    const sixBySix = buildScoreReceipt("puzzle-6x6", "Medium", 6, buildMetrics(180));

    expect(sixBySix.breakdown.timeBonus).toBeGreaterThan(fourByFour.breakdown.timeBonus);
  });
});
