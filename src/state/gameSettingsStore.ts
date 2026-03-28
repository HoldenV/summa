import { create } from "zustand";

interface GameSettingsStoreState {
  showCageLabels: boolean;
  setShowCageLabels: (value: boolean) => void;
  resetToDefaults: () => void;
}

const defaults = {
  showCageLabels: true,
} as const;

export const useGameSettingsStore = create<GameSettingsStoreState>((set) => ({
  ...defaults,
  setShowCageLabels: (value) => set({ showCageLabels: value }),
  resetToDefaults: () =>
    set({
      showCageLabels: defaults.showCageLabels,
    }),
}));
