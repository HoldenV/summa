import { create } from "zustand";

export type AccentName = "obsidian" | "dune" | "forest" | "violet";

export const themeDefaults = {
  accent: "obsidian" as AccentName,
};

interface ThemeStoreState {
  accent: AccentName;
  setAccent: (accent: AccentName) => void;
  reset: () => void;
}

export const useThemeStore = create<ThemeStoreState>((set) => ({
  ...themeDefaults,
  setAccent: (accent) => set({ accent }),
  reset: () => set(themeDefaults),
}));
