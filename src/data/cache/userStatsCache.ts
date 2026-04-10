import AsyncStorage from "@react-native-async-storage/async-storage";

import type { UserStats } from "../../domain/account/types";
import { normalizeUserStats } from "../../domain/account/stats";
import { reportError } from "../observability/errorReporter";
import { storageKeys } from "./storageKeys";

export async function saveUserStats(userId: string, stats: UserStats): Promise<void> {
  await AsyncStorage.setItem(storageKeys.userStats(userId), JSON.stringify(stats));
}

export async function loadUserStats(userId: string): Promise<UserStats | null> {
  const raw = await AsyncStorage.getItem(storageKeys.userStats(userId));
  if (!raw) {
    return null;
  }

  try {
    return normalizeUserStats(JSON.parse(raw) as UserStats);
  } catch (error) {
    reportError(error, { stage: "load-user-stats", userId });
    await AsyncStorage.removeItem(storageKeys.userStats(userId));
    return null;
  }
}
