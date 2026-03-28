import type {
  KenKenDifficulty,
  KenKenPuzzleDefinition,
  KenKenCellPosition,
} from "../../domain/kenken/types";
import { loadDailyPuzzle, saveDailyPuzzle } from "../cache/puzzleCache";

function utcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function createCustomPuzzleIdSuffix(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function shuffledRange(size: number): number[] {
  const list = Array.from({ length: size }, (_, index) => index + 1);

  for (let index = list.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const temp = list[index];
    list[index] = list[swapIndex];
    list[swapIndex] = temp;
  }

  return list;
}

function buildLatinSolution(size: number): number[][] {
  const rowOrder = shuffledRange(size).map((value) => value - 1);
  const colOrder = shuffledRange(size).map((value) => value - 1);
  const valueOrder = shuffledRange(size);

  return rowOrder.map((row) =>
    colOrder.map((col) => {
      const baseValue = ((row + col) % size) + 1;
      return valueOrder[baseValue - 1];
    }),
  );
}

function keyForCell(cell: KenKenCellPosition): string {
  return `${cell.row},${cell.col}`;
}

function parseCellKey(key: string): KenKenCellPosition {
  const [row, col] = key.split(",").map((value) => Number.parseInt(value, 10));
  return { row, col };
}

function neighbors(cell: KenKenCellPosition, size: number): KenKenCellPosition[] {
  return [
    { row: cell.row - 1, col: cell.col },
    { row: cell.row + 1, col: cell.col },
    { row: cell.row, col: cell.col - 1 },
    { row: cell.row, col: cell.col + 1 },
  ].filter(
    (candidate) =>
      candidate.row >= 0 && candidate.row < size && candidate.col >= 0 && candidate.col < size,
  );
}

function difficultyConfig(difficulty: KenKenDifficulty): {
  minCage: number;
  maxCage: number;
  allowDivideChance: number;
  allowSubtractChance: number;
} {
  switch (difficulty) {
    case "Easy":
      return { minCage: 1, maxCage: 2, allowDivideChance: 0.08, allowSubtractChance: 0.2 };
    case "Medium":
      return { minCage: 1, maxCage: 3, allowDivideChance: 0.16, allowSubtractChance: 0.28 };
    case "Hard":
      return { minCage: 2, maxCage: 3, allowDivideChance: 0.22, allowSubtractChance: 0.34 };
    case "Expert":
      return { minCage: 2, maxCage: 4, allowDivideChance: 0.28, allowSubtractChance: 0.42 };
    case "Insane":
      return { minCage: 2, maxCage: 5, allowDivideChance: 0.34, allowSubtractChance: 0.5 };
    default:
      return { minCage: 1, maxCage: 3, allowDivideChance: 0.2, allowSubtractChance: 0.3 };
  }
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function growCage(
  start: KenKenCellPosition,
  size: number,
  unassigned: Set<string>,
  targetSize: number,
): KenKenCellPosition[] {
  const cells: KenKenCellPosition[] = [start];
  unassigned.delete(keyForCell(start));

  const frontier = new Set<string>();
  for (const neighbor of neighbors(start, size)) {
    const neighborKey = keyForCell(neighbor);
    if (unassigned.has(neighborKey)) {
      frontier.add(neighborKey);
    }
  }

  while (cells.length < targetSize && frontier.size > 0) {
    const frontierList = Array.from(frontier);
    const chosenKey = frontierList[Math.floor(Math.random() * frontierList.length)];
    frontier.delete(chosenKey);

    if (!unassigned.has(chosenKey)) {
      continue;
    }

    const chosenCell = parseCellKey(chosenKey);
    cells.push(chosenCell);
    unassigned.delete(chosenKey);

    for (const neighbor of neighbors(chosenCell, size)) {
      const neighborKey = keyForCell(neighbor);
      if (unassigned.has(neighborKey)) {
        frontier.add(neighborKey);
      }
    }
  }

  return cells;
}

function deriveOperationAndTarget(
  values: number[],
  difficulty: KenKenDifficulty,
): { operator: "+" | "-" | "*" | "/" | "="; target: number } {
  if (values.length === 1) {
    return { operator: "=", target: values[0] };
  }

  const config = difficultyConfig(difficulty);

  if (values.length === 2 && Math.random() < config.allowDivideChance) {
    const max = Math.max(values[0], values[1]);
    const min = Math.min(values[0], values[1]);
    if (min > 0 && max % min === 0) {
      return { operator: "/", target: max / min };
    }
  }

  if (values.length === 2 && Math.random() < config.allowSubtractChance) {
    return { operator: "-", target: Math.abs(values[0] - values[1]) };
  }

  const useMultiply = values.length <= 3 && Math.random() < 0.5;
  if (useMultiply) {
    return { operator: "*", target: values.reduce((acc, value) => acc * value, 1) };
  }

  return { operator: "+", target: values.reduce((acc, value) => acc + value, 0) };
}

function buildCages(solution: number[][], difficulty: KenKenDifficulty) {
  const size = solution.length;
  const config = difficultyConfig(difficulty);
  const unassigned = new Set<string>();
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      unassigned.add(`${row},${col}`);
    }
  }

  const cages: KenKenPuzzleDefinition["cages"] = [];
  let cageIndex = 0;

  while (unassigned.size > 0) {
    const keys = Array.from(unassigned);
    const start = parseCellKey(keys[Math.floor(Math.random() * keys.length)]);
    const targetSize = randomInt(config.minCage, config.maxCage);
    const cells = growCage(start, size, unassigned, targetSize);
    const values = cells.map((cell) => solution[cell.row][cell.col]);
    const { operator, target } = deriveOperationAndTarget(values, difficulty);

    cages.push({
      id: `C${cageIndex}`,
      target,
      operator,
      cells,
    });

    cageIndex += 1;
  }

  return cages;
}

export function generatePuzzle(
  size: number,
  difficulty: KenKenDifficulty,
  dailyDate?: string,
): KenKenPuzzleDefinition {
  const solution = buildLatinSolution(size);
  const cages = buildCages(solution, difficulty);
  const dateKey = dailyDate ?? utcDateKey();
  const difficultySlug = difficulty.toLowerCase();
  const id = dailyDate
    ? `puzzle-${dateKey}-${size}-${difficultySlug}`
    : `puzzle-${dateKey}-${size}-${difficultySlug}-${createCustomPuzzleIdSuffix()}`;

  return {
    id,
    dailyDate: dateKey,
    size,
    difficulty,
    cages,
    solution,
  };
}

export async function getDailyPuzzle(date = new Date()): Promise<KenKenPuzzleDefinition> {
  const dailyDate = utcDateKey(date);
  const cached = await loadDailyPuzzle(dailyDate);
  if (cached) {
    return cached;
  }

  const dailyPuzzle = generatePuzzle(4, "Medium", dailyDate);

  await saveDailyPuzzle(dailyPuzzle);
  return dailyPuzzle;
}
