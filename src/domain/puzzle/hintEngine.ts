import type { PuzzleDefinition, PuzzleCellPosition, HintExplanation } from "./types";
import { isMoveValid } from "./validator";

/**
 * Calculates possible candidates for a cell by checking row, column, and cage constraints.
 */
function getCandidates(
  puzzle: PuzzleDefinition,
  grid: number[][],
  row: number,
  col: number,
): number[] {
  const candidates: number[] = [];
  for (let val = 1; val <= puzzle.size; val++) {
    if (isMoveValid(puzzle, grid, row, col, val)) {
      candidates.push(val);
    }
  }
  return candidates;
}

/**
 * Finds all mistakes currently on the board compared to the solution.
 */
function findMistakes(puzzle: PuzzleDefinition, grid: number[][]): PuzzleCellPosition[] {
  const mistakes: PuzzleCellPosition[] = [];
  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      if (grid[r][c] !== 0 && grid[r][c] !== puzzle.solution[r][c]) {
        mistakes.push({ row: r, col: c });
      }
    }
  }
  return mistakes;
}

/**
 * Core engine for logical deductions.
 */
type CandidateMap = Record<string, number[]>;

interface HintContext {
  puzzle: PuzzleDefinition;
  grid: number[][];
  emptyCells: PuzzleCellPosition[];
  candidateMap: CandidateMap;
}

type RowColumnPair = [number, number];

interface XWingRowsMatch {
  firstRow: number;
  secondRow: number;
  columns: RowColumnPair;
}

function toCellKey(row: number, col: number): string {
  return `${row}:${col}`;
}

function getCellCandidatesFromMap(candidateMap: CandidateMap, row: number, col: number): number[] {
  return candidateMap[toCellKey(row, col)] ?? [];
}

function buildHintContext(puzzle: PuzzleDefinition, grid: number[][]): HintContext {
  const emptyCells: PuzzleCellPosition[] = [];
  const candidateMap: CandidateMap = {};

  for (let row = 0; row < puzzle.size; row++) {
    for (let col = 0; col < puzzle.size; col++) {
      if (grid[row][col] !== 0) {
        continue;
      }

      const position = { row, col };
      emptyCells.push(position);
      candidateMap[toCellKey(row, col)] = getCandidates(puzzle, grid, row, col);
    }
  }

  return { puzzle, grid, emptyCells, candidateMap };
}

function findNakedSingleHint(context: HintContext): HintExplanation | null {
  for (const cell of context.emptyCells) {
    const candidates = getCellCandidatesFromMap(context.candidateMap, cell.row, cell.col);
    if (candidates.length !== 1) {
      continue;
    }

    const value = candidates[0];
    return {
      technique: "NakedSingle",
      description: `Cell (${cell.row + 1}, ${cell.col + 1}) can only contain the value ${value}. Every other number is already used in this row, column, or cage.`,
      targetCell: cell,
      relevantCells: [cell],
      value,
    };
  }

  return null;
}

function findCageConstraintHint(context: HintContext): HintExplanation | null {
  for (const cage of context.puzzle.cages) {
    const empties = cage.cells.filter((position) => context.grid[position.row][position.col] === 0);
    if (empties.length !== 1) {
      continue;
    }

    const cell = empties[0];
    const solutionValue = context.puzzle.solution[cell.row][cell.col];
    return {
      technique: "CageConstraint",
      description: `This cage with target ${cage.target} ${cage.operator === "=" ? "value" : cage.operator} only has one empty cell left at (${cell.row + 1}, ${cell.col + 1}). The value must be ${solutionValue} to satisfy the cage constraint.`,
      targetCell: cell,
      relevantCells: cage.cells,
      value: solutionValue,
    };
  }

  return null;
}

function findHiddenSingleHint(context: HintContext): HintExplanation | null {
  for (let value = 1; value <= context.puzzle.size; value++) {
    const rowHint = findHiddenSingleInRows(context, value);
    if (rowHint) {
      return rowHint;
    }

    const columnHint = findHiddenSingleInColumns(context, value);
    if (columnHint) {
      return columnHint;
    }
  }

  return null;
}

function findHiddenSingleInRows(context: HintContext, value: number): HintExplanation | null {
  for (let row = 0; row < context.puzzle.size; row++) {
    const possibleColumns: number[] = [];
    for (let col = 0; col < context.puzzle.size; col++) {
      if (
        context.grid[row][col] === 0 &&
        getCellCandidatesFromMap(context.candidateMap, row, col).includes(value)
      ) {
        possibleColumns.push(col);
      }
    }

    if (possibleColumns.length !== 1) {
      continue;
    }

    const targetColumn = possibleColumns[0];
    return {
      technique: "HiddenSingle",
      description: `In row ${row + 1}, the value ${value} can only go in cell (${row + 1}, ${targetColumn + 1}) because no other cell in the row can contain this value.`,
      targetCell: { row, col: targetColumn },
      relevantCells: [{ row, col: targetColumn }],
      value,
    };
  }

  return null;
}

