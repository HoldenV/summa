import type { PendingScoreEntry } from "../../domain/account/types";
import { reportError } from "../observability/errorReporter";
import { submitScore } from "../firebase/scoreRepository";

export async function syncScore(score: PendingScoreEntry): Promise<{
  success: boolean;
  rejectedReason?: string;
  nextRetryCount: number;
}> {
  try {
    const result = await submitScore(score);

    if (result) {
      return { success: true, nextRetryCount: score.retryCount };
    }

    return {
      success: false,
      rejectedReason: "Unable to sync score to Firebase right now.",
      nextRetryCount: score.retryCount + 1,
    };
  } catch (error) {
    reportError(error, {
      scope: "score-sync",
      puzzleId: score.puzzleId,
      retryCount: score.retryCount,
      userId: score.userId,
    });

    return {
      success: false,
      rejectedReason: "Network error during score sync.",
      nextRetryCount: score.retryCount + 1,
    };
  }
}
