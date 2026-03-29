import type { PuzzleAttemptMetrics } from "../puzzle/types";

export type AttemptSyncStatus = "pending" | "synced" | "failed";

export interface ClientAttempt {
  id: string;
  idempotencyKey: string;
  userId: string;
  puzzleId: string;
  dailyDate: string;
  score: number;
  finalGrid: number[][];
  metrics: PuzzleAttemptMetrics;
  submittedAt: number;
  syncStatus: AttemptSyncStatus;
  retryCount: number;
}

export interface AttemptValidationResult {
  accepted: boolean;
  reason?: string;
  canonicalScore?: number;
}

export interface AttemptSubmissionResult {
  success: boolean;
  rejectedReason?: string;
}
