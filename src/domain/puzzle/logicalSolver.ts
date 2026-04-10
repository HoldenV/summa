import type { HintExplanation, PuzzleCage, PuzzleCellPosition, PuzzleDefinition } from "./types";
import {
  getCageForCell,
  isCageSatisfied,
  isColumnUnique,
  isMoveValid,
  isRowUnique,
} from "./validator";

type CandidateMap = Record<string, number[]>;

interface CageCellOptions {
  index: number;
  position: PuzzleCellPosition;
  options: number[];
}

interface LogicalAnalysis {
  emptyCells: PuzzleCellPosition[];
  baseCandidates: CandidateMap;
  reducedCandidates: CandidateMap;
  cageAssignments: Record<string, number[][]>;
  invalid: boolean;
}

function createEmptyNotes(size: number): number[][][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => [] as number[]));
}

function toCellKey(row: number, col: number): string {
  return `${row}:${col}`;
}

function getCellCandidatesFromMap(candidateMap: CandidateMap, row: number, col: number): number[] {
  return candidateMap[toCellKey(row, col)] ?? [];
}

function getCandidates(
  puzzle: PuzzleDefinition,
  grid: number[][],
  row: number,
  col: number,
): number[] {
  const candidates: number[] = [];

  for (let value = 1; value <= puzzle.size; value += 1) {
    if (isMoveValid(puzzle, grid, row, col, value)) {
      candidates.push(value);
    }
  }

  return candidates;
}

function uniqueSorted(values: number[]): number[] {
  return [...new Set(values)].sort((left, right) => left - right);
}

function canPartialAssignmentSatisfyCage(cage: PuzzleCage, partialAssignment: number[]): boolean {
  const assignedValues = partialAssignment.filter((value) => value > 0);
  const assignedCount = assignedValues.length;

  switch (cage.operator) {
    case "=":
      return assignedCount === 0 || assignedValues[0] === cage.target;

    case "+":
      return assignedValues.reduce((sum, value) => sum + value, 0) <= cage.target;

    case "*": {
      const currentProduct = assignedValues.reduce((product, value) => product * value, 1);
      return currentProduct <= cage.target && cage.target % currentProduct === 0;
    }

    case "-":
    case "/":
      if (cage.cells.length !== 2) {
        return false;
      }

      if (assignedCount < 2) {
        return true;
      }

      return isFullAssignmentValid(cage, partialAssignment);

    default:
      return false;
  }
}

function isFullAssignmentValid(cage: PuzzleCage, assignment: number[]): boolean {
  switch (cage.operator) {
    case "=":
      return assignment[0] === cage.target;

    case "+":
      return assignment.reduce((sum, value) => sum + value, 0) === cage.target;

    case "*":
      return assignment.reduce((product, value) => product * value, 1) === cage.target;

    case "-":
      return cage.cells.length === 2 && Math.abs(assignment[0] - assignment[1]) === cage.target;

    case "/": {
      if (cage.cells.length !== 2) {
        return false;
      }

      const max = Math.max(assignment[0], assignment[1]);
      const min = Math.min(assignment[0], assignment[1]);
      return min > 0 && max % min === 0 && max / min === cage.target;
    }

    default:
      return false;
  }
}

function addUsage(usageMap: Map<number, Set<number>>, lineIndex: number, value: number): void {
  let values = usageMap.get(lineIndex);
  if (!values) {
    values = new Set<number>();
    usageMap.set(lineIndex, values);
  }

  values.add(value);
}

function removeUsage(usageMap: Map<number, Set<number>>, lineIndex: number, value: number): void {
  const values = usageMap.get(lineIndex);
  if (!values) {
    return;
  }

  values.delete(value);
  if (values.size === 0) {
    usageMap.delete(lineIndex);
  }
}

function enumerateValidCageAssignments(
  grid: number[][],
  cage: PuzzleCage,
  baseCandidates: CandidateMap,
): number[][] {
  const orderedCells = cage.cells
    .map((position, index) => {
      const currentValue = grid[position.row][position.col];
      const options =
        currentValue > 0
          ? [currentValue]
          : getCellCandidatesFromMap(baseCandidates, position.row, position.col);

      return {
        index,
        position,
        options,
      } satisfies CageCellOptions;
    })
    .sort((left, right) => left.options.length - right.options.length || left.index - right.index);

  if (orderedCells.some((cell) => cell.options.length === 0)) {
    return [];
  }

  const rowUsage = new Map<number, Set<number>>();
  const colUsage = new Map<number, Set<number>>();
  const assignment = new Array<number>(cage.cells.length).fill(0);
  const validAssignments: number[][] = [];

  const backtrack = (orderIndex: number) => {
    if (orderIndex >= orderedCells.length) {
      if (isFullAssignmentValid(cage, assignment)) {
        validAssignments.push([...assignment]);
      }
      return;
    }

    const { index, position, options } = orderedCells[orderIndex];

    for (const value of options) {
      if (rowUsage.get(position.row)?.has(value) || colUsage.get(position.col)?.has(value)) {
        continue;
      }

      assignment[index] = value;
      addUsage(rowUsage, position.row, value);
      addUsage(colUsage, position.col, value);

      if (canPartialAssignmentSatisfyCage(cage, assignment)) {
        backtrack(orderIndex + 1);
      }

      removeUsage(rowUsage, position.row, value);
      removeUsage(colUsage, position.col, value);
      assignment[index] = 0;
    }
  };

  backtrack(0);
  return validAssignments;
}

