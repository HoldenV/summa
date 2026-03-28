type LogLevel = "info" | "warn" | "error";

export function log(level: LogLevel, message: string, context?: Record<string, unknown>): void {
  const payload = context ? ` ${JSON.stringify(context)}` : "";
  if (level === "error") {
    console.error(`[summa] ${message}${payload}`);
    return;
  }

  if (level === "warn") {
    console.warn(`[summa] ${message}${payload}`);
    return;
  }

  console.log(`[summa] ${message}${payload}`);
}
