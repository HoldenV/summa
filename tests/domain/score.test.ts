import { describe, expect, it } from "vitest";

import { calculateScore } from "../../src/domain/scoring/score";

describe("score calculator", () => {
  it("returns non-negative totals", () => {
    const score = calculateScore(
      {
        elapsedSeconds: 10_000,
        hintsUsed: 30,
        aidsUsed: 30,
        mistakes: 30,
      },
      "Easy",
    );

    expect(score.total).toBeGreaterThanOrEqual(0);
  });

  it("awards higher score for faster completion", () => {
    const fast = calculateScore(
      {
        elapsedSeconds: 150,
        hintsUsed: 0,
        aidsUsed: 0,
        mistakes: 0,
      },
      "Medium",
    );

    const slow = calculateScore(
      {
        elapsedSeconds: 1200,
        hintsUsed: 0,
        aidsUsed: 0,
        mistakes: 0,
      },
      "Medium",
    );

    expect(fast.total).toBeGreaterThan(slow.total);
  });

  it("includes reset penalties in the breakdown and total", () => {
    const score = calculateScore(
      {
        elapsedSeconds: 150,
        hintsUsed: 0,
        aidsUsed: 0,
        mistakes: 0,
        resetsUsed: 2,
      },
      "Medium",
    );

    expect(score.resetPenalty).toBe(40);
    expect(score.total).toBe(289);
  });
});
