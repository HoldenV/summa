import { log } from "./logger";

export function reportError(error: unknown, context: Record<string, unknown>): void {
  if (error && (error as Error).stack) console.error("FULL STACK:", (error as Error).stack);
  const message = error instanceof Error ? error.message : "Unknown error";
  log("error", message, context);
}
