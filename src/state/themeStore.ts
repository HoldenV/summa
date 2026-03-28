import { create } from "zustand";

export type ThemeMode = "light" | "dark";
export type AccentName = "ocean" | "sunset" | "forest" | "violet";

interface ThemeStoreState {
  mode: ThemeMode;
  accent: AccentName;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentName) => void;
}

export const useThemeStore = create<ThemeStoreState>((set) => ({
  mode: "light",
  accent: "ocean",
  setMode: (mode) => set({ mode }),
  setAccent: (accent) => set({ accent }),
}));
