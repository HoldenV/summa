import type { ClientAttempt } from "../../domain/attempt/types";
import { firebaseAuth, firebaseFirestore } from "../firebase/config";
import { attemptDocId, firestoreCollections } from "../firebase/contracts";
import { reportError } from "../observability/errorReporter";
import { doc, getDoc, setDoc } from "firebase/firestore";

const MIN_ACCEPTED_SOLVE_SECONDS = 5;

export async function submitAttemptToBackend(
  attempt: ClientAttempt,
): Promise<{ success: boolean; rejectedReason?: string }> {
  if (attempt.metrics.elapsedSeconds < MIN_ACCEPTED_SOLVE_SECONDS) {
    return {
      success: false,
      rejectedReason: "Suspicious solve time rejected by Firebase sync checks.",
    };
  }

  if (!firebaseFirestore || !firebaseAuth?.currentUser || attempt.userId.startsWith("local-")) {
    return { success: true };
  }

  try {
    const attemptRef = doc(
      firebaseFirestore,
      firestoreCollections.attempts,
      attemptDocId(attempt.userId, attempt.puzzleId),
    );
    const existingAttempt = await getDoc(attemptRef);

    if (existingAttempt.exists()) {
      return { success: true };
    }

    await setDoc(attemptRef, {
      id: attempt.id,
      idempotencyKey: attempt.idempotencyKey,
      userId: attempt.userId,
      puzzleId: attempt.puzzleId,
      dailyDate: attempt.dailyDate,
      score: attempt.score,
      finalGrid: JSON.stringify(attempt.finalGrid),
      metrics: attempt.metrics,
      submittedAt: attempt.submittedAt,
    });

    return { success: true };
  } catch (error) {
    reportError(error, {
      stage: "submit-attempt-to-firebase",
      attemptId: attempt.id,
      puzzleId: attempt.puzzleId,
    });

    return {
      success: false,
      rejectedReason: "Unable to sync attempt to Firebase right now.",
    };
  }
}
