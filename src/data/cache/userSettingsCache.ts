import AsyncStorage from "@react-native-async-storage/async-storage";

import { storageKeys } from "./storageKeys";
import { reportError } from "../observability/errorReporter";

type PersistedAccentName =
  | "slate"
  | "bone"
  | "ember"
  | "verdant"
  | "obsidian"
  | "dune"
  | "forest"
  | "violet";

interface PersistedUserSettings {
  accent: PersistedAccentName;
  isDark?: boolean;
  hapticsEnabled: boolean;
  animationsDisabled: boolean;
  isDeveloper?: boolean;
  lastSettingsSyncedAt: number | null;
  lastSettingsChangedAt?: number;
  hasPendingSettingsSync?: boolean;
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