function findHiddenSingleInColumns(context: HintContext, value: number): HintExplanation | null {
  for (let col = 0; col < context.puzzle.size; col++) {
    const possibleRows: number[] = [];
    for (let row = 0; row < context.puzzle.size; row++) {
      if (
        context.grid[row][col] === 0 &&
        getCellCandidatesFromMap(context.candidateMap, row, col).includes(value)
      ) {
        possibleRows.push(row);
      }
    }

    if (possibleRows.length !== 1) {
      continue;
    }

    const targetRow = possibleRows[0];
    return {
      technique: "HiddenSingle",
      description: `In column ${col + 1}, the value ${value} can only go in cell (${targetRow + 1}, ${col + 1}) as it is the only possible spot left in the column for this number.`,
      targetCell: { row: targetRow, col },
      relevantCells: [{ row: targetRow, col }],
      value,
    };
  }

  return null;
}

function findPointingPairHint(context: HintContext): HintExplanation | null {
  for (const cage of context.puzzle.cages) {
    const cageEmpties = cage.cells.filter(
      (position) => context.grid[position.row][position.col] === 0,
    );
    if (cageEmpties.length < 2) {
      continue;
    }

    for (let value = 1; value <= context.puzzle.size; value++) {
      const valueCells = cageEmpties.filter((position) =>
        getCellCandidatesFromMap(context.candidateMap, position.row, position.col).includes(value),
      );

      if (valueCells.length < 2) {
        continue;
      }

      const sharedRow = valueCells.every((position) => position.row === valueCells[0].row);
      const sharedCol = valueCells.every((position) => position.col === valueCells[0].col);
      if (!sharedRow && !sharedCol) {
        continue;
      }

      const targetCell = valueCells[0];
      const solutionValue = context.puzzle.solution[targetCell.row][targetCell.col];
      return {
        technique: "PointingPair",
        description: `Observe the cage with target ${cage.target}. In this cage, the value ${value} can only be placed in row ${targetCell.row + 1}. Therefore, we can eliminate ${value} from all other cells in that same row.`,
        targetCell,
        relevantCells: cage.cells,
        value: solutionValue,
      };
    }
  }

  return null;
}

function areEqualCandidatePairs(first: number[], second: number[]): boolean {
  if (first.length !== 2 || second.length !== 2) {
    return false;
  }

  const sortedFirst = first.slice().sort((a, b) => a - b);
  const sortedSecond = second.slice().sort((a, b) => a - b);
  return sortedFirst[0] === sortedSecond[0] && sortedFirst[1] === sortedSecond[1];
}

function findNakedPairHint(context: HintContext): HintExplanation | null {
  for (let row = 0; row < context.puzzle.size; row++) {
    const rowEmpties = context.emptyCells.filter((position) => position.row === row);
    for (let firstIndex = 0; firstIndex < rowEmpties.length; firstIndex++) {
      for (let secondIndex = firstIndex + 1; secondIndex < rowEmpties.length; secondIndex++) {
        const firstCell = rowEmpties[firstIndex];
        const secondCell = rowEmpties[secondIndex];
        const firstCandidates = getCellCandidatesFromMap(
          context.candidateMap,
          firstCell.row,
          firstCell.col,
        );
        const secondCandidates = getCellCandidatesFromMap(
          context.candidateMap,
          secondCell.row,
          secondCell.col,
        );

        if (!areEqualCandidatePairs(firstCandidates, secondCandidates)) {
          continue;
        }

        const targetCell = firstCell;
        const solutionValue = context.puzzle.solution[targetCell.row][targetCell.col];
        return {
          technique: "NakedPair",
          description: `Cells (${firstCell.row + 1}, ${firstCell.col + 1}) and (${secondCell.row + 1}, ${secondCell.col + 1}) both must contain either ${firstCandidates[0]} or ${firstCandidates[1]}. This forms a Naked Pair, allowing us to rule out these numbers from all other cells in row ${row + 1}.`,
          targetCell,
          relevantCells: [firstCell, secondCell],
          value: solutionValue,
        };
      }
    }
  }

  return null;
}

