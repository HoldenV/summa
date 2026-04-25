import { describe, expect, it } from "vitest";

import { attemptDocId, scoreDocId } from "../../src/data/firebase/contracts";

describe("firestore contract helpers", () => {
  it("builds deterministic attempt document ids", () => {
    expect(attemptDocId("user-1", "puzzle-2026-03-27-4-medium")).toBe(
      "user-1__puzzle-2026-03-27-4-medium",
    );
  });

  it("builds deterministic score document ids", () => {
    expect(scoreDocId("u1", "puzzle-2026-03-27-4-medium")).toBe("u1__puzzle-2026-03-27-4-medium");
  });
});
