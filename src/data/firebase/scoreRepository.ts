import { addDoc, collection, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import { nanoid } from "nanoid/non-secure";

import type { PuzzleDifficulty } from "../../domain/puzzle/types";
import { firebaseFirestore } from "./config";
import { firestoreCollections } from "./contracts";

export interface ScoreEntry {
  userId: string;
  displayName: string;
  puzzleId: string;
  dailyDate: string;
  size: number;
  difficulty: PuzzleDifficulty;
  score: number;
  elapsedSeconds: number;
  mistakes: number;
  hintsUsed: number;
  aidsUsed: number;
  resetsUsed: number;
  recoveriesUsed: number;
  completedAt: number;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  score: number;
  elapsedSeconds: number;
  rank: number;
}

export async function submitScore(entry: ScoreEntry): Promise<string | null> {
  if (!firebaseFirestore) return null;

  try {
    const docRef = await addDoc(collection(firebaseFirestore, firestoreCollections.scores), {
      ...entry,
      id: nanoid(10),
      completedAt: Date.now(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Failed to submit score:", error);
    return null;
  }
}

export async function fetchLeaderboard(
  size: number,
  difficulty: PuzzleDifficulty,
  dailyDate: string,
  maxEntries = 20,
): Promise<LeaderboardEntry[]> {
  if (!firebaseFirestore) return [];

  try {
    const scoresRef = collection(firebaseFirestore, firestoreCollections.scores);
    const q = query(
      scoresRef,
      where("size", "==", size),
      where("difficulty", "==", difficulty),
      where("dailyDate", "==", dailyDate),
      orderBy("score", "desc"),
      limit(maxEntries),
    );

    const snapshot = await getDocs(q);

    return snapshot.docs.map((doc, index) => {
      const data = doc.data();
      return {
        userId: data.userId,
        displayName: data.displayName || "Anonymous",
        score: data.score,
        elapsedSeconds: data.elapsedSeconds,
        rank: index + 1,
      };
    });
  } catch (error) {
    console.error("Failed to fetch leaderboard:", error);
    return [];
  }
}

export async function fetchFriendLeaderboard(
  userId: string,
  friendIds: string[],
  size: number,
  difficulty: PuzzleDifficulty,
  dailyDate: string,
  maxEntries = 20,
): Promise<LeaderboardEntry[]> {
  if (!firebaseFirestore) return [];

  const allIds = [userId, ...friendIds];
  // Firestore 'in' query supports max 30 values
  const queryIds = allIds.slice(0, 30);

  try {
    const scoresRef = collection(firebaseFirestore, firestoreCollections.scores);
    const q = query(
      scoresRef,
      where("userId", "in", queryIds),
      where("size", "==", size),
      where("difficulty", "==", difficulty),
      where("dailyDate", "==", dailyDate),
      orderBy("score", "desc"),
      limit(maxEntries),
    );

    const snapshot = await getDocs(q);

    return snapshot.docs.map((doc, index) => {
      const data = doc.data();
      return {
        userId: data.userId,
        displayName: data.displayName || "Anonymous",
        score: data.score,
        elapsedSeconds: data.elapsedSeconds,
        rank: index + 1,
      };
    });
  } catch (error) {
    console.error("Failed to fetch friend leaderboard:", error);
    return [];
  }
}
