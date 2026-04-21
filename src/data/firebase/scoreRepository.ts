import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  where,
} from "firebase/firestore";

import {
  inferPuzzleModeFromId,
  mergeResultIntoUserStats,
  normalizeUserStats,
} from "../../domain/account/stats";
import type { CompletedPuzzleRecord, UserStats } from "../../domain/account/types";
import type { PuzzleDifficulty } from "../../domain/puzzle/types";
import { firebaseFirestore } from "./config";
import { firestoreCollections, scoreDocId } from "./contracts";
import { reportError } from "../observability/errorReporter";

export interface ScoreEntry extends CompletedPuzzleRecord {
  userId: string;
  displayName: string;
}

interface LeaderboardEntry {
  userId: string;
  displayName: string;
  score: number;
  elapsedSeconds: number;
  rank: number;
}

const LEADERBOARD_OVERSCAN_MULTIPLIER = 4;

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

export function buildRankedLeaderboardEntries(
  entries: ScoreEntry[],
  maxEntries = 20,
  focusUserId?: string,
): LeaderboardEntry[] {
  const bestByUserId = new Map<string, ScoreEntry>();

  for (const entry of entries) {
    const existing = bestByUserId.get(entry.userId);
    if (!existing || isBetterScore(entry, existing)) {
      bestByUserId.set(entry.userId, entry);
    }
  }

  const ranked = [...bestByUserId.values()]
    .sort((left, right) => {
      if (left.score !== right.score) {
        return right.score - left.score;
      }

      if (left.elapsedSeconds !== right.elapsedSeconds) {
        return left.elapsedSeconds - right.elapsedSeconds;
      }

      if (left.mistakes !== right.mistakes) {
        return left.mistakes - right.mistakes;
      }

      return left.completedAt - right.completedAt;
    })
    .map((entry, index) => ({
      userId: entry.userId,
      displayName: entry.displayName,
      score: entry.score,
      elapsedSeconds: entry.elapsedSeconds,
      rank: index + 1,
    }));

  if (!focusUserId) {
    return ranked.slice(0, maxEntries);
  }

  const focusEntry = ranked.find((entry) => entry.userId === focusUserId);
  if (!focusEntry || focusEntry.rank <= maxEntries) {
    return ranked.slice(0, maxEntries);
  }

  if (maxEntries <= 1) {
    return [focusEntry];
  }

  return [...ranked.slice(0, maxEntries - 1), focusEntry];
}

