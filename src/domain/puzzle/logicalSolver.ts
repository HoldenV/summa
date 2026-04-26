import type { HintExplanation, PuzzleCage, PuzzleCellPosition, PuzzleDefinition } from "./types";
import { isCageSatisfied, isColumnUnique, isMoveValid, isRowUnique } from "./validator";

type CandidateMap = Record<string, number[]>;

interface CageCellOptions {
  index: number;
  position: PuzzleCellPosition;
  options: number[];
}

interface LogicalAnalysis {
  emptyCells: PuzzleCellPosition[];
  directCandidates: CandidateMap;
  logicalCandidates: CandidateMap;
  cageAssignments: Record<string, number[][]>;
  invalid: boolean;
}

function createEmptyNotes(size: number): number[][][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => [] as number[]));
}

function cloneGrid(grid: number[][]): number[][] {
  return grid.map((row) => [...row]);
}

function createEmptyGrid(size: number): number[][] {
  return Array.from({ length: size }, () => new Array(size).fill(0));
}

function toCellKey(row: number, col: number): string {
  return `${row}:${col}`;
}

function getCellCandidatesFromMap(candidateMap: CandidateMap, row: number, col: number): number[] {
  return candidateMap[toCellKey(row, col)] ?? [];
}

function getDirectCandidates(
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

function intersectCandidates(left: number[], right: number[]): number[] {
  const rightSet = new Set(right);
  return left.filter((value) => rightSet.has(value));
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
  directCandidates: CandidateMap,
): number[][] {
  const orderedCells = cage.cells
    .map((position, index) => {
      const currentValue = grid[position.row][position.col];
      const options =
        currentValue > 0
          ? [currentValue]
          : getCellCandidatesFromMap(directCandidates, position.row, position.col);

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

function buildAnalysis(
  emptyCells: PuzzleCellPosition[],
  directCandidates: CandidateMap,
  logicalCandidates: CandidateMap,
  cageAssignments: Record<string, number[][]>,
  invalid: boolean,
): LogicalAnalysis {
  return {
    emptyCells,
    directCandidates,
    logicalCandidates,
    cageAssignments,
    invalid,
  };
}

function hasCellWithoutCandidates(
  cells: PuzzleCellPosition[],
  candidateMap: CandidateMap,
): boolean {
  return cells.some(
    (cell) => getCellCandidatesFromMap(candidateMap, cell.row, cell.col).length === 0,
  );
}

function applyCageConstraints(
  puzzle: PuzzleDefinition,
  grid: number[][],
  directCandidates: CandidateMap,
  logicalCandidates: CandidateMap,
  cageAssignments: Record<string, number[][]>,
): boolean {
  for (const cage of puzzle.cages) {
    const cageEmpties = cage.cells.filter((cell) => grid[cell.row][cell.col] === 0);

    if (cageEmpties.length === 0) {
      if (!isCageSatisfied(cage, grid, false)) {
        return false;
      }

      continue;
    }

    const assignments = enumerateValidCageAssignments(grid, cage, directCandidates);
    if (assignments.length === 0) {
      return false;
    }

    cageAssignments[cage.id] = assignments;

    cage.cells.forEach((cell, index) => {
      if (grid[cell.row][cell.col] !== 0) {
        return;
      }

      const key = toCellKey(cell.row, cell.col);
      const assignmentCandidates = uniqueSorted(assignments.map((assignment) => assignment[index]));
      const nextCandidates = intersectCandidates(
        getCellCandidatesFromMap(logicalCandidates, cell.row, cell.col),
        assignmentCandidates,
      );

      logicalCandidates[key] = nextCandidates;
    });
  }

  return true;
}

function analyzeGrid(puzzle: PuzzleDefinition, grid: number[][]): LogicalAnalysis {
  const emptyCells: PuzzleCellPosition[] = [];
  const directCandidates: CandidateMap = {};
  const logicalCandidates: CandidateMap = {};
  const cageAssignments: Record<string, number[][]> = {};

  for (let row = 0; row < puzzle.size; row += 1) {
    for (let col = 0; col < puzzle.size; col += 1) {
      if (grid[row][col] !== 0) {
        continue;
      }

      const candidates = getDirectCandidates(puzzle, grid, row, col);
      emptyCells.push({ row, col });
      directCandidates[toCellKey(row, col)] = candidates;
      logicalCandidates[toCellKey(row, col)] = candidates;
    }
  }

  if (hasCellWithoutCandidates(emptyCells, directCandidates)) {
    return buildAnalysis(emptyCells, directCandidates, logicalCandidates, cageAssignments, true);
  }

  if (!applyCageConstraints(puzzle, grid, directCandidates, logicalCandidates, cageAssignments)) {
    return buildAnalysis(emptyCells, directCandidates, logicalCandidates, cageAssignments, true);
  }

  if (hasCellWithoutCandidates(emptyCells, logicalCandidates)) {
    return buildAnalysis(emptyCells, directCandidates, logicalCandidates, cageAssignments, true);
  }

  return buildAnalysis(emptyCells, directCandidates, logicalCandidates, cageAssignments, false);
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

function formatOperator(operator: string): string {
  if (operator === "=") {
    return "";
  }

  if (operator === "/") {
    return "÷";
  }

  return operator;
}

function hasVisibleLineBlockerForValue(grid: number[][], cage: PuzzleCage, value: number): boolean {
  const size = grid.length;

  for (const cell of cage.cells) {
    if (grid[cell.row][cell.col] !== 0) {
      continue;
    }

    for (let col = 0; col < size; col += 1) {
      if (grid[cell.row][col] === value) {
        return true;
      }
    }

    for (let row = 0; row < size; row += 1) {
      if (grid[row][cell.col] === value) {
        return true;
      }
    }
  }

  return false;
}

function findNakedSingleHint(
  analysis: LogicalAnalysis,
  puzzle: PuzzleDefinition,
): HintExplanation | null {
  for (const cell of analysis.emptyCells) {
    const directCandidates = getCellCandidatesFromMap(
      analysis.directCandidates,
      cell.row,
      cell.col,
    );
    if (directCandidates.length !== 1) {
      continue;
    }

    const value = directCandidates[0];
    return buildPlacementHint(
      "NakedSingle",
      `Cell ${formatCartesian(cell, puzzle.size)} only has one direct candidate left. ${value} is the only value that fits the current row, column, and cage state.`,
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
  grid: number[][],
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

      const directCandidates = getCellCandidatesFromMap(
        analysis.directCandidates,
        cell.row,
        cell.col,
      );
      const logicalCandidates = getCellCandidatesFromMap(
        analysis.logicalCandidates,
        cell.row,
        cell.col,
      );

      if (logicalCandidates.length !== 1 || directCandidates.length <= 1) {
        continue;
      }

      const value = logicalCandidates[0];
      // Avoid presenting a cage-constraint step that cannot be traced to any visible board blocker.
      if (!hasVisibleLineBlockerForValue(grid, cage, value)) {
        continue;
      }

      return buildPlacementHint(
        "CageConstraint",
        `In the cage with target ${cage.target}${formatOperator(cage.operator)}, every legal combination places ${value} in cell ${formatCartesian(cell, puzzle.size)}.`,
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
      const candidates = relevantCells.filter((cell) =>
        getCellCandidatesFromMap(analysis.logicalCandidates, cell.row, cell.col).includes(value),
      );

      if (candidates.length === 1) {
        const targetCell = candidates[0];
        return buildPlacementHint(
          "HiddenSingle",
          `In row ${puzzle.size - row}, the value ${value} only fits in cell ${formatCartesian(targetCell, puzzle.size)} once the current cage constraints are respected.`,
          targetCell,
          relevantCells,
          value,
        );
      }
    }

    for (let col = 0; col < puzzle.size; col += 1) {
      const relevantCells = analysis.emptyCells.filter((cell) => cell.col === col);
      const candidates = relevantCells.filter((cell) =>
        getCellCandidatesFromMap(analysis.logicalCandidates, cell.row, cell.col).includes(value),
      );

      if (candidates.length === 1) {
        const targetCell = candidates[0];
        return buildPlacementHint(
          "HiddenSingle",
          `In column ${col + 1}, the value ${value} only fits in cell ${formatCartesian(targetCell, puzzle.size)} once the current cage constraints are respected.`,
          targetCell,
          relevantCells,
          value,
        );
      }
    }
  }

  return null;
}

function findCageHiddenSingleHint(
  analysis: LogicalAnalysis,
  puzzle: PuzzleDefinition,
): HintExplanation | null {
  for (const cage of puzzle.cages) {
    const emptyCells = cage.cells.filter(
      (cell) => getCellCandidatesFromMap(analysis.logicalCandidates, cell.row, cell.col).length > 0,
    );
    if (emptyCells.length <= 1) {
      continue;
    }

    for (let value = 1; value <= puzzle.size; value += 1) {
      const matchingCells = emptyCells.filter((cell) =>
        getCellCandidatesFromMap(analysis.logicalCandidates, cell.row, cell.col).includes(value),
      );

      if (matchingCells.length !== 1) {
        continue;
      }

      const targetCell = matchingCells[0];
      const cellCandidates = getCellCandidatesFromMap(
        analysis.logicalCandidates,
        targetCell.row,
        targetCell.col,
      );

      if (cellCandidates.length === 1) {
        continue;
      }

      return buildPlacementHint(
        "CageHiddenSingle",
        `Inside the cage with target ${cage.target}${formatOperator(cage.operator)}, the value ${value} can only go in cell ${formatCartesian(targetCell, puzzle.size)}.`,
        targetCell,
        cage.cells,
        value,
      );
    }
  }

  return null;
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

export function buildAutoNotes(puzzle: PuzzleDefinition, grid: number[][]): number[][][] {
  const analysis = analyzeGrid(puzzle, grid);
  return buildNotesFromCandidateMap(puzzle.size, grid, analysis.directCandidates);
}

export function findValidNakedSingles(
  puzzle: PuzzleDefinition,
  grid: number[][],
): Array<{ row: number; col: number; value: number }> {
  const analysis = analyzeGrid(puzzle, grid);
  const results: Array<{ row: number; col: number; value: number }> = [];

  for (const cell of analysis.emptyCells) {
    const directCandidates = getCellCandidatesFromMap(
      analysis.directCandidates,
      cell.row,
      cell.col,
    );
    if (directCandidates.length !== 1) {
      continue;
    }

    const value = directCandidates[0];
    if (value === puzzle.solution[cell.row][cell.col]) {
      results.push({ row: cell.row, col: cell.col, value });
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
    findCageConstraintHint(analysis, puzzle, grid) ??
    findHiddenSingleHint(analysis, puzzle) ??
    findCageHiddenSingleHint(analysis, puzzle)
  );
}

export function canSolveLogically(puzzle: PuzzleDefinition): boolean {
  const grid = createEmptyGrid(puzzle.size);

  for (let step = 0; step < puzzle.size * puzzle.size; step += 1) {
    if (isGridSolvedByRules(puzzle, grid)) {
      return true;
    }

    const hint = findNextLogicalPlacementHint(puzzle, grid);
    if (!hint?.targetCell || hint.value == null) {
      return false;
    }

    grid[hint.targetCell.row][hint.targetCell.col] = hint.value;
  }

  return isGridSolvedByRules(puzzle, grid);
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
      analysis.logicalCandidates,
      bestCell.row,
      bestCell.col,
    );

    for (const cell of analysis.emptyCells.slice(1)) {
      const candidates = getCellCandidatesFromMap(analysis.logicalCandidates, cell.row, cell.col);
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
