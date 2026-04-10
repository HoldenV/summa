import { describe, expect, it } from "vitest";

import { buildPuzzleCode, parsePuzzleCode } from "../../src/domain/puzzle/puzzleCode";
import type { PuzzleDefinition } from "../../src/domain/puzzle/types";

describe("puzzle code helpers", () => {
  it("builds and parses a compact daily puzzle code", () => {
    const code = buildPuzzleCode({
      id: "puzzle-2026-03-28-4-medium",
      dailyDate: "2026-03-28",
      size: 4,
      difficulty: "Medium",
      cages: [],
      solution: [],
    } as PuzzleDefinition);

    expect(code).toMatch(/^D[A-Z0-9]{5}$/);
    expect(parsePuzzleCode(code)).toEqual({
      mode: "daily",
      size: 4,
      difficulty: "Medium",
      dailyDate: "2026-03-28",
    });
  });

  it("builds and parses a compact shared custom puzzle code", () => {
    const code = buildPuzzleCode({
      id: "puzzle-custom-5-hard-A1B2",
      dailyDate: "2026-03-28",
      size: 5,
      difficulty: "Hard",
      cages: [],
      solution: [],
    } as PuzzleDefinition);

    expect(code).toBe("5HA1B2");
    expect(parsePuzzleCode(code)).toEqual({
      mode: "custom",
      size: 5,
      difficulty: "Hard",
      seed: "A1B2",
    });
  });

  it("still parses the legacy long-form codes", () => {
    expect(parsePuzzleCode("C-5-H-20260328-SHARE-ABC123")).toEqual({
      mode: "custom",
      size: 5,
      difficulty: "Hard",
      dailyDate: "2026-03-28",
      seed: "share-abc123",
    });
  });
});