export function buildBestScoresByUser(entries: ScoreEntry[]): Record<string, number> {
  const bestByUserId = new Map<string, ScoreEntry>();

  for (const entry of entries) {
    const existing = bestByUserId.get(entry.userId);
    if (!existing || isBetterScore(entry, existing)) {
      bestByUserId.set(entry.userId, entry);
    }
  }

  return Object.fromEntries(
    [...bestByUserId.entries()].map(([userId, entry]) => [userId, entry.score]),
  );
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

function chunkUserIds(userIds: string[], chunkSize = 30): string[][] {
  const chunks: string[][] = [];

  for (let index = 0; index < userIds.length; index += chunkSize) {
    chunks.push(userIds.slice(index, index + chunkSize));
  }

  return chunks;
}

async function fetchScoresForUsersOnPuzzle(
  userIds: string[],
  puzzleId: string,
  maxEntries: number,
): Promise<ScoreEntry[]> {
  if (!firebaseFirestore || userIds.length === 0) {
    return [];
  }

  const scoresRef = collection(firebaseFirestore, firestoreCollections.scores);
  const snapshots = await Promise.all(
    chunkUserIds(userIds).map((chunk) =>
      getDocs(
        query(
          scoresRef,
          where("userId", "in", chunk),
          where("puzzleId", "==", puzzleId),
          orderBy("score", "desc"),
          limit(
            Math.max(
              maxEntries * LEADERBOARD_OVERSCAN_MULTIPLIER,
              chunk.length * LEADERBOARD_OVERSCAN_MULTIPLIER,
            ),
          ),
        ),
      ),
    ),
  );

  return snapshots.flatMap((snapshot) =>
    snapshot.docs.map((scoreDoc) => parseScoreEntry(scoreDoc.data() as Record<string, unknown>)),
  );
}

export async function submitScore(entry: ScoreEntry): Promise<string | null> {
  if (!firebaseFirestore) return null;

  const nextEntry = normalizeScoreEntryForWrite(entry);
  const scoreRef = doc(
    firebaseFirestore,
    firestoreCollections.scores,
    scoreDocId(nextEntry.userId, nextEntry.puzzleId),
  );
  const userRef = doc(firebaseFirestore, firestoreCollections.users, nextEntry.userId);

  try {
    await runTransaction(firebaseFirestore, async (transaction) => {
      const existingSnap = await transaction.get(scoreRef);
      const userSnap = await transaction.get(userRef);
      const existingStats = normalizeUserStats(
        (userSnap.data()?.stats as Partial<UserStats> | undefined) ?? null,
      );

      if (!existingSnap.exists()) {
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

      const existingEntry = parseScoreEntry(existingSnap.data() as Record<string, unknown>);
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

    // If user stats update is blocked by rules/data shape, still persist the score
    // so puzzle leaderboards remain accurate.
    try {
      await runTransaction(firebaseFirestore, async (transaction) => {
        const existingSnap = await transaction.get(scoreRef);

        if (!existingSnap.exists()) {
          transaction.set(scoreRef, nextEntry);
          return;
        }

        const existingEntry = parseScoreEntry(existingSnap.data() as Record<string, unknown>);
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

export async function fetchLeaderboard(
  puzzleId: string,
  maxEntries = 20,
  focusUserId?: string,
): Promise<LeaderboardEntry[]> {
  if (!firebaseFirestore) return [];

  try {
    const scoresRef = collection(firebaseFirestore, firestoreCollections.scores);
    const q = query(
      scoresRef,
      where("puzzleId", "==", puzzleId),
      orderBy("score", "desc"),
      limit(Math.max(maxEntries * LEADERBOARD_OVERSCAN_MULTIPLIER, maxEntries)),
    );

    const snapshot = await getDocs(q);
    const entries = snapshot.docs.map((scoreDoc) =>
      parseScoreEntry(scoreDoc.data() as Record<string, unknown>),
    );

    if (focusUserId && !entries.some((entry) => entry.userId === focusUserId)) {
      const focusScoreRef = doc(
        firebaseFirestore,
        firestoreCollections.scores,
        scoreDocId(focusUserId, puzzleId),
      );
      const focusScoreSnap = await getDoc(focusScoreRef);
      if (focusScoreSnap.exists()) {
        entries.push(parseScoreEntry(focusScoreSnap.data() as Record<string, unknown>));
      }
    }

    return buildRankedLeaderboardEntries(entries, maxEntries, focusUserId);
  } catch (error) {
    reportError(error, { stage: "fetch-leaderboard", puzzleId });
    return [];
  }
}

export async function fetchFriendLeaderboard(
  userId: string,
  friendIds: string[],
  puzzleId: string,
  maxEntries = 20,
): Promise<LeaderboardEntry[]> {
  if (!firebaseFirestore) return [];

  const uniqueIds = [...new Set([userId, ...friendIds])].filter((value) => value.length > 0);
  if (uniqueIds.length === 0) {
    return [];
  }

  try {
    const entries = await fetchScoresForUsersOnPuzzle(uniqueIds, puzzleId, maxEntries);

    return buildRankedLeaderboardEntries(entries, maxEntries);
  } catch (error) {
    reportError(error, { stage: "fetch-friend-leaderboard", puzzleId, userId });
    return [];
  }
}

export async function fetchBestScoresForUsersOnPuzzle(
  userIds: string[],
  puzzleId: string,
): Promise<Record<string, number>> {
  if (!firebaseFirestore || userIds.length === 0) {
    return {};
  }

  const uniqueIds = [...new Set(userIds)].filter((value) => value.length > 0);
  if (uniqueIds.length === 0) {
    return {};
  }

  try {
    const entries = await fetchScoresForUsersOnPuzzle(
      uniqueIds,
      puzzleId,
      Math.max(uniqueIds.length, 20),
    );

    return buildBestScoresByUser(entries);
  } catch (error) {
    reportError(error, { stage: "fetch-friend-daily-scores", puzzleId });
    return {};
  }
}
