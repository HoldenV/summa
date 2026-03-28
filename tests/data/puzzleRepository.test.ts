import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

  it("creates unique ids for custom puzzles generated on the same date", () => {
    const first = generatePuzzle(4, "Medium");
    vi.advanceTimersByTime(1);
    const second = generatePuzzle(4, "Medium");

    expect(first.dailyDate).toBe("2026-03-28");
    expect(second.dailyDate).toBe("2026-03-28");
    expect(first.id).toMatch(/^puzzle-2026-03-28-4-medium-/);
    expect(second.id).toMatch(/^puzzle-2026-03-28-4-medium-/);
    expect(first.id).not.toBe(second.id);
  });
});
