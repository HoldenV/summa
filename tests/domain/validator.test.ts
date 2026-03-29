import { describe, expect, it } from "vitest";

import { samplePuzzle } from "../../src/domain/puzzle/samplePuzzle";
import { isMoveValid, validateCompletedBoard } from "../../src/domain/puzzle/validator";

describe("puzzle validator", () => {
  it("accepts valid board completion", () => {
    expect(validateCompletedBoard(samplePuzzle, samplePuzzle.solution)).toBe(true);
  });

  it("rejects duplicate value in row", () => {
    const grid = samplePuzzle.solution.map((row) => [...row]);
    grid[0][1] = grid[0][0];

    expect(validateCompletedBoard(samplePuzzle, grid)).toBe(false);
  });

  it("rejects invalid move by row uniqueness", () => {
    const grid = Array.from({ length: samplePuzzle.size }, () =>
      Array.from({ length: samplePuzzle.size }, () => 0),
    );

    grid[0][0] = 1;
    expect(isMoveValid(samplePuzzle, grid, 0, 1, 1)).toBe(false);
  });
});
