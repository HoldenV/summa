import type { PuzzleCage, PuzzleDefinition } from "./types";

function cloneGrid(grid: number[][]): number[][] {
  return grid.map((row) => [...row]);
}

function getValue(grid: number[][], row: number, col: number): number {
  return grid[row]?.[col] ?? 0;
}

function getCageValues(cage: PuzzleCage, grid: number[][]): number[] {
  return cage.cells.map((cell) => getValue(grid, cell.row, cell.col));
}

function allNonZero(values: number[]): boolean {
  return values.every((value) => value > 0);
}

function product(values: number[]): number {
  return values.reduce((acc, value) => acc * value, 1);
}

function isValueInRange(value: number, size: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= size;
}

function canReachAddition(remainingCells: number, remainingTarget: number, size: number): boolean {
  const memo = new Map<string, boolean>();

  const search = (cellsLeft: number, targetLeft: number): boolean => {
    if (cellsLeft === 0) {
      return targetLeft === 0;
    }

    if (targetLeft < cellsLeft || targetLeft > cellsLeft * size) {
      return false;
    }

    const key = `${cellsLeft}:${targetLeft}`;
    const memoized = memo.get(key);
    if (memoized != null) {
      return memoized;
    }

    for (let value = 1; value <= size; value += 1) {
      if (value > targetLeft) {
        break;
      }

      if (search(cellsLeft - 1, targetLeft - value)) {
        memo.set(key, true);
        return true;
      }
    }

    memo.set(key, false);
    return false;
  };

  return search(remainingCells, remainingTarget);
}

function canReachMultiplication(
  remainingCells: number,
  remainingTarget: number,
  size: number,
): boolean {
  const memo = new Map<string, boolean>();

  const search = (cellsLeft: number, targetLeft: number): boolean => {
    if (cellsLeft === 0) {
      return targetLeft === 1;
    }

    if (targetLeft < 1 || targetLeft > size ** cellsLeft) {
      return false;
    }

    const key = `${cellsLeft}:${targetLeft}`;
    const memoized = memo.get(key);
    if (memoized != null) {
      return memoized;
    }

    for (let value = 1; value <= size; value += 1) {
      if (targetLeft % value !== 0) {
        continue;
      }

      if (search(cellsLeft - 1, targetLeft / value)) {
        memo.set(key, true);
        return true;
      }
    }

    memo.set(key, false);
    return false;
  };

  return search(remainingCells, remainingTarget);
}

function hasDifferencePartner(value: number, target: number, size: number): boolean {
  return value + target <= size || value - target >= 1;
}

function hasDivisionPartner(value: number, target: number, size: number): boolean {
  return value * target <= size || (value % target === 0 && value / target >= 1);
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
  size?: number,
): boolean {
  const sum = filledValues.reduce((acc, value) => acc + value, 0);

  if (partial && filledValues.length < totalCells) {
    const remainingCells = totalCells - filledValues.length;
    if (sum > target || size == null) {
      return false;
    }

    return canReachAddition(remainingCells, target - sum, size);
  }

  return sum === target;
}

function isMultiplyCageSatisfied(
  filledValues: number[],
  totalCells: number,
  target: number,
  partial: boolean,
  size?: number,
): boolean {
  const currentProduct = product(filledValues);

  if (partial && filledValues.length < totalCells) {
    const remainingCells = totalCells - filledValues.length;
    if (currentProduct > target || target % currentProduct !== 0 || size == null) {
      return false;
    }

    return canReachMultiplication(remainingCells, target / currentProduct, size);
  }

  return currentProduct === target;
}

function isDifferenceCageSatisfied(
  values: number[],
  filledValues: number[],
  target: number,
  partial: boolean,
  size?: number,
): boolean {
  if (values.length !== 2) {
    return false;
  }

  if (partial && filledValues.length < values.length) {
    return (
      filledValues.length === 0 ||
      (size != null && hasDifferencePartner(filledValues[0], target, size))
    );
  }

  const [first, second] = values;
  return Math.abs(first - second) === target;
}

function isDivisionCageSatisfied(
  values: number[],
  filledValues: number[],
  target: number,
  partial: boolean,
  size?: number,
): boolean {
  if (values.length !== 2) {
    return false;
  }

  if (partial && filledValues.length < values.length) {
    return (
      filledValues.length === 0 ||
      (size != null && hasDivisionPartner(filledValues[0], target, size))
    );
  }

  const [first, second] = values;
  const max = Math.max(first, second);
  const min = Math.min(first, second);

  return min > 0 && max % min === 0 && max / min === target;
}

export function getCageForCell(
  puzzle: PuzzleDefinition,
  row: number,
  col: number,
): PuzzleCage | undefined {
  return puzzle.cages.find((cage) =>
    cage.cells.some((cell) => cell.row === row && cell.col === col),
  );
}

export function isCageSatisfied(
  cage: PuzzleCage,
  grid: number[][],
  partial: boolean,
  size?: number,
): boolean {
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
      return isAddCageSatisfied(filledValues, values.length, cage.target, partial, size);

    case "*":
      return isMultiplyCageSatisfied(filledValues, values.length, cage.target, partial, size);

    case "-":
      return isDifferenceCageSatisfied(values, filledValues, cage.target, partial, size);

    case "/":
      return isDivisionCageSatisfied(values, filledValues, cage.target, partial, size);

    default:
      return false;
  }
}

export function isMoveValid(
  puzzle: PuzzleDefinition,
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

  return isCageSatisfied(cage, grid, true, puzzle.size);
}

function isGridFilled(grid: number[][]): boolean {
  return grid.every((row) => row.every((cell) => cell > 0));
}

function matchesProvidedSolution(puzzle: PuzzleDefinition, grid: number[][]): boolean {
  return grid.every((row, rowIndex) =>
    row.every((value, colIndex) => value === puzzle.solution[rowIndex][colIndex]),
  );
}

export function validateCompletedBoard(puzzle: PuzzleDefinition, grid: number[][]): boolean {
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
