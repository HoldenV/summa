function backoffDelayMs(retryCount: number): number {
  const base = 750;
  const cappedRetry = Math.min(retryCount, 5);
  return base * 2 ** cappedRetry;
}

export async function waitForRetryWindow(retryCount: number): Promise<void> {
  const waitMs = backoffDelayMs(retryCount);
  await new Promise((resolve) => setTimeout(resolve, waitMs));
}

export interface SyncResult {
  success: boolean;
  rejectedReason?: string;
  nextRetryCount: number;
}

export interface SyncQueueResult<T> {
  nextPending: T[];
  syncedCount: number;
}

interface SyncableItem {
  retryCount: number;
}

export async function processSyncQueue<T extends SyncableItem>(
  items: T[],
  syncFn: (item: T) => Promise<SyncResult>,
): Promise<SyncQueueResult<T>> {
  const nextPending: T[] = [];
  let syncedCount = 0;

  for (const item of items) {
    if (item.retryCount > 0) {
      await waitForRetryWindow(item.retryCount);
    }

    const result = await syncFn(item);

    if (result.success) {
      syncedCount += 1;
      continue;
    }

    nextPending.push({
      ...item,
      retryCount: result.nextRetryCount,
      syncStatus: "failed",
    });
  }

  return { nextPending, syncedCount };
}
