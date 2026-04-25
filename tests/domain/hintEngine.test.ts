import { describe, expect, it } from "vitest";

import { solveForHint } from "../../src/domain/puzzle/hintEngine";
import { canSolveLogically } from "../../src/domain/puzzle/logicalSolver";
import { samplePuzzle } from "../../src/domain/puzzle/samplePuzzle";
import type { PuzzleDefinition } from "../../src/domain/puzzle/types";

const ambiguousPuzzle: PuzzleDefinition = {
  id: "ambiguous-4x4",
  dailyDate: "2026-03-28",
  size: 4,
  difficulty: "Medium",
  cages: [
    {
      id: "A",
      target: 10,
      operator: "+",
      cells: [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
        { row: 1, col: 0 },
        { row: 1, col: 1 },
      ],
    },
    {
      id: "B",
      target: 10,
      operator: "+",
      cells: [
        { row: 0, col: 2 },
        { row: 0, col: 3 },
        { row: 1, col: 2 },
        { row: 1, col: 3 },
      ],
    },
    {
      id: "C",
      target: 10,
      operator: "+",
      cells: [
        { row: 2, col: 0 },
        { row: 2, col: 1 },
        { row: 3, col: 0 },
        { row: 3, col: 1 },
      ],
    },
    {
      id: "D",
      target: 10,
      operator: "+",
      cells: [
        { row: 2, col: 2 },
        { row: 2, col: 3 },
        { row: 3, col: 2 },
        { row: 3, col: 3 },
      ],
    },
  ],
  solution: samplePuzzle.solution,
};

describe("hint engine", () => {
  it("flags mistakes before offering a placement hint", () => {
    const grid = samplePuzzle.solution.map((row) => [...row]);
    grid[0][0] = 4;

    const hint = solveForHint(samplePuzzle, grid);

    expect(hint.technique).toBe("RecoverBoard");
    expect(hint.relevantCells).toEqual([{ row: 0, col: 0 }]);
    expect(hint.value).toBeUndefined();
  });

  it("returns a direct placement when only one value fits", () => {
    const grid = samplePuzzle.solution.map((row) => [...row]);
    grid[3][3] = 0;

    const hint = solveForHint(samplePuzzle, grid);

    expect(hint.technique).toBe("NakedSingle");
    expect(hint.targetCell).toEqual({ row: 3, col: 3 });
    expect(hint.value).toBe(4);
  });

  it("uses an explicit fallback reveal when the logical engine cannot trace a real step", () => {
    const emptyGrid = Array.from({ length: ambiguousPuzzle.size }, () =>
      new Array(ambiguousPuzzle.size).fill(0),
    );

    expect(canSolveLogically(ambiguousPuzzle)).toBe(false);

    const hint = solveForHint(ambiguousPuzzle, emptyGrid);

    expect(hint.technique).toBe("Fallback");
    expect(hint.targetCell).toBeDefined();
    expect(hint.value).toBeDefined();
  });
});
