import { log } from "./logger";

export function reportError(error: unknown, context: Record<string, unknown>): void {
  const message = error instanceof Error ? error.message : "Unknown error";
  log("error", message, context);
}
