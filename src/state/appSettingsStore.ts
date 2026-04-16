import { create } from "zustand";

import { loadUserSettings, saveUserSettings } from "../data/cache/userSettingsCache";
import {
  loadUserSettingsFromCloud,
  pushUserSettingsToCloud,
} from "../data/repositories/userSettingsRepository";
import { themeDefaults, type AccentName, useThemeStore } from "./themeStore";

const validAccents = new Set<AccentName>(["slate", "bone", "ember", "verdant"]);

function sanitizeAccent(accent: unknown): AccentName {
  if (typeof accent === "string" && validAccents.has(accent as AccentName)) {
    return accent as AccentName;
  }

  return "slate";
}

export const appSettingsDefaults = {
  hapticsEnabled: true,
  animationsDisabled: false,
  isDeveloper: false,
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
  isDeveloper: boolean,
  lastSettingsSyncedAt: number | null,
): Promise<void> {
  const theme = useThemeStore.getState();
  await saveUserSettings({
    accent: theme.accent,
    isDark: theme.isDark,
    hapticsEnabled,
    animationsDisabled,
    isDeveloper,
    lastSettingsSyncedAt,
  });
}

async function applySnapshot(
  hapticsEnabled: boolean,
  animationsDisabled: boolean,
  isDeveloper: boolean,
  lastSettingsSyncedAt: number | null,
): Promise<void> {
  await persistSnapshot(hapticsEnabled, animationsDisabled, isDeveloper, lastSettingsSyncedAt);
}

export const useAppSettingsStore = create<AppSettingsStoreState>((set, get) => ({
  hapticsEnabled: appSettingsDefaults.hapticsEnabled,
  animationsDisabled: appSettingsDefaults.animationsDisabled,
  isDeveloper: appSettingsDefaults.isDeveloper,
  lastSettingsSyncedAt: null,
  isSyncingSettings: false,

  hydrate: async () => {
    const saved = await loadUserSettings();
    if (!saved) {
      await persistSnapshot(
        appSettingsDefaults.hapticsEnabled,
        appSettingsDefaults.animationsDisabled,
        appSettingsDefaults.isDeveloper,
        null,
      );
      return;
    }

    useThemeStore.setState({
      accent: sanitizeAccent(saved.accent),
      isDark: saved.isDark ?? themeDefaults.isDark,
    });

    set({
      hapticsEnabled: saved.hapticsEnabled,
      animationsDisabled: saved.animationsDisabled ?? appSettingsDefaults.animationsDisabled,
      isDeveloper: saved.isDeveloper ?? appSettingsDefaults.isDeveloper,
      lastSettingsSyncedAt: saved.lastSettingsSyncedAt,
    });
  },

  refreshFromCloud: async (userId) => {
    const cloudSettings = await loadUserSettingsFromCloud(userId);
    if (!cloudSettings) {
      return;
    }

    useThemeStore.setState({
      accent: sanitizeAccent(cloudSettings.accent),
      isDark: cloudSettings.isDark ?? themeDefaults.isDark,
    });

    set({
      hapticsEnabled: cloudSettings.hapticsEnabled,
      animationsDisabled:
        cloudSettings.animationsDisabled ?? appSettingsDefaults.animationsDisabled,
      isDeveloper: cloudSettings.isDeveloper ?? appSettingsDefaults.isDeveloper,
      lastSettingsSyncedAt: cloudSettings.lastSettingsSyncedAt,
    });

    await applySnapshot(
      cloudSettings.hapticsEnabled,
      cloudSettings.animationsDisabled ?? appSettingsDefaults.animationsDisabled,
      cloudSettings.isDeveloper ?? appSettingsDefaults.isDeveloper,
      cloudSettings.lastSettingsSyncedAt,
    );
  },

  setHapticsEnabled: async (value) => {
    set({ hapticsEnabled: value });
    const state = get();
    await persistSnapshot(
      value,
      state.animationsDisabled,
      state.isDeveloper,
      state.lastSettingsSyncedAt,
    );
  },

  setAnimationsDisabled: async (value) => {
    set({ animationsDisabled: value });
    const state = get();
    await persistSnapshot(
      state.hapticsEnabled,
      value,
      state.isDeveloper,
      state.lastSettingsSyncedAt,
    );
  },

  setDeveloper: (value) => {
    set({ isDeveloper: value });
    const state = get();
    void persistSnapshot(
      state.hapticsEnabled,
      state.animationsDisabled,
      value,
      state.lastSettingsSyncedAt,
    );
  },

  persistCurrentSettings: async () => {
    const state = get();
    await persistSnapshot(
      state.hapticsEnabled,
      state.animationsDisabled,
      state.isDeveloper,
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
        isDark: theme.isDark,
        hapticsEnabled: state.hapticsEnabled,
        animationsDisabled: state.animationsDisabled,
        isDeveloper: state.isDeveloper,
      });

      if (syncedAt == null) {
        set({ isSyncingSettings: false });
        return;
      }

      set({ lastSettingsSyncedAt: syncedAt, isSyncingSettings: false });
      await persistSnapshot(
        state.hapticsEnabled,
        state.animationsDisabled,
        state.isDeveloper,
        syncedAt,
      );
    } catch {
      set({ isSyncingSettings: false });
    }
  },

  resetToDefaults: async () => {
    useThemeStore.setState(themeDefaults);
    set({
      hapticsEnabled: appSettingsDefaults.hapticsEnabled,
      animationsDisabled: appSettingsDefaults.animationsDisabled,
      isDeveloper: appSettingsDefaults.isDeveloper,
      lastSettingsSyncedAt: null,
      isSyncingSettings: false,
    });
    await saveUserSettings({
      accent: themeDefaults.accent,
      isDark: themeDefaults.isDark,
      hapticsEnabled: appSettingsDefaults.hapticsEnabled,
      animationsDisabled: appSettingsDefaults.animationsDisabled,
      isDeveloper: appSettingsDefaults.isDeveloper,
      lastSettingsSyncedAt: null,
    });
  },
}));
