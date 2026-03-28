import { describe, expect, it } from "vitest";

import { sampleKenKenPuzzle } from "../../src/domain/kenken/samplePuzzle";
import { isMoveValid, validateCompletedBoard } from "../../src/domain/kenken/validator";

describe("kenken validator", () => {
  it("accepts valid board completion", () => {
    expect(validateCompletedBoard(sampleKenKenPuzzle, sampleKenKenPuzzle.solution)).toBe(true);
  });

  it("rejects duplicate value in row", () => {
    const grid = sampleKenKenPuzzle.solution.map((row) => [...row]);
    grid[0][1] = grid[0][0];

    expect(validateCompletedBoard(sampleKenKenPuzzle, grid)).toBe(false);
  });

  it("rejects invalid move by row uniqueness", () => {
    const grid = Array.from({ length: sampleKenKenPuzzle.size }, () =>
      Array.from({ length: sampleKenKenPuzzle.size }, () => 0),
    );

    grid[0][0] = 1;
    expect(isMoveValid(sampleKenKenPuzzle, grid, 0, 1, 1)).toBe(false);
  });
});
