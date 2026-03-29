import { describe, expect, it } from "vitest";

import { syncAttempt } from "../../src/data/sync/attemptSyncService";
import type { ClientAttempt } from "../../src/domain/attempt/types";

function buildAttempt(elapsedSeconds: number): ClientAttempt {
  return {
    id: "a1",
    idempotencyKey: "u1__2026-03-27",
    userId: "u1",
    puzzleId: "daily-2026-03-27",
    dailyDate: "2026-03-27",
    score: 420,
    finalGrid: [
      [1, 2],
      [2, 1],
    ],
    metrics: {
      elapsedSeconds,
      hintsUsed: 0,
      aidsUsed: 0,
      mistakes: 0,
    },
    submittedAt: Date.now(),
    syncStatus: "pending",
    retryCount: 0,
  };
}

describe("attempt sync service", () => {
  it("syncs accepted attempt", async () => {
    const result = await syncAttempt(buildAttempt(120));
    expect(result.success).toBe(true);
  });

  it("increments retry count for rejected attempt", async () => {
    const result = await syncAttempt(buildAttempt(2));
    expect(result.success).toBe(false);
    expect(result.nextRetryCount).toBe(1);
  });
});