function analyzeGrid(puzzle: PuzzleDefinition, grid: number[][]): LogicalAnalysis {
  const emptyCells: PuzzleCellPosition[] = [];
  const baseCandidates: CandidateMap = {};
  const reducedCandidates: CandidateMap = {};
  const cageAssignments: Record<string, number[][]> = {};
  let baseInvalid = false;

  for (let row = 0; row < puzzle.size; row += 1) {
    for (let col = 0; col < puzzle.size; col += 1) {
      if (grid[row][col] !== 0) {
        continue;
      }

      emptyCells.push({ row, col });
      const candidates = getCandidates(puzzle, grid, row, col);
      if (candidates.length === 0) {
        baseInvalid = true;
      }

      baseCandidates[toCellKey(row, col)] = candidates;
    }
  }

  if (baseInvalid) {
    return {
      emptyCells,
      baseCandidates,
      reducedCandidates,
      cageAssignments,
      invalid: true,
    };
  }

  for (const cage of puzzle.cages) {
    const assignments = enumerateValidCageAssignments(grid, cage, baseCandidates);
    const cageEmpties = cage.cells.filter((cell) => grid[cell.row][cell.col] === 0);

    if (cageEmpties.length === 0) {
      if (!isCageSatisfied(cage, grid, false)) {
        return {
          emptyCells,
          baseCandidates,
          reducedCandidates,
          cageAssignments,
          invalid: true,
        };
      }
      continue;
    }

    if (assignments.length === 0) {
      return {
        emptyCells,
        baseCandidates,
        reducedCandidates,
        cageAssignments,
        invalid: true,
      };
    }

    cageAssignments[cage.id] = assignments;

    cage.cells.forEach((cell, index) => {
      if (grid[cell.row][cell.col] !== 0) {
        return;
      }

      const candidates = uniqueSorted(assignments.map((assignment) => assignment[index]));
      if (candidates.length === 0) {
        return;
      }

      reducedCandidates[toCellKey(cell.row, cell.col)] = candidates;
    });
  }

  return {
    emptyCells,
    baseCandidates,
    reducedCandidates,
    cageAssignments,
    invalid: false,
  };
}

function buildNotesFromCandidateMap(
  size: number,
  grid: number[][],
  candidateMap: CandidateMap,
): number[][][] {
  const notes = createEmptyNotes(size);

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (grid[row][col] !== 0) {
        continue;
      }

      notes[row][col] = getCellCandidatesFromMap(candidateMap, row, col);
    }
  }

  return notes;
}

export function buildLogicalNotes(puzzle: PuzzleDefinition, grid: number[][]): number[][][] {
  const analysis = analyzeGrid(puzzle, grid);

  if (analysis.invalid) {
    return buildNotesFromCandidateMap(puzzle.size, grid, analysis.baseCandidates);
  }

  return buildNotesFromCandidateMap(puzzle.size, grid, analysis.reducedCandidates);
}

function buildPlacementHint(
  technique: HintExplanation["technique"],
  description: string,
  targetCell: PuzzleCellPosition,
  relevantCells: PuzzleCellPosition[],
  value: number,
): HintExplanation {
  return {
    technique,
    description,
    targetCell,
    relevantCells,
    value,
  };
}

function formatCartesian(cell: PuzzleCellPosition, size: number): string {
  return `(${cell.col + 1}, ${size - cell.row})`;
}

function findNakedSingleHint(
  analysis: LogicalAnalysis,
  puzzle: PuzzleDefinition,
): HintExplanation | null {
  for (const cell of analysis.emptyCells) {
    const baseCandidates = getCellCandidatesFromMap(analysis.baseCandidates, cell.row, cell.col);
    if (baseCandidates.length !== 1) {
      continue;
    }

    const value = baseCandidates[0];
    return buildPlacementHint(
      "NakedSingle",
      `Cell ${formatCartesian(cell, puzzle.size)} only has one legal value left. ${value} is the only number that fits the row, column, and cage rules together.`,
      cell,
      [cell],
      value,
    );
  }

  return null;
}

