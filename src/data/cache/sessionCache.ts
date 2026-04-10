import AsyncStorage from "@react-native-async-storage/async-storage";

import type { PendingScoreEntry } from "../../domain/account/types";
import type { ClientAttempt } from "../../domain/attempt/types";
import type { PuzzleDefinition } from "../../domain/puzzle/types";
import { reportError } from "../observability/errorReporter";
import { storageKeys } from "./storageKeys";

export interface PersistedPuzzleSession {
  puzzle?: PuzzleDefinition;
  grid: number[][];
  notes?: number[][][];
  excludedNotes?: number[][][];
  struckNotes?: number[][][];
  elapsedSeconds: number;
  hintsUsed: number;
  aidsUsed: number;
  mistakes: number;
  resetsUsed: number;
  recoveriesUsed: number;
}

export async function saveSession(session: PersistedPuzzleSession): Promise<void> {
  await AsyncStorage.setItem(storageKeys.currentSession, JSON.stringify(session));
}

export async function loadSession(): Promise<PersistedPuzzleSession | null> {
  const raw = await AsyncStorage.getItem(storageKeys.currentSession);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as PersistedPuzzleSession;
  } catch (error) {
    reportError(error, { stage: "load-session" });
    await AsyncStorage.removeItem(storageKeys.currentSession);
    return null;
  }
}

export async function clearSession(): Promise<void> {
  await AsyncStorage.removeItem(storageKeys.currentSession);
}

export async function savePendingAttempts(attempts: ClientAttempt[]): Promise<void> {
  await AsyncStorage.setItem(storageKeys.pendingAttempts, JSON.stringify(attempts));
}

export async function loadPendingAttempts(): Promise<ClientAttempt[]> {
  const raw = await AsyncStorage.getItem(storageKeys.pendingAttempts);
  if (!raw) {
    return [];
  }

  try {
    return JSON.parse(raw) as ClientAttempt[];
  } catch (error) {
    reportError(error, { stage: "load-pending-attempts" });
    await AsyncStorage.removeItem(storageKeys.pendingAttempts);
    return [];
  }
}

export async function savePendingScores(scores: PendingScoreEntry[]): Promise<void> {
  await AsyncStorage.setItem(storageKeys.pendingScores, JSON.stringify(scores));
}

export async function loadPendingScores(): Promise<PendingScoreEntry[]> {
  const raw = await AsyncStorage.getItem(storageKeys.pendingScores);
  if (!raw) {
    return [];
  }

  try {
    return JSON.parse(raw) as PendingScoreEntry[];
  } catch (error) {
    reportError(error, { stage: "load-pending-scores" });
    await AsyncStorage.removeItem(storageKeys.pendingScores);
    return [];
  }
}
