import { create } from "zustand";

import { loadUserSettings, saveUserSettings } from "../data/cache/userSettingsCache";
import { pushUserSettingsToCloud } from "../data/repositories/userSettingsRepository";
import { themeDefaults, useThemeStore } from "./themeStore";

export const appSettingsDefaults = {
  hapticsEnabled: true,
};

interface AppSettingsStoreState {
  hapticsEnabled: boolean;
  lastSettingsSyncedAt: number | null;
  isSyncingSettings: boolean;
  hydrate: () => Promise<void>;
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
      await pushUserSettingsToCloud({
        mode: theme.mode,
        accent: theme.accent,
        hapticsEnabled: state.hapticsEnabled,
      });

      const syncedAt = Date.now();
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