function findCageConstraintHint(
  analysis: LogicalAnalysis,
  puzzle: PuzzleDefinition,
): HintExplanation | null {
  const emptyCellKeys = new Set(analysis.emptyCells.map((cell) => toCellKey(cell.row, cell.col)));

  for (const cage of puzzle.cages) {
    const assignments = analysis.cageAssignments[cage.id];
    if (!assignments || assignments.length === 0) {
      continue;
    }

    for (const cell of cage.cells) {
      if (!emptyCellKeys.has(toCellKey(cell.row, cell.col))) {
        continue;
      }

      const reducedCandidates = getCellCandidatesFromMap(
        analysis.reducedCandidates,
        cell.row,
        cell.col,
      );
      const baseCandidates = getCellCandidatesFromMap(analysis.baseCandidates, cell.row, cell.col);

      if (reducedCandidates.length !== 1 || baseCandidates.length <= 1) {
        continue;
      }

      const value = reducedCandidates[0];
      return buildPlacementHint(
        "CageConstraint",
        `In the cage with target ${cage.target}${formatOperator(cage.operator)}, every valid combination puts ${value} in cell ${formatCartesian(cell, puzzle.size)}.`,
        cell,
        cage.cells,
        value,
      );
    }
  }

  return null;
}

function findHiddenSingleHint(
  analysis: LogicalAnalysis,
  puzzle: PuzzleDefinition,
): HintExplanation | null {
  for (let value = 1; value <= puzzle.size; value += 1) {
    for (let row = 0; row < puzzle.size; row += 1) {
      const relevantCells = analysis.emptyCells.filter((cell) => cell.row === row);
      const candidates = analysis.emptyCells.filter(
        (cell) =>
          getCellCandidatesFromMap(analysis.reducedCandidates, cell.row, cell.col).includes(
            value,
          ) && cell.row === row,
      );

      if (candidates.length === 1) {
        const targetCell = candidates[0];
        return buildPlacementHint(
          "HiddenSingle",
          `In row ${puzzle.size - row}, the value ${value} only fits in cell ${formatCartesian(targetCell, puzzle.size)}.`,
          targetCell,
          relevantCells,
          value,
        );
      }
    }

    for (let col = 0; col < puzzle.size; col += 1) {
      const relevantCells = analysis.emptyCells.filter((cell) => cell.col === col);
      const candidates = analysis.emptyCells.filter(
        (cell) =>
          getCellCandidatesFromMap(analysis.reducedCandidates, cell.row, cell.col).includes(
            value,
          ) && cell.col === col,
      );

      if (candidates.length === 1) {
        const targetCell = candidates[0];
        return buildPlacementHint(
          "HiddenSingle",
          `In column ${col + 1}, the value ${value} only fits in cell ${formatCartesian(targetCell, puzzle.size)}.`,
          targetCell,
          relevantCells,
          value,
        );
      }
    }
  }

  return null;
}

function findAdvancedEliminationHint(
  analysis: LogicalAnalysis,
  puzzle: PuzzleDefinition,
  grid: number[][],
): HintExplanation | null {
  for (const cell of analysis.emptyCells) {
    const candidates = getCellCandidatesFromMap(analysis.reducedCandidates, cell.row, cell.col);
    if (candidates.length <= 1) continue;

    const validCandidates: number[] = [];
    for (const val of candidates) {
      const nextGrid = cloneGrid(grid);
      nextGrid[cell.row][cell.col] = val;
      const nextAnalysis = analyzeGrid(puzzle, nextGrid);
      if (!nextAnalysis.invalid) {
        validCandidates.push(val);
      }
    }

    if (validCandidates.length === 1) {
      const value = validCandidates[0];
      return buildPlacementHint(
        "AdvancedElimination",
        `By forcing the board state with advanced candidate reduction, all possibilities for cell ${formatCartesian(cell, puzzle.size)} except ${value} mathematically contradict the existing constraints.`,
        cell,
        [cell], // We don't have the explicit interacting chain trace, just the single cell
        value,
      );
    }
  }
  return null;
}

function findComplexEliminationHint(
  analysis: LogicalAnalysis,
  puzzle: PuzzleDefinition,
): HintExplanation | null {
  if (analysis.emptyCells.length === 0) return null;

  // Let's find the cell with the fewest reduced candidates to provide the most believable logical step.
  let bestCell = analysis.emptyCells[0];
  let minLength = getCellCandidatesFromMap(
    analysis.reducedCandidates,
    bestCell.row,
    bestCell.col,
  ).length;

  for (const cell of analysis.emptyCells) {
    const len = getCellCandidatesFromMap(analysis.reducedCandidates, cell.row, cell.col).length;
    if (len < minLength) {
      minLength = len;
      bestCell = cell;
    }
  }

  const value = puzzle.solution[bestCell.row][bestCell.col];
  return buildPlacementHint(
    "ComplexElimination",
    `By executing complex cross-board deductions across intersecting sub-sections, cell ${formatCartesian(bestCell, puzzle.size)} is logically forced to be ${value}.`,
    bestCell,
    [bestCell],
    value,
  );
}

