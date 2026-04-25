import { doc, runTransaction } from "firebase/firestore";

import {
  inferPuzzleModeFromId,
  mergeResultIntoUserStats,
  normalizeUserStats,
} from "../../domain/account/stats";
import type { CompletedPuzzleRecord, UserStats } from "../../domain/account/types";
import type { PuzzleDifficulty } from "../../domain/puzzle/types";
import { reportError } from "../observability/errorReporter";
import { firebaseFirestore } from "./config";
import { firestoreCollections, scoreDocId } from "./contracts";

interface ScoreEntry extends CompletedPuzzleRecord {
  userId: string;
  displayName: string;
}

function toPositiveNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function toDisplayName(value: unknown): string {
  return typeof value === "string" && value.trim().length > 0 ? value : "Anonymous";
}

function toNonNegativeWholeNumber(value: unknown, minimum = 0): number {
  const parsed = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : minimum;
  return Math.max(minimum, parsed);
}

function toDifficulty(value: unknown): PuzzleDifficulty {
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

function toMode(value: unknown, puzzleId: string): CompletedPuzzleRecord["mode"] {
  if (value === "daily" || value === "custom") {
    return value;
  }

  return inferPuzzleModeFromId(puzzleId);
}

function isBetterScore(next: ScoreEntry, previous: ScoreEntry): boolean {
  if (next.score !== previous.score) {
    return next.score > previous.score;
  }

  if (next.elapsedSeconds !== previous.elapsedSeconds) {
    return next.elapsedSeconds < previous.elapsedSeconds;
  }

  if (next.mistakes !== previous.mistakes) {
    return next.mistakes < previous.mistakes;
  }

  return next.completedAt < previous.completedAt;
}

function toCompletedPuzzleRecord(entry: ScoreEntry): CompletedPuzzleRecord {
  return {
    puzzleId: entry.puzzleId,
    dailyDate: entry.dailyDate,
    size: entry.size,
    difficulty: entry.difficulty,
    mode: entry.mode,
    score: entry.score,
    elapsedSeconds: entry.elapsedSeconds,
    mistakes: entry.mistakes,
    hintsUsed: entry.hintsUsed,
    aidsUsed: entry.aidsUsed,
    resetsUsed: entry.resetsUsed,
    recoveriesUsed: entry.recoveriesUsed,
    completedAt: entry.completedAt,
  };
}

function parseScoreEntry(value: Record<string, unknown>): ScoreEntry {
  const puzzleId = typeof value.puzzleId === "string" ? value.puzzleId : "";
  return {
    userId: typeof value.userId === "string" ? value.userId : "",
    displayName: toDisplayName(value.displayName),
    puzzleId,
    dailyDate: typeof value.dailyDate === "string" ? value.dailyDate : "",
    size: toPositiveNumber(value.size),
    difficulty: toDifficulty(value.difficulty),
    mode: toMode(value.mode, puzzleId),
    score: toPositiveNumber(value.score),
    elapsedSeconds: toPositiveNumber(value.elapsedSeconds),
    mistakes: toPositiveNumber(value.mistakes),
    hintsUsed: toPositiveNumber(value.hintsUsed),
    aidsUsed: toPositiveNumber(value.aidsUsed),
    resetsUsed: toPositiveNumber(value.resetsUsed),
    recoveriesUsed: toPositiveNumber(value.recoveriesUsed),
    completedAt: toPositiveNumber(value.completedAt),
  };
}

function normalizeScoreEntryForWrite(entry: ScoreEntry): ScoreEntry {
  const puzzleId = typeof entry.puzzleId === "string" ? entry.puzzleId : "";

  return {
    userId: entry.userId,
    displayName: toDisplayName(entry.displayName),
    puzzleId,
    dailyDate: typeof entry.dailyDate === "string" ? entry.dailyDate : "",
    size: toNonNegativeWholeNumber(entry.size),
    difficulty: toDifficulty(entry.difficulty),
    mode: toMode(entry.mode, puzzleId),
    score: toNonNegativeWholeNumber(entry.score),
    elapsedSeconds: toNonNegativeWholeNumber(entry.elapsedSeconds, 1),
    mistakes: toNonNegativeWholeNumber(entry.mistakes),
    hintsUsed: toNonNegativeWholeNumber(entry.hintsUsed),
    aidsUsed: toNonNegativeWholeNumber(entry.aidsUsed),
    resetsUsed: toNonNegativeWholeNumber(entry.resetsUsed),
    recoveriesUsed: toNonNegativeWholeNumber(entry.recoveriesUsed),
    completedAt: toNonNegativeWholeNumber(entry.completedAt) || Date.now(),
  };
}

export async function submitScore(entry: ScoreEntry): Promise<string | null> {
  if (!firebaseFirestore) {
    return null;
  }

  const nextEntry = normalizeScoreEntryForWrite(entry);
  const scoreRef = doc(
    firebaseFirestore,
    firestoreCollections.scores,
    scoreDocId(nextEntry.userId, nextEntry.puzzleId),
  );
  const userRef = doc(firebaseFirestore, firestoreCollections.users, nextEntry.userId);

  try {
    await runTransaction(firebaseFirestore, async (transaction) => {
      const existingScoreSnap = await transaction.get(scoreRef);
      const userSnap = await transaction.get(userRef);
      const existingStats = normalizeUserStats(
        (userSnap.data()?.stats as Partial<UserStats> | undefined) ?? null,
      );

      if (!existingScoreSnap.exists()) {
        transaction.set(scoreRef, nextEntry);
        transaction.set(
          userRef,
          {
            id: nextEntry.userId,
            stats: mergeResultIntoUserStats(existingStats, toCompletedPuzzleRecord(nextEntry)),
            updatedAt: nextEntry.completedAt,
          },
          { merge: true },
        );
        return;
      }

      const existingEntry = parseScoreEntry(existingScoreSnap.data() as Record<string, unknown>);

      if (isBetterScore(nextEntry, existingEntry)) {
        transaction.set(scoreRef, nextEntry);
        transaction.set(
          userRef,
          {
            id: nextEntry.userId,
            stats: mergeResultIntoUserStats(
              existingStats,
              toCompletedPuzzleRecord(nextEntry),
              toCompletedPuzzleRecord(existingEntry),
            ),
            updatedAt: nextEntry.completedAt,
          },
          { merge: true },
        );
      }
    });

    return scoreRef.id;
  } catch (error) {
    reportError(error, {
      stage: "submit-score-with-user-stats",
      puzzleId: nextEntry.puzzleId,
      userId: nextEntry.userId,
    });

    try {
      await runTransaction(firebaseFirestore, async (transaction) => {
        const existingScoreSnap = await transaction.get(scoreRef);

        if (!existingScoreSnap.exists()) {
          transaction.set(scoreRef, nextEntry);
          return;
        }

        const existingEntry = parseScoreEntry(existingScoreSnap.data() as Record<string, unknown>);

        if (isBetterScore(nextEntry, existingEntry)) {
          transaction.set(scoreRef, nextEntry);
        }
      });

      return scoreRef.id;
    } catch (fallbackError) {
      reportError(fallbackError, {
        stage: "submit-score",
        puzzleId: nextEntry.puzzleId,
        userId: nextEntry.userId,
      });
      return null;
    }
  }
}
