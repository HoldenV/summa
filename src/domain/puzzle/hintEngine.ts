import type { HintExplanation, PuzzleCellPosition, PuzzleDefinition } from "./types";
import { buildLogicalReviewHint, findNextLogicalPlacementHint } from "./logicalSolver";

function findMistakes(puzzle: PuzzleDefinition, grid: number[][]): PuzzleCellPosition[] {
  const mistakes: PuzzleCellPosition[] = [];

  for (let row = 0; row < puzzle.size; row += 1) {
    for (let col = 0; col < puzzle.size; col += 1) {
      if (grid[row][col] !== 0 && grid[row][col] !== puzzle.solution[row][col]) {
        mistakes.push({ row, col });
      }
    }
  }

  return mistakes;
}

function isBoardComplete(grid: number[][]): boolean {
  return grid.every((row) => row.every((value) => value > 0));
}

function buildSolvedHint(): HintExplanation {
  return {
    technique: "NakedSingle",
    description: "The board is complete! Great job.",
    relevantCells: [],
  };
}

export function solveForHint(puzzle: PuzzleDefinition, grid: number[][]): HintExplanation {
  const mistakes = findMistakes(puzzle, grid);
  if (mistakes.length > 0) {
    return {
      technique: "RecoverBoard",
      description:
        "It looks like there are mistakes on the board. Recover the board first so the next hint can stay purely logical.",
      relevantCells: mistakes,
    };
  }

  if (isBoardComplete(grid)) {
    return buildSolvedHint();
  }

  return findNextLogicalPlacementHint(puzzle, grid) ?? buildLogicalReviewHint(puzzle, grid);
}
