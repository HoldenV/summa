import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";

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

const defaults = {
  autoNoteBehavior: false,
  disableHighlighting: false,
  zenMode: false,
} as const;

export const useGameSettingsStore = create<GameSettingsStoreState>((set, get) => ({
  ...defaults,
  setAutoNoteBehavior: (value) => {
    set({ autoNoteBehavior: value });
    AsyncStorage.setItem("gameSettings", JSON.stringify(get())).catch((e) =>
      console.error("GAME SETTINGS STORAGE ERROR:", e),
    );
  },
  setDisableHighlighting: (value) => {
    set({ disableHighlighting: value });
    AsyncStorage.setItem("gameSettings", JSON.stringify(get())).catch((e) =>
      console.error("GAME SETTINGS STORAGE ERROR:", e),
    );
  },
  setZenMode: (value) => {
    set({ zenMode: value });
    AsyncStorage.setItem("gameSettings", JSON.stringify(get())).catch((e) =>
      console.error("GAME SETTINGS STORAGE ERROR:", e),
    );
  },
  resetToDefaults: () => {
    set(defaults);
    AsyncStorage.setItem("gameSettings", JSON.stringify(defaults)).catch((e) =>
      console.error("GAME SETTINGS STORAGE ERROR:", e),
    );
  },
  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem("gameSettings");
      if (raw) {
        const parsed = JSON.parse(raw);
        set({
          autoNoteBehavior: parsed.autoNoteBehavior ?? defaults.autoNoteBehavior,
          disableHighlighting: parsed.disableHighlighting ?? defaults.disableHighlighting,
          zenMode: parsed.zenMode ?? defaults.zenMode,
        });
      }
    } catch (e) {
      console.error("GAME SETTINGS HYDRATION ERROR:", e);
    }
  },
}));
