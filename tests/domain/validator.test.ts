import { describe, expect, it } from "vitest";

import type { PuzzleDefinition } from "../../src/domain/puzzle/types";
import { samplePuzzle } from "../../src/domain/puzzle/samplePuzzle";
import { isMoveValid, validateCompletedBoard } from "../../src/domain/puzzle/validator";

const divisionPairPuzzle: PuzzleDefinition = {
  id: "division-pair-4x4",
  dailyDate: "2026-04-25",
  size: 4,
  difficulty: "Easy",
  cages: [
    {
      id: "A",
      target: 4,
      operator: "/",
      cells: [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
      ],
    },
    {
      id: "B",
      target: 7,
      operator: "+",
      cells: [
        { row: 0, col: 2 },
        { row: 0, col: 3 },
      ],
    },
    {
      id: "C",
      target: 5,
      operator: "+",
      cells: [
        { row: 1, col: 0 },
        { row: 1, col: 1 },
      ],
    },
    {
      id: "D",
      target: 5,
      operator: "+",
      cells: [
        { row: 1, col: 2 },
        { row: 1, col: 3 },
      ],
    },
    {
      id: "E",
      target: 1,
      operator: "-",
      cells: [
        { row: 2, col: 0 },
        { row: 2, col: 1 },
      ],
    },
    {
      id: "F",
      target: 4,
      operator: "/",
      cells: [
        { row: 2, col: 2 },
        { row: 2, col: 3 },
      ],
    },
    {
      id: "G",
      target: 3,
      operator: "-",
      cells: [
        { row: 3, col: 0 },
        { row: 3, col: 1 },
      ],
    },
    {
      id: "H",
      target: 5,
      operator: "+",
      cells: [
        { row: 3, col: 2 },
        { row: 3, col: 3 },
      ],
    },
  ],
  solution: [
    [1, 4, 2, 3],
    [2, 3, 4, 1],
    [3, 2, 1, 4],
    [4, 1, 3, 2],
  ],
};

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

  it("rejects values that cannot satisfy a partial division cage", () => {
    const grid = Array.from({ length: divisionPairPuzzle.size }, () =>
      Array.from({ length: divisionPairPuzzle.size }, () => 0),
    );

    expect(isMoveValid(divisionPairPuzzle, grid, 0, 0, 3)).toBe(false);
    expect(isMoveValid(divisionPairPuzzle, grid, 0, 0, 4)).toBe(true);
  });
});
