import { create } from "zustand";

import { loadUserSettings, saveUserSettings } from "../data/cache/userSettingsCache";
import {
  loadUserSettingsFromCloud,
  pushUserSettingsToCloud,
} from "../data/repositories/userSettingsRepository";
import { themeDefaults, type AccentName, useThemeStore } from "./themeStore";
import { useUserStore } from "./userStore";

const validAccents = new Set<AccentName>(["cobalt", "bone", "ember", "verdant"]);

function sanitizeAccent(accent: unknown): AccentName {
  if (typeof accent === "string" && validAccents.has(accent as AccentName)) {
    return accent as AccentName;
  }

  return "cobalt";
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
  lastSettingsChangedAt: number;
  hasPendingSettingsSync: boolean;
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

type MutableSettingsState = Pick<
  AppSettingsStoreState,
  | "hapticsEnabled"
  | "animationsDisabled"
  | "isDeveloper"
  | "lastSettingsSyncedAt"
  | "lastSettingsChangedAt"
  | "hasPendingSettingsSync"
>;

function needsCloudSync(
  state: Pick<
    AppSettingsStoreState,
    "lastSettingsSyncedAt" | "lastSettingsChangedAt" | "hasPendingSettingsSync"
  >,
): boolean {
  const lastSettingsSyncedAt = state.lastSettingsSyncedAt ?? 0;
  return state.hasPendingSettingsSync || state.lastSettingsChangedAt > lastSettingsSyncedAt;
}

function shouldSyncSettingsInCloud(): boolean {
  const user = useUserStore.getState().user;
  return Boolean(user && !user.isAnonymous);
}

async function persistSnapshot(state: MutableSettingsState): Promise<void> {
  const theme = useThemeStore.getState();
  await saveUserSettings({
    accent: theme.accent,
    isDark: theme.isDark,
    hapticsEnabled: state.hapticsEnabled,
    animationsDisabled: state.animationsDisabled,
    isDeveloper: state.isDeveloper,
    lastSettingsSyncedAt: state.lastSettingsSyncedAt,
    lastSettingsChangedAt: state.lastSettingsChangedAt,
    hasPendingSettingsSync: state.hasPendingSettingsSync,
  });
}

export const useAppSettingsStore = create<AppSettingsStoreState>((set, get) => {
  const markSettingsDirty = async (
    partial: Partial<
      Pick<AppSettingsStoreState, "hapticsEnabled" | "animationsDisabled" | "isDeveloper">
    >,
  ) => {
    const changedAt = Date.now();

    set({
      ...partial,
      lastSettingsChangedAt: changedAt,
      hasPendingSettingsSync: true,
    });

    const nextState = get();
    await persistSnapshot(nextState);

    if (shouldSyncSettingsInCloud()) {
      void get().syncSettingsToCloud();
    }
  };

  return {
    hapticsEnabled: appSettingsDefaults.hapticsEnabled,
    animationsDisabled: appSettingsDefaults.animationsDisabled,
    isDeveloper: appSettingsDefaults.isDeveloper,
    lastSettingsSyncedAt: null,
    lastSettingsChangedAt: 0,
    hasPendingSettingsSync: false,
    isSyncingSettings: false,

    hydrate: async () => {
      const saved = await loadUserSettings();
      if (!saved) {
        await persistSnapshot({
          hapticsEnabled: appSettingsDefaults.hapticsEnabled,
          animationsDisabled: appSettingsDefaults.animationsDisabled,
          isDeveloper: appSettingsDefaults.isDeveloper,
          lastSettingsSyncedAt: null,
          lastSettingsChangedAt: 0,
          hasPendingSettingsSync: false,
        });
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
        lastSettingsSyncedAt: saved.lastSettingsSyncedAt ?? null,
        lastSettingsChangedAt: saved.lastSettingsChangedAt ?? saved.lastSettingsSyncedAt ?? 0,
        hasPendingSettingsSync: saved.hasPendingSettingsSync ?? false,
      });
    },

    refreshFromCloud: async (userId) => {
      const cloudSettings = await loadUserSettingsFromCloud(userId);
      if (!cloudSettings) {
        if (needsCloudSync(get())) {
          void get().syncSettingsToCloud();
        }
        return;
      }

      const localState = get();
      if (needsCloudSync(localState)) {
        void get().syncSettingsToCloud();
        return;
      }

      const nextState: MutableSettingsState = {
        hapticsEnabled: cloudSettings.hapticsEnabled,
        animationsDisabled:
          cloudSettings.animationsDisabled ?? appSettingsDefaults.animationsDisabled,
        isDeveloper: cloudSettings.isDeveloper ?? appSettingsDefaults.isDeveloper,
        lastSettingsSyncedAt: cloudSettings.lastSettingsSyncedAt,
        lastSettingsChangedAt: cloudSettings.lastSettingsSyncedAt,
        hasPendingSettingsSync: false,
      };

      useThemeStore.setState({
        accent: sanitizeAccent(cloudSettings.accent),
        isDark: cloudSettings.isDark ?? themeDefaults.isDark,
      });

      set(nextState);
      await persistSnapshot(nextState);
    },

    setHapticsEnabled: async (value) => {
      await markSettingsDirty({ hapticsEnabled: value });
    },

    setAnimationsDisabled: async (value) => {
      await markSettingsDirty({ animationsDisabled: value });
    },

    setDeveloper: (value) => {
      void markSettingsDirty({ isDeveloper: value });
    },

    persistCurrentSettings: async () => {
      await markSettingsDirty({});
    },

    syncSettingsToCloud: async () => {
      const state = get();
      if (state.isSyncingSettings || !needsCloudSync(state)) {
        return;
      }

      set({ isSyncingSettings: true });
      const syncStartedAt = state.lastSettingsChangedAt;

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

        const latestState = get();
        const hasNewerLocalChanges = latestState.lastSettingsChangedAt > syncStartedAt;
        const nextState: MutableSettingsState = {
          hapticsEnabled: latestState.hapticsEnabled,
          animationsDisabled: latestState.animationsDisabled,
          isDeveloper: latestState.isDeveloper,
          lastSettingsSyncedAt: syncedAt,
          lastSettingsChangedAt: latestState.lastSettingsChangedAt,
          hasPendingSettingsSync: hasNewerLocalChanges,
        };

        set({
          ...nextState,
          isSyncingSettings: false,
        });
        await persistSnapshot(nextState);

        if (hasNewerLocalChanges) {
          void get().syncSettingsToCloud();
        }
      } catch {
        set({ isSyncingSettings: false });
      }
    },

    resetToDefaults: async () => {
      useThemeStore.setState(themeDefaults);
      await markSettingsDirty({
        hapticsEnabled: appSettingsDefaults.hapticsEnabled,
        animationsDisabled: appSettingsDefaults.animationsDisabled,
        isDeveloper: appSettingsDefaults.isDeveloper,
      });
    },
  };
});
