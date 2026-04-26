import type { HintExplanation, PuzzleCellPosition, PuzzleDefinition } from "./types";
import { buildAutoNotes, findNextLogicalPlacementHint } from "./logicalSolver";
import { getCageForCell } from "./validator";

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

function buildFallbackHint(puzzle: PuzzleDefinition, grid: number[][]): HintExplanation {
  const notes = buildAutoNotes(puzzle, grid);
  let targetCell: PuzzleCellPosition | null = null;
  let bestCandidateCount = Number.POSITIVE_INFINITY;

  for (let row = 0; row < puzzle.size; row += 1) {
    for (let col = 0; col < puzzle.size; col += 1) {
      if (grid[row][col] !== 0) {
        continue;
      }

      const candidateCount = notes[row][col].length || puzzle.size + 1;
      if (candidateCount < bestCandidateCount) {
        bestCandidateCount = candidateCount;
        targetCell = { row, col };
      }
    }
  }

  const fallbackCell = targetCell ?? { row: 0, col: 0 };
  const fallbackValue = puzzle.solution[fallbackCell.row][fallbackCell.col];
  const cage = getCageForCell(puzzle, fallbackCell.row, fallbackCell.col);

  return {
    technique: "Fallback",
    description: `There was a problem providing a fully explainable logical hint right now, so this is a fallback reveal: cell (${fallbackCell.col + 1}, ${puzzle.size - fallbackCell.row}) is ${fallbackValue}.`,
    targetCell: fallbackCell,
    relevantCells: cage?.cells ?? [fallbackCell],
    value: fallbackValue,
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

  return findNextLogicalPlacementHint(puzzle, grid) ?? buildFallbackHint(puzzle, grid);
}
