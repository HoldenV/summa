import { describe, expect, it } from "vitest";

import {
  attemptDocId,
  friendLeaderboardDocId,
  friendshipDocId,
} from "../../src/data/firebase/contracts";

describe("firestore contract helpers", () => {
  it("builds deterministic attempt document ids", () => {
    expect(attemptDocId("user-1", "puzzle-2026-03-27-4-medium")).toBe(
      "user-1__puzzle-2026-03-27-4-medium",
    );
  });

  it("builds ordered friendship document ids", () => {
    expect(friendshipDocId("zeta", "alpha")).toBe("alpha__zeta");
  });

  it("builds friend leaderboard document ids", () => {
    expect(friendLeaderboardDocId("u1", "2026-03-27")).toBe("u1__2026-03-27");
  });
});
