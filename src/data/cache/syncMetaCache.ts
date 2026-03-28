import AsyncStorage from "@react-native-async-storage/async-storage";

import { reportError } from "../observability/errorReporter";
import { storageKeys } from "./storageKeys";

export interface SyncMeta {
  lastSyncedAt: number | null;
}

export async function saveSyncMeta(meta: SyncMeta): Promise<void> {
  await AsyncStorage.setItem(storageKeys.syncMeta, JSON.stringify(meta));
}

export async function loadSyncMeta(): Promise<SyncMeta | null> {
  const raw = await AsyncStorage.getItem(storageKeys.syncMeta);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as SyncMeta;
  } catch (error) {
    reportError(error, { stage: "load-sync-meta" });
    await AsyncStorage.removeItem(storageKeys.syncMeta);
    return null;
  }
}
