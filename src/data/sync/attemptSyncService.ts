import type { ClientAttempt } from "../../domain/attempt/types";
import { reportError } from "../observability/errorReporter";
import { submitAttemptToBackend } from "../repositories/attemptRepository";

function backoffDelayMs(retryCount: number): number {
  const base = 750;
  const cappedRetry = Math.min(retryCount, 5);
  return base * 2 ** cappedRetry;
}

export async function syncAttempt(attempt: ClientAttempt): Promise<{
  success: boolean;
  rejectedReason?: string;
  nextRetryCount: number;
}> {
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

export async function waitForRetryWindow(retryCount: number): Promise<void> {
  const waitMs = backoffDelayMs(retryCount);
  await new Promise((resolve) => setTimeout(resolve, waitMs));
}
