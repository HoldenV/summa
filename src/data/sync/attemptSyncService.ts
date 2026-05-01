import type { ClientAttempt } from "../../domain/attempt/types";
import { reportError } from "../observability/errorReporter";
import { submitAttemptToBackend } from "../repositories/attemptRepository";
import type { SyncResult } from "./syncQueueUtils";

export { waitForRetryWindow } from "./syncQueueUtils";

export async function syncAttempt(attempt: ClientAttempt): Promise<SyncResult> {
  try {
    const response = await submitAttemptToBackend(attempt);

    if (response.success) {
      return { success: true, nextRetryCount: attempt.retryCount };
    }

    return {
      success: false,
      rejectedReason: response.rejectedReason,
      nextRetryCount: attempt.retryCount + 1,
    };
  } catch (error) {
    reportError(error, {
      scope: "attempt-sync",
      attemptId: attempt.id,
      retryCount: attempt.retryCount,
    });

    return {
      success: false,
      rejectedReason: "Network error during sync.",
      nextRetryCount: attempt.retryCount + 1,
    };
  }
}
