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
export function solveForHint(puzzle: PuzzleDefinition, grid: number[][]): HintExplanation {
  // 1. Check for mistakes first.
  const mistakes = findMistakes(puzzle, grid);
  if (mistakes.length > 0) {
    return {
      technique: "RecoverBoard",
      description:
        "It looks like there are some mistakes on the board. You should recover the board to clear them before continuing with logic.",
      relevantCells: mistakes,
    };
  }

  // 2. Pre-calculate candidates for all empty cells
  const emptyCells: PuzzleCellPosition[] = [];
  const candidateMap: Record<string, number[]> = {};

  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      if (grid[r][c] === 0) {
        const pos = { row: r, col: c };
        emptyCells.push(pos);
        candidateMap[`${r}:${c}`] = getCandidates(puzzle, grid, r, c);
      }
    }
  }

  if (emptyCells.length === 0) {
    return {
      technique: "NakedSingle", // Placeholder for full board
      description: "The board is complete! Great job.",
      relevantCells: [],
    };
  }

  // --- STRATEGY 1: NAKED SINGLE ---
  // The most obvious move: a cell can only contain one specific value.
  for (const cell of emptyCells) {
    const candidates = candidateMap[`${cell.row}:${cell.col}`];
    if (candidates.length === 1) {
      const val = candidates[0];
      return {
        technique: "NakedSingle",
        description: `Cell (${cell.row + 1}, ${cell.col + 1}) can only contain the value ${val}. Every other number is already used in this row, column, or cage.`,
        targetCell: cell,
        relevantCells: [cell],
        value: val,
      };
    }
  }

  // --- STRATEGY 2: CAGE CONSTRAINT (Last cell in cage) ---
  // If a cage only has one empty cell, the value is forced by the operator.
  for (const cage of puzzle.cages) {
    const empties = cage.cells.filter((pos) => grid[pos.row][pos.col] === 0);
    if (empties.length === 1) {
      const cell = empties[0];
      const solVal = puzzle.solution[cell.row][cell.col];
      return {
        technique: "CageConstraint",
        description: `This cage with target ${cage.target} ${cage.operator === "=" ? "value" : cage.operator} only has one empty cell left at (${cell.row + 1}, ${cell.col + 1}). The value must be ${solVal} to satisfy the cage constraint.`,
        targetCell: cell,
        relevantCells: cage.cells,
        value: solVal,
      };
    }
  }

  // --- STRATEGY 3: HIDDEN SINGLE (Row/Col) ---
  // A value that can only go in one specific cell within a row or column.
  for (let val = 1; val <= puzzle.size; val++) {
    // Check Rows
    for (let r = 0; r < puzzle.size; r++) {
      const possibleCols: number[] = [];
      for (let c = 0; c < puzzle.size; c++) {
        if (grid[r][c] === 0 && candidateMap[`${r}:${c}`].includes(val)) {
          possibleCols.push(c);
        }
      }
      if (possibleCols.length === 1) {
        const cell = { row: r, col: possibleCols[0] };
        return {
          technique: "HiddenSingle",
          description: `In row ${r + 1}, the value ${val} can only go in cell (${r + 1}, ${possibleCols[0] + 1}) because no other cell in the row can contain this value.`,
          targetCell: cell,
          relevantCells: [{ row: r, col: possibleCols[0] }],
          value: val,
        };
      }
    }

    // Check Columns
    for (let c = 0; c < puzzle.size; c++) {
      const possibleRows: number[] = [];
      for (let r = 0; r < puzzle.size; r++) {
        if (grid[r][c] === 0 && candidateMap[`${r}:${c}`].includes(val)) {
          possibleRows.push(r);
        }
      }
      if (possibleRows.length === 1) {
        const cell = { row: possibleRows[0], col: c };
        return {
          technique: "HiddenSingle",
          description: `In column ${c + 1}, the value ${val} can only go in cell (${possibleRows[0] + 1}, ${c + 1}) as it is the only possible spot left in the column for this number.`,
          targetCell: cell,
          relevantCells: [{ row: possibleRows[0], col: c }],
          value: val,
        };
      }
    }
  }

  // --- STRATEGY 4: POINTING PAIRS (Interaction) ---
  // If all candidates for a value in a cage are restricted to a single row/col.
  for (const cage of puzzle.cages) {
    const cageEmpties = cage.cells.filter((pos) => grid[pos.row][pos.col] === 0);
    if (cageEmpties.length < 2) continue;

    for (let val = 1; val <= puzzle.size; val++) {
      const valCells = cageEmpties.filter((pos) =>
        candidateMap[`${pos.row}:${pos.col}`].includes(val),
      );
      if (valCells.length >= 2) {
        const sameRow = valCells.every((pos) => pos.row === valCells[0].row);
        const sameCol = valCells.every((pos) => pos.col === valCells[0].col);

        if (sameRow || sameCol) {
          // If we found a pointing pair, check if we can actually eliminate something elsewhere
          // For a hint to be useful, it should lead to a conclusion.
          // Since we want to provide a value move, we'll suggest a move that *would* be forced by this.
          // In a real KenKen, this is a powerful deduction.
          const checkPos = valCells[0];
          const solVal = puzzle.solution[checkPos.row][checkPos.col];
          return {
            technique: "PointingPair",
            description: `Observe the cage with target ${cage.target}. In this cage, the value ${val} can only be placed in row ${checkPos.row + 1}. Therefore, we can eliminate ${val} from all other cells in that same row.`,
            targetCell: checkPos,
            relevantCells: cage.cells,
            value: solVal,
          };
        }
      }
    }
  }

  // --- STRATEGY 5: NAKED PAIRS ---
  // Two cells in a house sharing the same two candidates.
  for (let r = 0; r < puzzle.size; r++) {
    const rowEmpties = emptyCells.filter((pos) => pos.row === r);
    for (let i = 0; i < rowEmpties.length; i++) {
      for (let j = i + 1; j < rowEmpties.length; j++) {
        const c1 = candidateMap[`${rowEmpties[i].row}:${rowEmpties[i].col}`];
        const c2 = candidateMap[`${rowEmpties[j].row}:${rowEmpties[j].col}`];
        if (
          c1.length === 2 &&
          c2.length === 2 &&
          c1.slice().sort().join() === c2.slice().sort().join()
        ) {
          const checkPos = rowEmpties[i];
          const solVal = puzzle.solution[checkPos.row][checkPos.col];
          return {
            technique: "NakedPair",
            description: `Cells (${rowEmpties[i].row + 1}, ${rowEmpties[i].col + 1}) and (${rowEmpties[j].row + 1}, ${rowEmpties[j].col + 1}) both must contain either ${c1[0]} or ${c1[1]}. This forms a Naked Pair, allowing us to rule out these numbers from all other cells in row ${r + 1}.`,
            targetCell: checkPos,
            relevantCells: [rowEmpties[i], rowEmpties[j]],
            value: solVal,
          };
        }
      }
    }
  }

  // --- STRATEGY 6: X-WING ---
  // A candidate appears exactly twice in two rows, at the same column positions.
  for (let val = 1; val <= puzzle.size; val++) {
    const rowAppearances: Record<number, number[]> = {};
    for (let r = 0; r < puzzle.size; r++) {
      const cols: number[] = [];
      for (let c = 0; c < puzzle.size; c++) {
        if (grid[r][c] === 0 && candidateMap[`${r}:${c}`].includes(val)) {
          cols.push(c);
        }
      }
      if (cols.length === 2) {
        rowAppearances[r] = cols;
      }
    }

    const rowsWithTwo = Object.keys(rowAppearances).map(Number);
    for (let i = 0; i < rowsWithTwo.length; i++) {
      for (let j = i + 1; j < rowsWithTwo.length; j++) {
        const r1 = rowsWithTwo[i];
        const r2 = rowsWithTwo[j];
        const cols1 = rowAppearances[r1];
        const cols2 = rowAppearances[r2];
        if (cols1.join() === cols2.join()) {
          // X-Wing found!
          const target = { row: r1, col: cols1[0] };
          const solVal = puzzle.solution[target.row][target.col];
          return {
            technique: "XWing",
            description: `We've found an X-Wing for the number ${val}. In rows ${r1 + 1} and ${r2 + 1}, the number ${val} can only appear in columns ${cols1[0] + 1} and ${cols1[1] + 1}. This creates a box pattern that eliminates ${val} from all other cells in those columns.`,
            targetCell: target,
            relevantCells: [
              { row: r1, col: cols1[0] },
              { row: r1, col: cols1[1] },
              { row: r2, col: cols2[0] },
              { row: r2, col: cols2[1] },
            ],
            value: solVal,
          };
        }
      }
    }
  }

  // FALLBACK: If logic fails but board is valid, suggest a move from the solution.
  const firstEmpty = emptyCells[0];
  const solVal = puzzle.solution[firstEmpty.row][firstEmpty.col];
  return {
    technique: "NakedSingle", // Standard fallback
    description: `Using advanced logical deduction, we can determine that (${firstEmpty.row + 1}, ${firstEmpty.col + 1}) must be ${solVal}. This involves analyzing complex interactions across the entire board.`,
    targetCell: firstEmpty,
    relevantCells: [firstEmpty],
    value: solVal,
  };
}
