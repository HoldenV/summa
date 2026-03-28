import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { storageKeys } from "../data/cache/storageKeys";
import { reportError } from "../data/observability/errorReporter";

interface GameSettingsStoreState {
  autoNoteBehavior: boolean;
  disableHighlighting: boolean;
  zenMode: boolean;
  setAutoNoteBehavior: (value: boolean) => void;
  setDisableHighlighting: (value: boolean) => void;
  setZenMode: (value: boolean) => void;
  resetToDefaults: () => void;
  hydrate: () => Promise<void>;
}

interface PersistedGameSettings {
  autoNoteBehavior: boolean;
  disableHighlighting: boolean;
  zenMode: boolean;
}

export const gameSettingsDefaults: PersistedGameSettings = {
  autoNoteBehavior: false,
  disableHighlighting: true,
  zenMode: true,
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
      disableHighlighting: get().disableHighlighting,
      zenMode: get().zenMode,
    });
  },
  setDisableHighlighting: (value) => {
    set({ disableHighlighting: value });
    void persistGameSettings({
      autoNoteBehavior: get().autoNoteBehavior,
      disableHighlighting: value,
      zenMode: get().zenMode,
    });
  },
  setZenMode: (value) => {
    set({ zenMode: value });
    void persistGameSettings({
      autoNoteBehavior: get().autoNoteBehavior,
      disableHighlighting: get().disableHighlighting,
      zenMode: value,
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
          disableHighlighting:
            parsed.disableHighlighting ?? gameSettingsDefaults.disableHighlighting,
          zenMode: parsed.zenMode ?? gameSettingsDefaults.zenMode,
        });
      }
    } catch (error) {
      reportError(error, { stage: "hydrate-game-settings" });
    }
  },
}));
