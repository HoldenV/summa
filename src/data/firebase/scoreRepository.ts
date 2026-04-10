import {
  collection,
  doc,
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

export interface LeaderboardEntry {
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
): LeaderboardEntry[] {
  const bestByUserId = new Map<string, ScoreEntry>();

  for (const entry of entries) {
    const existing = bestByUserId.get(entry.userId);
    if (!existing || isBetterScore(entry, existing)) {
      bestByUserId.set(entry.userId, entry);
    }
  }

  return [...bestByUserId.values()]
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
    .slice(0, maxEntries)
    .map((entry, index) => ({
      userId: entry.userId,
      displayName: entry.displayName,
      score: entry.score,
      elapsedSeconds: entry.elapsedSeconds,
      rank: index + 1,
    }));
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

function chunkUserIds(userIds: string[], chunkSize = 30): string[][] {
  const chunks: string[][] = [];

  for (let index = 0; index < userIds.length; index += chunkSize) {
    chunks.push(userIds.slice(index, index + chunkSize));
  }

  return chunks;
}

export async function submitScore(entry: ScoreEntry): Promise<string | null> {
  if (!firebaseFirestore) return null;

  try {
    const scoreRef = doc(
      firebaseFirestore,
      firestoreCollections.scores,
      scoreDocId(entry.userId, entry.puzzleId),
    );
    const userRef = doc(firebaseFirestore, firestoreCollections.users, entry.userId);

    await runTransaction(firebaseFirestore, async (transaction) => {
      const existingSnap = await transaction.get(scoreRef);
      const userSnap = await transaction.get(userRef);
      const nextEntry = {
        ...entry,
        completedAt: entry.completedAt || Date.now(),
      };
      const existingStats = normalizeUserStats(
        (userSnap.data()?.stats as Partial<UserStats> | undefined) ?? null,
      );

      if (!existingSnap.exists()) {
        transaction.set(scoreRef, nextEntry);
        transaction.set(
          userRef,
          {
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
      stage: "submit-score",
      puzzleId: entry.puzzleId,
      userId: entry.userId,
    });
    return null;
  }
}

export async function fetchLeaderboard(
  puzzleId: string,
  maxEntries = 20,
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

    return buildRankedLeaderboardEntries(
      snapshot.docs.map((scoreDoc) => parseScoreEntry(scoreDoc.data() as Record<string, unknown>)),
      maxEntries,
    );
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

  const allIds = [userId, ...friendIds];
  const uniqueIds = [...new Set(allIds)];
  // Firestore 'in' query supports max 30 values
  const queryIds = uniqueIds.slice(0, 30);

  try {
    const scoresRef = collection(firebaseFirestore, firestoreCollections.scores);
    const q = query(
      scoresRef,
      where("userId", "in", queryIds),
      where("puzzleId", "==", puzzleId),
      orderBy("score", "desc"),
      limit(Math.max(maxEntries * LEADERBOARD_OVERSCAN_MULTIPLIER, maxEntries)),
    );

    const snapshot = await getDocs(q);

    return buildRankedLeaderboardEntries(
      snapshot.docs.map((scoreDoc) => parseScoreEntry(scoreDoc.data() as Record<string, unknown>)),
      maxEntries,
    );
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
    const scoresRef = collection(firebaseFirestore, firestoreCollections.scores);
    const snapshots = await Promise.all(
      chunkUserIds(uniqueIds).map((chunk) =>
        getDocs(
          query(
            scoresRef,
            where("userId", "in", chunk),
            where("puzzleId", "==", puzzleId),
            orderBy("score", "desc"),
            limit(Math.max(chunk.length * LEADERBOARD_OVERSCAN_MULTIPLIER, chunk.length)),
          ),
        ),
      ),
    );

    const entries = snapshots.flatMap((snapshot) =>
      snapshot.docs.map((scoreDoc) => parseScoreEntry(scoreDoc.data() as Record<string, unknown>)),
    );

    return buildBestScoresByUser(entries);
  } catch (error) {
    reportError(error, { stage: "fetch-friend-daily-scores", puzzleId });
    return {};
  }
}
