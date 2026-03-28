import type { KenKenCage, KenKenPuzzleDefinition } from "./types";

function cloneGrid(grid: number[][]): number[][] {
  return grid.map((row) => [...row]);
}

function getValue(grid: number[][], row: number, col: number): number {
  return grid[row]?.[col] ?? 0;
}

function getCageValues(cage: KenKenCage, grid: number[][]): number[] {
  return cage.cells.map((cell) => getValue(grid, cell.row, cell.col));
}

function allNonZero(values: number[]): boolean {
  return values.every((value) => value > 0);
}

function product(values: number[]): number {
  return values.reduce((acc, value) => acc * value, 1);
}

export function isValueInRange(value: number, size: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= size;
}

export function isRowUnique(grid: number[][], row: number): boolean {
  const seen = new Set<number>();

  for (const value of grid[row]) {
    if (value === 0) {
      continue;
    }

    if (seen.has(value)) {
      return false;
    }

    seen.add(value);
  }

  return true;
}

export function isColumnUnique(grid: number[][], col: number): boolean {
  const seen = new Set<number>();

  for (const row of grid) {
    const value = row[col];

    if (value === 0) {
      continue;
    }

    if (seen.has(value)) {
      return false;
    }

    seen.add(value);
  }

  return true;
}

function isEqualCageSatisfied(filledValues: number[], target: number): boolean {
  const [value] = filledValues;
  return value === target;
}

function isAddCageSatisfied(
  filledValues: number[],
  totalCells: number,
  target: number,
  partial: boolean,
): boolean {
  const sum = filledValues.reduce((acc, value) => acc + value, 0);

  if (partial && filledValues.length < totalCells) {
    return sum <= target;
  }

  return sum === target;
}

function isMultiplyCageSatisfied(
  filledValues: number[],
  totalCells: number,
  target: number,
  partial: boolean,
): boolean {
  const currentProduct = product(filledValues);

  if (partial && filledValues.length < totalCells) {
    return currentProduct <= target && target % currentProduct === 0;
  }

  return currentProduct === target;
}

function isDifferenceCageSatisfied(
  values: number[],
  filledValues: number[],
  target: number,
  partial: boolean,
): boolean {
  if (values.length !== 2) {
    return false;
  }

  if (partial && filledValues.length < values.length) {
    return true;
  }

  const [first, second] = values;
  return Math.abs(first - second) === target;
}

function isDivisionCageSatisfied(
  values: number[],
  filledValues: number[],
  target: number,
  partial: boolean,
): boolean {
  if (values.length !== 2) {
    return false;
  }

  if (partial && filledValues.length < values.length) {
    return true;
  }

  const [first, second] = values;
  const max = Math.max(first, second);
  const min = Math.min(first, second);

  return min > 0 && max % min === 0 && max / min === target;
}

export function getCageForCell(
  puzzle: KenKenPuzzleDefinition,
  row: number,
  col: number,
): KenKenCage | undefined {
  return puzzle.cages.find((cage) =>
    cage.cells.some((cell) => cell.row === row && cell.col === col),
  );
}

export function isCageSatisfied(cage: KenKenCage, grid: number[][], partial: boolean): boolean {
  const values = getCageValues(cage, grid);
  const filledValues = values.filter((value) => value > 0);

  if (filledValues.length === 0) {
    return partial;
  }

  if (!partial && !allNonZero(values)) {
    return false;
  }

  switch (cage.operator) {
    case "=":
      return isEqualCageSatisfied(filledValues, cage.target);

    case "+":
      return isAddCageSatisfied(filledValues, values.length, cage.target, partial);

    case "*":
      return isMultiplyCageSatisfied(filledValues, values.length, cage.target, partial);

    case "-":
      return isDifferenceCageSatisfied(values, filledValues, cage.target, partial);

    case "/":
      return isDivisionCageSatisfied(values, filledValues, cage.target, partial);

    default:
      return false;
  }
}

export function isMoveValid(
  puzzle: KenKenPuzzleDefinition,
  currentGrid: number[][],
  row: number,
  col: number,
  value: number,
): boolean {
  if (value === 0) {
    return true;
  }

  if (!isValueInRange(value, puzzle.size)) {
    return false;
  }

  const grid = cloneGrid(currentGrid);
  grid[row][col] = value;

  if (!isRowUnique(grid, row) || !isColumnUnique(grid, col)) {
    return false;
  }

  const cage = getCageForCell(puzzle, row, col);

  if (!cage) {
    return false;
  }

  return isCageSatisfied(cage, grid, true);
}

function isGridFilled(grid: number[][]): boolean {
  return grid.every((row) => row.every((cell) => cell > 0));
}

function matchesProvidedSolution(puzzle: KenKenPuzzleDefinition, grid: number[][]): boolean {
  return grid.every((row, rowIndex) =>
    row.every((value, colIndex) => value === puzzle.solution[rowIndex][colIndex]),
  );
}

export function validateCompletedBoard(puzzle: KenKenPuzzleDefinition, grid: number[][]): boolean {
  if (!isGridFilled(grid)) {
    return false;
  }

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

  for (const cage of puzzle.cages) {
    if (!isCageSatisfied(cage, grid, false)) {
      return false;
    }
  }

  return matchesProvidedSolution(puzzle, grid);
}
