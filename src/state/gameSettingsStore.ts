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
  autoSolveBehavior: true,
  disableHighlighting: true,
  zenMode: true,
  isLeftHandedMode: false,
};

async function persistGameSettings(settings: PersistedGameSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKeys.gameSettings, JSON.stringify(settings));
  } catch (error) {
    reportError(error, { stage: "persist-game-settings" });
  }
}

export const useGameSettingsStore = create<GameSettingsStoreState>((set, get) => ({
  ...gameSettingsDefaults,
  setAutoNoteBehavior: (value) => {
    set({ autoNoteBehavior: value });
    void persistGameSettings({
      autoNoteBehavior: value,
      autoSolveBehavior: get().autoSolveBehavior,
      disableHighlighting: get().disableHighlighting,
      zenMode: get().zenMode,
      isLeftHandedMode: get().isLeftHandedMode,
    });
  },
  setAutoSolveBehavior: (value) => {
    set({ autoSolveBehavior: value });
    void persistGameSettings({
      autoNoteBehavior: get().autoNoteBehavior,
      autoSolveBehavior: value,
      disableHighlighting: get().disableHighlighting,
      zenMode: get().zenMode,
      isLeftHandedMode: get().isLeftHandedMode,
    });
  },
  setDisableHighlighting: (value) => {
    set({ disableHighlighting: value });
    void persistGameSettings({
      autoNoteBehavior: get().autoNoteBehavior,
      autoSolveBehavior: get().autoSolveBehavior,
      disableHighlighting: value,
      zenMode: get().zenMode,
      isLeftHandedMode: get().isLeftHandedMode,
    });
  },
  setZenMode: (value) => {
    set({ zenMode: value });
    void persistGameSettings({
      autoNoteBehavior: get().autoNoteBehavior,
      autoSolveBehavior: get().autoSolveBehavior,
      disableHighlighting: get().disableHighlighting,
      zenMode: value,
      isLeftHandedMode: get().isLeftHandedMode,
    });
  },
  setIsLeftHandedMode: (value) => {
    set({ isLeftHandedMode: value });
    void persistGameSettings({
      autoNoteBehavior: get().autoNoteBehavior,
      autoSolveBehavior: get().autoSolveBehavior,
      disableHighlighting: get().disableHighlighting,
      zenMode: get().zenMode,
      isLeftHandedMode: value,
    });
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
        set({
          autoNoteBehavior: parsed.autoNoteBehavior ?? gameSettingsDefaults.autoNoteBehavior,
          autoSolveBehavior: parsed.autoSolveBehavior ?? gameSettingsDefaults.autoSolveBehavior,
          disableHighlighting:
            parsed.disableHighlighting ?? gameSettingsDefaults.disableHighlighting,
          zenMode: parsed.zenMode ?? gameSettingsDefaults.zenMode,
          isLeftHandedMode: parsed.isLeftHandedMode ?? gameSettingsDefaults.isLeftHandedMode,
        });
      }
    } catch (error) {
      reportError(error, { stage: "hydrate-game-settings" });
    }
  },
}));
