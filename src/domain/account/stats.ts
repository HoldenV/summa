import type { CompletedPuzzleRecord, PuzzleResultMode, UserStats } from "./types";

const MAX_RECENT_RESULTS = 8;
const DAY_MS = 24 * 60 * 60 * 1000;

function compareAscending(left: string, right: string): number {
  return left.localeCompare(right);
}

function compareDescendingByCompletedAt(
  left: CompletedPuzzleRecord,
  right: CompletedPuzzleRecord,
): number {
  return right.completedAt - left.completedAt;
}

function shiftDate(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function sanitizePositiveNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function sanitizeNullableTimestamp(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function normalizePlayedDates(playedDates: string[] | undefined): string[] {
  return [...new Set((playedDates ?? []).filter(Boolean))].sort(compareAscending);
}

function normalizeRecentResults(
  results: CompletedPuzzleRecord[] | undefined,
): CompletedPuzzleRecord[] {
  return [...(results ?? [])].sort(compareDescendingByCompletedAt).slice(0, MAX_RECENT_RESULTS);
}

export function createEmptyUserStats(): UserStats {
  return {
    totalCompleted: 0,
    totalScore: 0,
    highestScore: 0,
    totalPlaySeconds: 0,
    totalMistakes: 0,
    totalHintsUsed: 0,
    totalAidsUsed: 0,
    totalResetsUsed: 0,
    totalRecoveriesUsed: 0,
    playedDates: [],
    lastCompletedAt: null,
    recentResults: [],
  };
}

export function normalizeUserStats(value: Partial<UserStats> | null | undefined): UserStats {
  const empty = createEmptyUserStats();
  if (!value) {
    return empty;
  }

  return {
    totalCompleted: sanitizePositiveNumber(value.totalCompleted),
    totalScore: sanitizePositiveNumber(value.totalScore),
    highestScore: sanitizePositiveNumber(value.highestScore),
    totalPlaySeconds: sanitizePositiveNumber(value.totalPlaySeconds),
    totalMistakes: sanitizePositiveNumber(value.totalMistakes),
    totalHintsUsed: sanitizePositiveNumber(value.totalHintsUsed),
    totalAidsUsed: sanitizePositiveNumber(value.totalAidsUsed),
    totalResetsUsed: sanitizePositiveNumber(value.totalResetsUsed),
    totalRecoveriesUsed: sanitizePositiveNumber(value.totalRecoveriesUsed),
    playedDates: normalizePlayedDates(value.playedDates),
    lastCompletedAt: sanitizeNullableTimestamp(value.lastCompletedAt),
    recentResults: normalizeRecentResults(value.recentResults),
  };
}

export function inferPuzzleModeFromId(puzzleId: string): PuzzleResultMode {
  return /^puzzle-\d{4}-\d{2}-\d{2}-\d+-[a-z]+$/.test(puzzleId) ? "daily" : "custom";
}

function replaceRecentResult(
  recentResults: CompletedPuzzleRecord[],
  nextResult: CompletedPuzzleRecord,
): CompletedPuzzleRecord[] {
  const withoutCurrentPuzzle = recentResults.filter(
    (result) => result.puzzleId !== nextResult.puzzleId,
  );
  return [nextResult, ...withoutCurrentPuzzle]
    .sort(compareDescendingByCompletedAt)
    .slice(0, MAX_RECENT_RESULTS);
}

export function findRecentResultByPuzzleId(
  stats: UserStats,
  puzzleId: string,
): CompletedPuzzleRecord | undefined {
  return stats.recentResults.find((result) => result.puzzleId === puzzleId);
}

export function mergeResultIntoUserStats(
  stats: UserStats,
  nextResult: CompletedPuzzleRecord,
  previousResult?: CompletedPuzzleRecord | null,
): UserStats {
  const normalizedStats = normalizeUserStats(stats);
  const existingResult =
    previousResult ?? findRecentResultByPuzzleId(normalizedStats, nextResult.puzzleId);
  const isNewPuzzle = existingResult == null;

  const nextPlayedDates = normalizePlayedDates([
    ...normalizedStats.playedDates,
    nextResult.dailyDate,
  ]);

  return normalizeUserStats({
    totalCompleted: normalizedStats.totalCompleted + (isNewPuzzle ? 1 : 0),
    totalScore: normalizedStats.totalScore + nextResult.score - (existingResult?.score ?? 0),
    highestScore: Math.max(normalizedStats.highestScore, nextResult.score),
    totalPlaySeconds:
      normalizedStats.totalPlaySeconds +
      nextResult.elapsedSeconds -
      (existingResult?.elapsedSeconds ?? 0),
    totalMistakes:
      normalizedStats.totalMistakes + nextResult.mistakes - (existingResult?.mistakes ?? 0),
    totalHintsUsed:
      normalizedStats.totalHintsUsed + nextResult.hintsUsed - (existingResult?.hintsUsed ?? 0),
    totalAidsUsed:
      normalizedStats.totalAidsUsed + nextResult.aidsUsed - (existingResult?.aidsUsed ?? 0),
    totalResetsUsed:
      normalizedStats.totalResetsUsed + nextResult.resetsUsed - (existingResult?.resetsUsed ?? 0),
    totalRecoveriesUsed:
      normalizedStats.totalRecoveriesUsed +
      nextResult.recoveriesUsed -
      (existingResult?.recoveriesUsed ?? 0),
    playedDates: nextPlayedDates,
    lastCompletedAt: Math.max(normalizedStats.lastCompletedAt ?? 0, nextResult.completedAt),
    recentResults: replaceRecentResult(normalizedStats.recentResults, nextResult),
  });
}

export function calculateAverageScore(stats: UserStats): number {
  return stats.totalCompleted > 0 ? Math.round(stats.totalScore / stats.totalCompleted) : 0;
}

export function calculateAverageTimeSeconds(stats: UserStats): number {
  return stats.totalCompleted > 0 ? Math.round(stats.totalPlaySeconds / stats.totalCompleted) : 0;
}

export function calculateBestStreak(playedDates: string[]): number {
  if (playedDates.length === 0) {
    return 0;
  }

  const sortedDates = normalizePlayedDates(playedDates);
  let best = 1;
  let current = 1;

  for (let index = 1; index < sortedDates.length; index += 1) {
    if (sortedDates[index] === shiftDate(sortedDates[index - 1], 1)) {
      current += 1;
      best = Math.max(best, current);
      continue;
    }

    current = 1;
  }

  return best;
}

export function calculateCurrentStreak(
  playedDates: string[],
  referenceDate = new Date().toISOString().slice(0, 10),
): number {
  const dateSet = new Set(normalizePlayedDates(playedDates));
  let streak = 0;
  let cursor = referenceDate;

  while (dateSet.has(cursor)) {
    streak += 1;
    cursor = shiftDate(cursor, -1);
  }

  if (streak > 0) {
    return streak;
  }

  const yesterday = shiftDate(referenceDate, -1);
  cursor = yesterday;

  while (dateSet.has(cursor)) {
    streak += 1;
    cursor = shiftDate(cursor, -1);
  }

  return streak;
}

export function formatPlayedDateLabel(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  const now = Date.now();
  const deltaDays = Math.round((now - date.getTime()) / DAY_MS);

  if (deltaDays === 0) {
    return "Today";
  }

  if (deltaDays === 1) {
    return "Yesterday";
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}
