import { create } from "zustand";

export type ThemeMode = "light" | "dark";
export type AccentName = "ocean" | "sunset" | "forest" | "violet";

export const themeDefaults = {
  mode: "dark" as ThemeMode,
  accent: "ocean" as AccentName,
};

interface ThemeStoreState {
  mode: ThemeMode;
  accent: AccentName;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentName) => void;
  reset: () => void;
}

export const useThemeStore = create<ThemeStoreState>((set) => ({
  ...themeDefaults,
  setMode: (mode) => set({ mode }),
  setAccent: (accent) => set({ accent }),
  reset: () => set(themeDefaults),
}));
