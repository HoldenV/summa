import type {
  PuzzleDifficulty,
  PuzzleDefinition,
  PuzzleCellPosition,
} from "../../domain/puzzle/types";
import { canSolveLogically, countPuzzleSolutions } from "../../domain/puzzle/logicalSolver";
import { loadDailyPuzzle, saveDailyPuzzle } from "../cache/puzzleCache";

type RandomSource = () => number;
const SHORT_CUSTOM_SEED_PATTERN = /^[A-Z0-9]{4}$/;
const MAX_GENERATION_ATTEMPTS = 36;

function utcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function createCustomPuzzleSeed(): string {
  const seedValue = Math.floor(Math.random() * 36 ** 4);
  return seedValue.toString(36).toUpperCase().padStart(4, "0");
}

function isShortCustomSeed(seedKey: string): boolean {
  return SHORT_CUSTOM_SEED_PATTERN.test(seedKey.trim().toUpperCase());
}

function hashSeed(seed: string): number {
  let hash = 2166136261;

  for (const char of seed) {
    const codePoint = char.codePointAt(0) ?? 0;
    hash ^= codePoint;
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function createDeterministicRandom(seed: string): RandomSource {
  let state = hashSeed(seed) || 0x6d2b79f5;

  return () => {
    state += 0x6d2b79f5;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledRange(size: number, random: RandomSource): number[] {
  const list = Array.from({ length: size }, (_, index) => index + 1);

  for (let index = list.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const temp = list[index];
    list[index] = list[swapIndex];
    list[swapIndex] = temp;
  }

  return list;
}

function buildLatinSolution(size: number, random: RandomSource): number[][] {
  const rowOrder = shuffledRange(size, random).map((value) => value - 1);
  const colOrder = shuffledRange(size, random).map((value) => value - 1);
  const valueOrder = shuffledRange(size, random);

  return rowOrder.map((row) =>
    colOrder.map((col) => {
      const baseValue = ((row + col) % size) + 1;
      return valueOrder[baseValue - 1];
    }),
  );
}

function keyForCell(cell: PuzzleCellPosition): string {
  return `${cell.row},${cell.col}`;
}

function parseCellKey(key: string): PuzzleCellPosition {
  const [row, col] = key.split(",").map((value) => Number.parseInt(value, 10));
  return { row, col };
}

function neighbors(cell: PuzzleCellPosition, size: number): PuzzleCellPosition[] {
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

function difficultyConfig(difficulty: PuzzleDifficulty): {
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

function clampDifficultyConfigForSize(
  config: ReturnType<typeof difficultyConfig>,
  size: number,
): ReturnType<typeof difficultyConfig> {
  if (size <= 4) {
    return config;
  }

  const maxCage = size >= 6 ? Math.min(config.maxCage, 3) : Math.min(config.maxCage, 4);
  return {
    ...config,
    maxCage,
    minCage: Math.min(config.minCage, maxCage),
    allowDivideChance: Math.min(config.allowDivideChance, 0.22),
    allowSubtractChance: Math.min(config.allowSubtractChance, 0.36),
  };
}

function growCage(
  start: PuzzleCellPosition,
  size: number,
  unassigned: Set<string>,
  targetSize: number,
  random: RandomSource,
): PuzzleCellPosition[] {
  const cells: PuzzleCellPosition[] = [start];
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
    const chosenKey = frontierList[Math.floor(random() * frontierList.length)];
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
  difficulty: PuzzleDifficulty,
  random: RandomSource,
): { operator: "+" | "-" | "*" | "/" | "="; target: number } {
  if (values.length === 1) {
    return { operator: "=", target: values[0] };
  }

  const config = difficultyConfig(difficulty);

  if (values.length === 2 && random() < config.allowDivideChance) {
    const max = Math.max(values[0], values[1]);
    const min = Math.min(values[0], values[1]);
    if (min > 0 && max % min === 0) {
      return { operator: "/", target: max / min };
    }
  }

  if (values.length === 2 && random() < config.allowSubtractChance) {
    return { operator: "-", target: Math.abs(values[0] - values[1]) };
  }

  const useMultiply = values.length <= 3 && random() < 0.5;
  if (useMultiply) {
    return { operator: "*", target: values.reduce((acc, value) => acc * value, 1) };
  }

  return { operator: "+", target: values.reduce((acc, value) => acc + value, 0) };
}

function randomIntFromSource(min: number, max: number, random: RandomSource): number {
  return Math.floor(random() * (max - min + 1)) + min;
}

function buildCages(solution: number[][], difficulty: PuzzleDifficulty, random: RandomSource) {
  const size = solution.length;
  const config = clampDifficultyConfigForSize(difficultyConfig(difficulty), size);
  const unassigned = new Set<string>();
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      unassigned.add(`${row},${col}`);
    }
  }

  const cages: PuzzleDefinition["cages"] = [];
  let cageIndex = 0;

  while (unassigned.size > 0) {
    const keys = Array.from(unassigned);
    const start = parseCellKey(keys[Math.floor(random() * keys.length)]);
    const targetSize = randomIntFromSource(config.minCage, config.maxCage, random);
    const cells = growCage(start, size, unassigned, targetSize, random);
    const values = cells.map((cell) => solution[cell.row][cell.col]);
    const { operator, target } = deriveOperationAndTarget(values, difficulty, random);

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

function buildPuzzleRandomSource(
  size: number,
  difficulty: PuzzleDifficulty,
  dailyDate: string,
  seedKey?: string,
  variant = 0,
): RandomSource {
  if (seedKey) {
    const normalizedSeed = seedKey.trim();

    if (isShortCustomSeed(normalizedSeed)) {
      return createDeterministicRandom(
        `custom:${size}:${difficulty}:${normalizedSeed.toUpperCase()}:variant:${variant}`,
      );
    }

    return createDeterministicRandom(
      `legacy-custom:${dailyDate}:${size}:${difficulty}:${normalizedSeed}:variant:${variant}`,
    );
  }

  return createDeterministicRandom(`${dailyDate}:${size}:${difficulty}:variant:${variant}`);
}

function puzzlesMatch(left: PuzzleDefinition, right: PuzzleDefinition): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function buildPuzzleId(
  size: number,
  difficulty: PuzzleDifficulty,
  dateKey: string,
  customSeed: string | null,
): string {
  const difficultySlug = difficulty.toLowerCase();

  if (customSeed == null) {
    return `puzzle-${dateKey}-${size}-${difficultySlug}`;
  }

  if (isShortCustomSeed(customSeed)) {
    return `puzzle-custom-${size}-${difficultySlug}-${customSeed}`;
  }

  return `puzzle-${dateKey}-${size}-${difficultySlug}-${customSeed}`;
}

function buildPuzzleCandidate(
  size: number,
  difficulty: PuzzleDifficulty,
  dateKey: string,
  customSeed: string | null,
  variant: number,
): PuzzleDefinition {
  const random = buildPuzzleRandomSource(
    size,
    difficulty,
    dateKey,
    customSeed ?? undefined,
    variant,
  );
  const solution = buildLatinSolution(size, random);
  const cages = buildCages(solution, difficulty, random);

  return {
    id: buildPuzzleId(size, difficulty, dateKey, customSeed),
    dailyDate: dateKey,
    size,
    difficulty,
    cages,
    solution,
  };
}

export function generatePuzzle(
  size: number,
  difficulty: PuzzleDifficulty,
  dailyDate?: string,
  seedKey?: string,
): PuzzleDefinition {
  const dateKey = dailyDate ?? utcDateKey();
  const providedSeed = seedKey?.trim();
  let customSeed: string | null;

  if (providedSeed != null && providedSeed.length > 0) {
    customSeed = isShortCustomSeed(providedSeed) ? providedSeed.toUpperCase() : providedSeed;
  } else if (dailyDate) {
    customSeed = null;
  } else {
    customSeed = createCustomPuzzleSeed();
  }

  let fallbackPuzzle: PuzzleDefinition | null = null;
  let uniquePuzzle: PuzzleDefinition | null = null;

  for (let variant = 0; variant < MAX_GENERATION_ATTEMPTS; variant += 1) {
    const puzzle = buildPuzzleCandidate(size, difficulty, dateKey, customSeed, variant);
    fallbackPuzzle ??= puzzle;

    if (countPuzzleSolutions(puzzle, 2) !== 1) {
      continue;
    }

    uniquePuzzle ??= puzzle;

    if (canSolveLogically(puzzle)) {
      return puzzle;
    }
  }

  return (
    uniquePuzzle ?? fallbackPuzzle ?? buildPuzzleCandidate(size, difficulty, dateKey, customSeed, 0)
  );
}

export async function getDailyPuzzle(date = new Date()): Promise<PuzzleDefinition> {
  const dailyDate = utcDateKey(date);
  const generatedDailyPuzzle = generatePuzzle(4, "Medium", dailyDate);
  const cached = await loadDailyPuzzle(dailyDate);

  if (cached && puzzlesMatch(cached, generatedDailyPuzzle)) {
    return cached;
  }

  await saveDailyPuzzle(generatedDailyPuzzle);
  return generatedDailyPuzzle;
}
