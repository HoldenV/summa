import type { AttemptSyncStatus } from "../attempt/types";
import type { PuzzleDifficulty } from "../puzzle/types";

export type PuzzleResultMode = "daily" | "custom";

export interface CompletedPuzzleRecord {
  puzzleId: string;
  dailyDate: string;
  size: number;
  difficulty: PuzzleDifficulty;
  mode: PuzzleResultMode;
  score: number;
  elapsedSeconds: number;
  mistakes: number;
  hintsUsed: number;
  aidsUsed: number;
  resetsUsed: number;
  recoveriesUsed: number;
  completedAt: number;
}

export interface UserStats {
  totalCompleted: number;
  totalScore: number;
  highestScore: number;
  totalPlaySeconds: number;
  totalMistakes: number;
  totalHintsUsed: number;
  totalAidsUsed: number;
  totalResetsUsed: number;
  totalRecoveriesUsed: number;
  playedDates: string[];
  lastCompletedAt: number | null;
  recentResults: CompletedPuzzleRecord[];
}

export interface PendingScoreEntry extends CompletedPuzzleRecord {
  id: string;
  idempotencyKey: string;
  userId: string;
  displayName: string;
  retryCount: number;
  syncStatus: AttemptSyncStatus;
}