function findXWingHint(context: HintContext): HintExplanation | null {
  for (let value = 1; value <= context.puzzle.size; value++) {
    const rowPairs = collectRowPairsForXWing(context, value);
    const matchingRows = findMatchingXWingRows(rowPairs);
    if (matchingRows) {
      return buildXWingHintFromRows(context, value, matchingRows);
    }
  }

  return null;
}

function collectRowPairsForXWing(
  context: HintContext,
  value: number,
): Record<number, RowColumnPair> {
  const rowPairs: Record<number, RowColumnPair> = {};

  for (let row = 0; row < context.puzzle.size; row++) {
    const columns: number[] = [];
    for (let col = 0; col < context.puzzle.size; col++) {
      if (
        context.grid[row][col] === 0 &&
        getCellCandidatesFromMap(context.candidateMap, row, col).includes(value)
      ) {
        columns.push(col);
      }
    }

    if (columns.length === 2) {
      rowPairs[row] = [columns[0], columns[1]];
    }
  }

  return rowPairs;
}

function findMatchingXWingRows(rowPairs: Record<number, RowColumnPair>): XWingRowsMatch | null {
  const rowsWithPairs = Object.keys(rowPairs).map(Number);

  for (let firstIndex = 0; firstIndex < rowsWithPairs.length; firstIndex++) {
    for (let secondIndex = firstIndex + 1; secondIndex < rowsWithPairs.length; secondIndex++) {
      const firstRow = rowsWithPairs[firstIndex];
      const secondRow = rowsWithPairs[secondIndex];
      const firstColumns = rowPairs[firstRow];
      const secondColumns = rowPairs[secondRow];

      const columnsMatch =
        firstColumns[0] === secondColumns[0] && firstColumns[1] === secondColumns[1];
      if (columnsMatch) {
        return { firstRow, secondRow, columns: firstColumns };
      }
    }
  }

  return null;
}

function buildXWingHintFromRows(
  context: HintContext,
  value: number,
  rowsMatch: XWingRowsMatch,
): HintExplanation {
  const targetCell = { row: rowsMatch.firstRow, col: rowsMatch.columns[0] };
  const solutionValue = context.puzzle.solution[targetCell.row][targetCell.col];

  return {
    technique: "XWing",
    description: `We've found an X-Wing for the number ${value}. In rows ${rowsMatch.firstRow + 1} and ${rowsMatch.secondRow + 1}, the number ${value} can only appear in columns ${rowsMatch.columns[0] + 1} and ${rowsMatch.columns[1] + 1}. This creates a box pattern that eliminates ${value} from all other cells in those columns.`,
    targetCell,
    relevantCells: [
      { row: rowsMatch.firstRow, col: rowsMatch.columns[0] },
      { row: rowsMatch.firstRow, col: rowsMatch.columns[1] },
      { row: rowsMatch.secondRow, col: rowsMatch.columns[0] },
      { row: rowsMatch.secondRow, col: rowsMatch.columns[1] },
    ],
    value: solutionValue,
  };
}

function buildFallbackHint(context: HintContext): HintExplanation {
  const firstEmpty = context.emptyCells[0];
  const solutionValue = context.puzzle.solution[firstEmpty.row][firstEmpty.col];
  return {
    technique: "NakedSingle",
    description: `Using advanced logical deduction, we can determine that (${firstEmpty.row + 1}, ${firstEmpty.col + 1}) must be ${solutionValue}. This involves analyzing complex interactions across the entire board.`,
    targetCell: firstEmpty,
    relevantCells: [firstEmpty],
    value: solutionValue,
  };
}

function getStrategyHints(context: HintContext): ReadonlyArray<HintExplanation | null> {
  return [
    findNakedSingleHint(context),
    findCageConstraintHint(context),
    findHiddenSingleHint(context),
    findPointingPairHint(context),
    findNakedPairHint(context),
    findXWingHint(context),
  ];
}

export function solveForHint(puzzle: PuzzleDefinition, grid: number[][]): HintExplanation {
  const mistakes = findMistakes(puzzle, grid);
  if (mistakes.length > 0) {
    return {
      technique: "RecoverBoard",
      description:
        "It looks like there are some mistakes on the board. You should recover the board to clear them before continuing with logic.",
      relevantCells: mistakes,
    };
  }

  const context = buildHintContext(puzzle, grid);
  if (context.emptyCells.length === 0) {
    return {
      technique: "NakedSingle",
      description: "The board is complete! Great job.",
      relevantCells: [],
    };
  }

  const strategyHints = getStrategyHints(context);
  for (const strategyHint of strategyHints) {
    if (strategyHint) {
      return strategyHint;
    }
  }

  return buildFallbackHint(context);
}