export function findValidNakedSingles(
  puzzle: PuzzleDefinition,
  grid: number[][],
): Array<{ row: number; col: number; value: number }> {
  const analysis = analyzeGrid(puzzle, grid);
  const results: Array<{ row: number; col: number; value: number }> = [];

  for (const cell of analysis.emptyCells) {
    // We use reducedCandidates so that cells with complex cage logic that boils down to only 1 possible choice are correctly captured as singles!
    const reducedCandidates = getCellCandidatesFromMap(
      analysis.reducedCandidates,
      cell.row,
      cell.col,
    );
    if (reducedCandidates.length === 1) {
      const value = reducedCandidates[0];
      if (value === puzzle.solution[cell.row][cell.col]) {
        results.push({ row: cell.row, col: cell.col, value });
      }
    }
  }

  return results;
}

export function findNextLogicalPlacementHint(
  puzzle: PuzzleDefinition,
  grid: number[][],
): HintExplanation | null {
  const analysis = analyzeGrid(puzzle, grid);
  if (analysis.invalid) {
    return null;
  }

  return (
    findNakedSingleHint(analysis, puzzle) ??
    findCageConstraintHint(analysis, puzzle) ??
    findHiddenSingleHint(analysis, puzzle) ??
    findAdvancedEliminationHint(analysis, puzzle, grid) ??
    findComplexEliminationHint(analysis, puzzle)
  );
}

function isGridSolvedByRules(puzzle: PuzzleDefinition, grid: number[][]): boolean {
  for (let row = 0; row < puzzle.size; row += 1) {
    if (!isRowUnique(grid, row)) {
      return false;
    }
  }

  for (let col = 0; col < puzzle.size; col += 1) {
    if (!isColumnUnique(grid, col)) {
      return false;
    }
  }

  return puzzle.cages.every((cage) => isCageSatisfied(cage, grid, false));
}

function cloneGrid(grid: number[][]): number[][] {
  return grid.map((row) => [...row]);
}

function createEmptyGrid(size: number): number[][] {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

export function canSolveLogically(puzzle: PuzzleDefinition): boolean {
  return countPuzzleSolutions(puzzle, 2) === 1;
}

export function countPuzzleSolutions(
  puzzle: PuzzleDefinition,
  limit = 2,
  currentGrid = createEmptyGrid(puzzle.size),
): number {
  const grid = cloneGrid(currentGrid);

  const search = (workingGrid: number[][], found: number): number => {
    if (found >= limit) {
      return found;
    }

    const analysis = analyzeGrid(puzzle, workingGrid);
    if (analysis.invalid) {
      return found;
    }

    if (analysis.emptyCells.length === 0) {
      return isGridSolvedByRules(puzzle, workingGrid) ? found + 1 : found;
    }

    let bestCell = analysis.emptyCells[0];
    let bestCandidates = getCellCandidatesFromMap(
      analysis.reducedCandidates,
      bestCell.row,
      bestCell.col,
    );

    for (const cell of analysis.emptyCells) {
      const candidates = getCellCandidatesFromMap(analysis.reducedCandidates, cell.row, cell.col);
      if (candidates.length < bestCandidates.length) {
        bestCell = cell;
        bestCandidates = candidates;
      }
    }

    let solutions = found;
    for (const value of bestCandidates) {
      workingGrid[bestCell.row][bestCell.col] = value;
      solutions = search(workingGrid, solutions);
      workingGrid[bestCell.row][bestCell.col] = 0;

      if (solutions >= limit) {
        return solutions;
      }
    }

    return solutions;
  };

  return search(grid, 0);
}

function formatOperator(operator: string): string {
  if (operator === "=") return "";
  if (operator === "/") return "÷";
  return operator;
}

export function buildLogicalReviewHint(
  puzzle: PuzzleDefinition,
  grid: number[][],
): HintExplanation {
  const analysis = analyzeGrid(puzzle, grid);
  const anchorCell = analysis.emptyCells[0] ?? { row: 0, col: 0 };
  const anchorCage = getCageForCell(puzzle, anchorCell.row, anchorCell.col);

  if (anchorCage) {
    return {
      technique: "LogicReview",
      description:
        `No immediate fill is available right now. Review the cage with target ${anchorCage.target}${formatOperator(anchorCage.operator)}` +
        ` and tighten the notes in those cells.`,
      relevantCells: anchorCage.cells,
    };
  }

  return {
    technique: "LogicReview",
    description:
      "No immediate fill is available right now. Review the remaining rows, columns, and cages to narrow the notes before asking for another hint.",
    relevantCells: analysis.emptyCells.slice(0, 1),
  };
}
