import { describe, expect, it } from "vitest";

import { generatePuzzle } from "../../src/data/repositories/puzzleRepository";
import { solveForHint } from "../../src/domain/puzzle/hintEngine";
import { buildAutoNotes } from "../../src/domain/puzzle/logicalSolver";
import { samplePuzzle } from "../../src/domain/puzzle/samplePuzzle";
import type { HintExplanation, PuzzleDefinition } from "../../src/domain/puzzle/types";
import { isMoveValid, validateCompletedBoard } from "../../src/domain/puzzle/validator";

function createEmptyGrid(size: number): number[][] {
  return Array.from({ length: size }, () => new Array(size).fill(0));
}

function expectHintMatchesDisplayedState(
  puzzle: PuzzleDefinition,
  grid: number[][],
  hint: HintExplanation,
): void {
  expect(hint.targetCell).toBeDefined();
  expect(hint.value).toBeDefined();

  const targetCell = hint.targetCell!;
  const value = hint.value!;
  const notes = buildAutoNotes(puzzle, grid);
  const displayedCandidates = notes[targetCell.row][targetCell.col];

  expect(displayedCandidates).toContain(value);
  expect(isMoveValid(puzzle, grid, targetCell.row, targetCell.col, value)).toBe(true);
  expect(hint.relevantCells).toEqual(expect.arrayContaining([targetCell]));

  if (hint.technique === "NakedSingle") {
    expect(displayedCandidates).toEqual([value]);
  }
}

function hasVisibleLineBlockerForHintValue(grid: number[][], hint: HintExplanation): boolean {
  if (hint.value === undefined) {
    return false;
  }

  const value = hint.value;

  for (const cell of hint.relevantCells) {
    if (grid[cell.row][cell.col] !== 0) {
      continue;
    }

    if (grid[cell.row].includes(value)) {
      return true;
    }

    if (grid.some((rowValues) => rowValues[cell.col] === value)) {
      return true;
    }
  }

  return false;
}

function solveWithHints(puzzle: PuzzleDefinition): HintExplanation["technique"][] {
  const grid = createEmptyGrid(puzzle.size);
  const seenTechniques: HintExplanation["technique"][] = [];

  for (let step = 0; step < puzzle.size * puzzle.size; step += 1) {
    const hint = solveForHint(puzzle, grid);
    seenTechniques.push(hint.technique);
    expect(hint.technique).not.toBe("RecoverBoard");
    expect(hint.technique).not.toBe("LogicReview");
    expect(hint.technique).not.toBe("Fallback");

    expectHintMatchesDisplayedState(puzzle, grid, hint);

    const targetCell = hint.targetCell!;
    grid[targetCell.row][targetCell.col] = hint.value!;
  }

  expect(validateCompletedBoard(puzzle, grid)).toBe(true);
  return seenTechniques;
}

describe("logical solver", () => {
  it("keeps auto notes compatible with every direct logical hint", () => {
    const puzzles = [
      samplePuzzle,
      generatePuzzle(4, "Medium", "2026-03-28"),
      generatePuzzle(4, "Medium", "2026-04-09"),
      generatePuzzle(4, "Hard", "2026-03-28", "A1B2"),
      generatePuzzle(4, "Expert", "2026-04-01", "M7Q4"),
    ];

    for (const puzzle of puzzles) {
      solveWithHints(puzzle);
    }
  });

  it("only emits cage-constraint hints when visible board blockers support the value", () => {
    const candidatePuzzles = [
      samplePuzzle,
      ...["2026-03-28", "2026-04-01", "2026-04-09", "2026-04-15"].flatMap((dailyDate) => [
        generatePuzzle(4, "Medium", dailyDate),
        generatePuzzle(4, "Hard", dailyDate),
        generatePuzzle(4, "Expert", dailyDate),
      ]),
      generatePuzzle(4, "Hard", "2026-03-28", "A1B2"),
      generatePuzzle(4, "Expert", "2026-04-01", "M7Q4"),
      generatePuzzle(4, "Expert", "2026-04-12", "Z9X8"),
    ];

    let foundCageConstraint = false;

    for (const puzzle of candidatePuzzles) {
      const grid = createEmptyGrid(puzzle.size);

      for (let step = 0; step < puzzle.size * puzzle.size; step += 1) {
        const hint = solveForHint(puzzle, grid);
        expect(hint.technique).not.toBe("RecoverBoard");
        expect(hint.technique).not.toBe("LogicReview");
        expect(hint.technique).not.toBe("Fallback");
        expectHintMatchesDisplayedState(puzzle, grid, hint);

        if (hint.technique === "CageConstraint") {
          const targetCell = hint.targetCell!;
          const notes = buildAutoNotes(puzzle, grid);
          expect(notes[targetCell.row][targetCell.col].length).toBeGreaterThan(1);
          expect(hasVisibleLineBlockerForHintValue(grid, hint)).toBe(true);
          foundCageConstraint = true;
          break;
        }

        const targetCell = hint.targetCell!;
        grid[targetCell.row][targetCell.col] = hint.value!;
      }

      if (foundCageConstraint) {
        break;
      }
    }

    expect(foundCageConstraint).toBe(true);
  });
});
