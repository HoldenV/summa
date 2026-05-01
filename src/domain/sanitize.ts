import type { PuzzleDifficulty } from "./puzzle/types";
import type { PuzzleResultMode } from "./account/types";
import { inferPuzzleModeFromId } from "./account/stats";

export function toPositiveNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function toNonNegativeWholeNumber(value: unknown, minimum = 0): number {
  const parsed = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : minimum;
  return Math.max(minimum, parsed);
}

export function toDisplayName(value: unknown): string {
  return typeof value === "string" && value.trim().length > 0 ? value : "Anonymous";
}

export function toDifficulty(value: unknown): PuzzleDifficulty {
  switch (value) {
    case "Easy":
    case "Medium":
    case "Hard":
    case "Expert":
    case "Insane":
      return value;
    default:
      return "Medium";
  }
}

export function toMode(value: unknown, puzzleId: string): PuzzleResultMode {
  if (value === "daily" || value === "custom") {
    return value;
  }

  return inferPuzzleModeFromId(puzzleId);
}
