import type { ClientAttempt } from "../../domain/attempt/types";

export async function submitAttemptToBackend(
  attempt: ClientAttempt,
): Promise<{ success: boolean; rejectedReason?: string }> {
  // Placeholder transport. Replace with Cloudflare Worker endpoint.
  await new Promise((resolve) => setTimeout(resolve, 120));

  if (attempt.metrics.elapsedSeconds < 5) {
    return {
      success: false,
      rejectedReason: "Suspicious solve time rejected by backend checks.",
    };
  }

  return { success: true };
}
