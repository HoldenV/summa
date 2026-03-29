import { create } from "zustand";

import { loadUserSettings, saveUserSettings } from "../data/cache/userSettingsCache";
import {
  loadUserSettingsFromCloud,
  pushUserSettingsToCloud,
} from "../data/repositories/userSettingsRepository";
import { themeDefaults, useThemeStore } from "./themeStore";

export const appSettingsDefaults = {
  hapticsEnabled: true,
};

interface AppSettingsStoreState {
  hapticsEnabled: boolean;
  lastSettingsSyncedAt: number | null;
  isSyncingSettings: boolean;
  hydrate: () => Promise<void>;
  refreshFromCloud: (userId: string) => Promise<void>;
  setHapticsEnabled: (value: boolean) => Promise<void>;
  persistCurrentSettings: () => Promise<void>;
  syncSettingsToCloud: () => Promise<void>;
  resetToDefaults: () => Promise<void>;
}

async function persistSnapshot(
  hapticsEnabled: boolean,
  lastSettingsSyncedAt: number | null,
): Promise<void> {
  const theme = useThemeStore.getState();
  await saveUserSettings({
    mode: theme.mode,
    accent: theme.accent,
    hapticsEnabled,
    lastSettingsSyncedAt,
  });
}

async function applySnapshot(
  hapticsEnabled: boolean,
  lastSettingsSyncedAt: number | null,
): Promise<void> {
  await persistSnapshot(hapticsEnabled, lastSettingsSyncedAt);
}

export const useAppSettingsStore = create<AppSettingsStoreState>((set, get) => ({
  hapticsEnabled: appSettingsDefaults.hapticsEnabled,
  lastSettingsSyncedAt: null,
  isSyncingSettings: false,

  hydrate: async () => {
    const saved = await loadUserSettings();
    if (!saved) {
      await persistSnapshot(appSettingsDefaults.hapticsEnabled, null);
      return;
    }

    useThemeStore.setState({
      mode: saved.mode,
      accent: saved.accent,
    });

    set({
      hapticsEnabled: saved.hapticsEnabled,
      lastSettingsSyncedAt: saved.lastSettingsSyncedAt,
    });
  },

  refreshFromCloud: async (userId) => {
    const cloudSettings = await loadUserSettingsFromCloud(userId);
    if (!cloudSettings) {
      return;
    }

    useThemeStore.setState({
      mode: cloudSettings.mode,
      accent: cloudSettings.accent,
    });

    set({
      hapticsEnabled: cloudSettings.hapticsEnabled,
      lastSettingsSyncedAt: cloudSettings.lastSettingsSyncedAt,
    });

    await applySnapshot(cloudSettings.hapticsEnabled, cloudSettings.lastSettingsSyncedAt);
  },

  setHapticsEnabled: async (value) => {
    set({ hapticsEnabled: value });
    const state = get();
    await persistSnapshot(value, state.lastSettingsSyncedAt);
  },

  persistCurrentSettings: async () => {
    const state = get();
    await persistSnapshot(state.hapticsEnabled, state.lastSettingsSyncedAt);
  },

  syncSettingsToCloud: async () => {
    const state = get();
    set({ isSyncingSettings: true });

    try {
      const theme = useThemeStore.getState();
      const syncedAt = await pushUserSettingsToCloud({
        mode: theme.mode,
        accent: theme.accent,
        hapticsEnabled: state.hapticsEnabled,
      });

      if (syncedAt == null) {
        set({ isSyncingSettings: false });
        return;
      }

      set({ lastSettingsSyncedAt: syncedAt, isSyncingSettings: false });
      await persistSnapshot(state.hapticsEnabled, syncedAt);
    } catch {
      set({ isSyncingSettings: false });
    }
  },

  resetToDefaults: async () => {
    useThemeStore.setState(themeDefaults);
    set({
      hapticsEnabled: appSettingsDefaults.hapticsEnabled,
      lastSettingsSyncedAt: null,
      isSyncingSettings: false,
    });
    await saveUserSettings({
      mode: themeDefaults.mode,
      accent: themeDefaults.accent,
      hapticsEnabled: appSettingsDefaults.hapticsEnabled,
      lastSettingsSyncedAt: null,
    });
  },
}));
