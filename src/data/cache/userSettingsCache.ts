import AsyncStorage from "@react-native-async-storage/async-storage";

import { storageKeys } from "./storageKeys";
import { reportError } from "../observability/errorReporter";

type PersistedAccentName = "obsidian" | "dune" | "forest" | "violet";

export interface PersistedUserSettings {
  accent: PersistedAccentName;
  hapticsEnabled: boolean;
  animationsDisabled: boolean;
  isDeveloper?: boolean;
  lastSettingsSyncedAt: number | null;
}

export async function saveUserSettings(settings: PersistedUserSettings): Promise<void> {
  await AsyncStorage.setItem(storageKeys.userSettings, JSON.stringify(settings));
}

export async function loadUserSettings(): Promise<PersistedUserSettings | null> {
  const raw = await AsyncStorage.getItem(storageKeys.userSettings);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as PersistedUserSettings;
  } catch (error) {
    reportError(error, { stage: "load-user-settings" });
    await AsyncStorage.removeItem(storageKeys.userSettings);
    return null;
  }
}
