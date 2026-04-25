import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { storageKeys } from "../data/cache/storageKeys";
import { reportError } from "../data/observability/errorReporter";

interface GameSettingsStoreState {
  autoNoteBehavior: boolean;
  autoSolveBehavior: boolean;
  disableHighlighting: boolean;
  zenMode: boolean;
  isLeftHandedMode: boolean;
  setAutoNoteBehavior: (value: boolean) => void;
  setAutoSolveBehavior: (value: boolean) => void;
  setDisableHighlighting: (value: boolean) => void;
  setZenMode: (value: boolean) => void;
  setIsLeftHandedMode: (value: boolean) => void;
  resetToDefaults: () => void;
  hydrate: () => Promise<void>;
}

interface PersistedGameSettings {
  autoNoteBehavior: boolean;
  autoSolveBehavior: boolean;
  disableHighlighting: boolean;
  zenMode: boolean;
  isLeftHandedMode: boolean;
}

export const gameSettingsDefaults: PersistedGameSettings = {
  autoNoteBehavior: false,
  autoSolveBehavior: false,
  disableHighlighting: true,
  zenMode: true,
  isLeftHandedMode: false,
};

function normalizePersistedGameSettings(
  value: Partial<PersistedGameSettings> | null | undefined,
): PersistedGameSettings {
  return {
    autoNoteBehavior: value?.autoNoteBehavior ?? gameSettingsDefaults.autoNoteBehavior,
    autoSolveBehavior: value?.autoSolveBehavior ?? gameSettingsDefaults.autoSolveBehavior,
    disableHighlighting: value?.disableHighlighting ?? gameSettingsDefaults.disableHighlighting,
    zenMode: value?.zenMode ?? gameSettingsDefaults.zenMode,
    isLeftHandedMode: value?.isLeftHandedMode ?? gameSettingsDefaults.isLeftHandedMode,
  };
}

async function persistGameSettings(settings: PersistedGameSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKeys.gameSettings, JSON.stringify(settings));
  } catch (error) {
    reportError(error, { stage: "persist-game-settings" });
  }
}

export const useGameSettingsStore = create<GameSettingsStoreState>((set, get) => {
  const updateSettings = (partial: Partial<PersistedGameSettings>) => {
    set(partial);
    void persistGameSettings(normalizePersistedGameSettings(get()));
  };

  return {
    ...gameSettingsDefaults,
    setAutoNoteBehavior: (value) => {
      updateSettings({ autoNoteBehavior: value });
    },
    setAutoSolveBehavior: (value) => {
      updateSettings({ autoSolveBehavior: value });
    },
    setDisableHighlighting: (value) => {
      updateSettings({ disableHighlighting: value });
    },
    setZenMode: (value) => {
      updateSettings({ zenMode: value });
    },
    setIsLeftHandedMode: (value) => {
      updateSettings({ isLeftHandedMode: value });
    },
    resetToDefaults: () => {
      set(gameSettingsDefaults);
      void persistGameSettings(gameSettingsDefaults);
    },
    hydrate: async () => {
      try {
        const raw = await AsyncStorage.getItem(storageKeys.gameSettings);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedGameSettings>;
          set(normalizePersistedGameSettings(parsed));
        }
      } catch (error) {
        reportError(error, { stage: "hydrate-game-settings" });
      }
    },
  };
});
