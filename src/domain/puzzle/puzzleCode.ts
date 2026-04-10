import type { PuzzleDefinition, PuzzleDifficulty } from "./types";

export interface ParsedPuzzleCode {
  mode: "daily" | "custom";
  size: number;
  difficulty: PuzzleDifficulty;
  dailyDate?: string;
  seed?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DAILY_EPOCH = "2024-01-01";
const DAILY_DATE_CODE_LENGTH = 5;
const CUSTOM_SEED_LENGTH = 4;

const difficultyToCode: Record<PuzzleDifficulty, string> = {
  Easy: "E",
  Medium: "M",
  Hard: "H",
  Expert: "X",
  Insane: "I",
};

const codeToDifficulty: Record<string, PuzzleDifficulty> = {
  E: "Easy",
  M: "Medium",
  H: "Hard",
  X: "Expert",
  I: "Insane",
};

function extractCustomSeed(puzzleId: string): string | null {
  const shortMatch = /^puzzle-custom-\d+-[a-z]+-([a-z0-9]{4})$/i.exec(puzzleId);
  if (shortMatch) {
    return shortMatch[1].toUpperCase();
  }

  const legacyMatch = /^puzzle-\d{4}-\d{2}-\d{2}-\d+-[a-z]+-(.+)$/i.exec(puzzleId);
  return legacyMatch?.[1] ?? null;
}

function isShortSeed(seed: string): boolean {
  return /^[A-Z0-9]{4}$/.test(seed.trim().toUpperCase());
}

function compactDate(dateKey: string): string {
  return dateKey.replaceAll("-", "");
}

function expandDate(compact: string): string {
  return `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}`;
}

function encodeBase36(value: number, length: number): string {
  return value.toString(36).toUpperCase().padStart(length, "0");
}

function decodeBase36(token: string): number {
  return Number.parseInt(token, 36);
}

function utcMidnightMs(dateKey: string): number {
  return new Date(`${dateKey}T00:00:00.000Z`).getTime();
}

function dateOffsetFromEpoch(dateKey: string): number {
  return Math.round((utcMidnightMs(dateKey) - utcMidnightMs(DAILY_EPOCH)) / DAY_MS);
}

function dateFromOffset(offset: number): string {
  return new Date(utcMidnightMs(DAILY_EPOCH) + offset * DAY_MS).toISOString().slice(0, 10);
}

function normalizedAlphanumericCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function buildPuzzleCode(puzzle: PuzzleDefinition): string {
  const difficultyCode = difficultyToCode[puzzle.difficulty];
  const seed = extractCustomSeed(puzzle.id);

  if (!seed) {
    return `D${encodeBase36(dateOffsetFromEpoch(puzzle.dailyDate), DAILY_DATE_CODE_LENGTH)}`;
  }

  if (isShortSeed(seed)) {
    return `${puzzle.size}${difficultyCode}${seed.toUpperCase()}`;
  }

  return `C-${puzzle.size}-${difficultyCode}-${compactDate(puzzle.dailyDate)}-${seed.toUpperCase()}`;
}

export function parsePuzzleCode(input: string): ParsedPuzzleCode | null {
  const normalized = input.trim().toUpperCase();
  const compact = normalizedAlphanumericCode(input);

  if (compact.length === 1 + DAILY_DATE_CODE_LENGTH && compact.startsWith("D")) {
    return {
      mode: "daily",
      size: 4,
      difficulty: "Medium",
      dailyDate: dateFromOffset(decodeBase36(compact.slice(1))),
    };
  }

  if (compact.length === 2 + CUSTOM_SEED_LENGTH) {
    const size = Number.parseInt(compact[0], 10);
    const difficulty = codeToDifficulty[compact[1]];
    const seed = compact.slice(2);

    if (size >= 3 && size <= 9 && difficulty) {
      return {
        mode: "custom",
        size,
        difficulty,
        seed,
      };
    }
  }

  const legacyMatch = /^([DC])-([3-9])-([EMHXI])-([0-9]{8})(?:-([A-Z0-9-]+))?$/.exec(normalized);
  if (!legacyMatch) {
    return null;
  }

  const [, modeToken, sizeToken, difficultyToken, dateToken, seedToken] = legacyMatch;
  const difficulty = codeToDifficulty[difficultyToken];
  if (!difficulty) {
    return null;
  }

  if (modeToken === "C" && !seedToken) {
    return null;
  }

  return {
    mode: modeToken === "D" ? "daily" : "custom",
    size: Number.parseInt(sizeToken, 10),
    difficulty,
    dailyDate: expandDate(dateToken),
    seed: seedToken?.toLowerCase(),
  };
}
