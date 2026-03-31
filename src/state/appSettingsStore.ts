import { create } from "zustand";

import { loadUserSettings, saveUserSettings } from "../data/cache/userSettingsCache";
import {
  loadUserSettingsFromCloud,
  pushUserSettingsToCloud,
} from "../data/repositories/userSettingsRepository";
import { themeDefaults, useThemeStore } from "./themeStore";

export const appSettingsDefaults = {
  hapticsEnabled: true,
  animationsDisabled: false,
};

interface AppSettingsStoreState {
  hapticsEnabled: boolean;
  animationsDisabled: boolean;
  isDeveloper: boolean;
  lastSettingsSyncedAt: number | null;
  isSyncingSettings: boolean;
  hydrate: () => Promise<void>;
  refreshFromCloud: (userId: string) => Promise<void>;
  setHapticsEnabled: (value: boolean) => Promise<void>;
  setAnimationsDisabled: (value: boolean) => Promise<void>;
  setDeveloper: (value: boolean) => void;
  persistCurrentSettings: () => Promise<void>;
  syncSettingsToCloud: () => Promise<void>;
  resetToDefaults: () => Promise<void>;
}

async function persistSnapshot(
  hapticsEnabled: boolean,
  animationsDisabled: boolean,
  lastSettingsSyncedAt: number | null,
): Promise<void> {
  const theme = useThemeStore.getState();
  await saveUserSettings({
    accent: theme.accent,
    hapticsEnabled,
    animationsDisabled,
    lastSettingsSyncedAt,
  });
}

async function applySnapshot(
  hapticsEnabled: boolean,
  animationsDisabled: boolean,
  lastSettingsSyncedAt: number | null,
): Promise<void> {
  await persistSnapshot(hapticsEnabled, animationsDisabled, lastSettingsSyncedAt);
}

export const useAppSettingsStore = create<AppSettingsStoreState>((set, get) => ({
  hapticsEnabled: appSettingsDefaults.hapticsEnabled,
  animationsDisabled: appSettingsDefaults.animationsDisabled,
  isDeveloper: false,
  lastSettingsSyncedAt: null,
  isSyncingSettings: false,

  hydrate: async () => {
    const saved = await loadUserSettings();
    if (!saved) {
      await persistSnapshot(
        appSettingsDefaults.hapticsEnabled,
        appSettingsDefaults.animationsDisabled,
        null,
      );
      return;
    }

    useThemeStore.setState({
      accent: !["obsidian", "dune", "forest", "violet"].includes(saved.accent as string)
        ? "obsidian"
        : saved.accent,
    });

    set({
      hapticsEnabled: saved.hapticsEnabled,
      animationsDisabled: saved.animationsDisabled ?? appSettingsDefaults.animationsDisabled,
      lastSettingsSyncedAt: saved.lastSettingsSyncedAt,
    });
  },

  refreshFromCloud: async (userId) => {
    const cloudSettings = await loadUserSettingsFromCloud(userId);
    if (!cloudSettings) {
      return;
    }

    useThemeStore.setState({
      accent: !["obsidian", "dune", "forest", "violet"].includes(cloudSettings.accent as string)
        ? "obsidian"
        : cloudSettings.accent,
    });

    set({
      hapticsEnabled: cloudSettings.hapticsEnabled,
      animationsDisabled:
        cloudSettings.animationsDisabled ?? appSettingsDefaults.animationsDisabled,
      lastSettingsSyncedAt: cloudSettings.lastSettingsSyncedAt,
    });

    await applySnapshot(
      cloudSettings.hapticsEnabled,
      cloudSettings.animationsDisabled ?? appSettingsDefaults.animationsDisabled,
      cloudSettings.lastSettingsSyncedAt,
    );
  },

  setHapticsEnabled: async (value) => {
    set({ hapticsEnabled: value });
    const state = get();
    await persistSnapshot(value, state.animationsDisabled, state.lastSettingsSyncedAt);
  },

  setAnimationsDisabled: async (value) => {
    set({ animationsDisabled: value });
    const state = get();
    await persistSnapshot(state.hapticsEnabled, value, state.lastSettingsSyncedAt);
  },

  setDeveloper: (value) => {
    set({ isDeveloper: value });
  },

  persistCurrentSettings: async () => {
    const state = get();
    await persistSnapshot(
      state.hapticsEnabled,
      state.animationsDisabled,
      state.lastSettingsSyncedAt,
    );
  },

  syncSettingsToCloud: async () => {
    const state = get();
    set({ isSyncingSettings: true });

    try {
      const theme = useThemeStore.getState();
      const syncedAt = await pushUserSettingsToCloud({
        accent: theme.accent,
        hapticsEnabled: state.hapticsEnabled,
        animationsDisabled: state.animationsDisabled,
      });

      if (syncedAt == null) {
        set({ isSyncingSettings: false });
        return;
      }

      set({ lastSettingsSyncedAt: syncedAt, isSyncingSettings: false });
      await persistSnapshot(state.hapticsEnabled, state.animationsDisabled, syncedAt);
    } catch {
      set({ isSyncingSettings: false });
    }
  },

  resetToDefaults: async () => {
    useThemeStore.setState(themeDefaults);
    set({
      hapticsEnabled: appSettingsDefaults.hapticsEnabled,
      animationsDisabled: appSettingsDefaults.animationsDisabled,
      isDeveloper: false,
      lastSettingsSyncedAt: null,
      isSyncingSettings: false,
    });
    await saveUserSettings({
      accent: themeDefaults.accent,
      hapticsEnabled: appSettingsDefaults.hapticsEnabled,
      animationsDisabled: appSettingsDefaults.animationsDisabled,
      lastSettingsSyncedAt: null,
    });
  },
}));
