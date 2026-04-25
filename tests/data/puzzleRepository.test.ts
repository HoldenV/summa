import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { canSolveLogically, countPuzzleSolutions } from "../../src/domain/puzzle/logicalSolver";
import { generatePuzzle } from "../../src/data/repositories/puzzleRepository";

describe("puzzle repository", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-28T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("uses a stable id for daily puzzles", () => {
    const puzzle = generatePuzzle(4, "Medium", "2026-03-28");

    expect(puzzle.id).toBe("puzzle-2026-03-28-4-medium");
    expect(puzzle.dailyDate).toBe("2026-03-28");
  });

  it("generates the same daily puzzle for every caller on the same date", () => {
    const first = generatePuzzle(4, "Medium", "2026-03-28");
    const second = generatePuzzle(4, "Medium", "2026-03-28");

    expect(second).toEqual(first);
  });

  it("builds daily puzzles with a unique solution that the logical solver can finish", () => {
    const puzzles = [
      generatePuzzle(4, "Medium", "2026-03-28"),
      generatePuzzle(4, "Hard", "2026-04-01"),
      generatePuzzle(4, "Expert", "2026-04-09"),
    ];

    for (const puzzle of puzzles) {
      expect(countPuzzleSolutions(puzzle, 2)).toBe(1);
      expect(canSolveLogically(puzzle)).toBe(true);
    }
  });

  it("creates compact ids for new custom puzzles", () => {
    const first = generatePuzzle(4, "Medium");
    vi.advanceTimersByTime(1);
    const second = generatePuzzle(4, "Medium");

    expect(first.dailyDate).toBe("2026-03-28");
    expect(second.dailyDate).toBe("2026-03-28");
    expect(first.id).toMatch(/^puzzle-custom-4-medium-[A-Z0-9]{4}$/);
    expect(second.id).toMatch(/^puzzle-custom-4-medium-[A-Z0-9]{4}$/);
    expect(first.id).not.toBe(second.id);
  });

  it("recreates the same shared custom puzzle from the same short seed", () => {
    const first = generatePuzzle(4, "Hard", "2026-03-28", "A1B2");
    const second = generatePuzzle(4, "Hard", "2026-04-02", "A1B2");

    expect(second.id).toBe(first.id);
    expect(second.solution).toEqual(first.solution);
    expect(second.cages).toEqual(first.cages);
    expect(first.id).toBe("puzzle-custom-4-hard-A1B2");
  });
});
