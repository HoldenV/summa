import { create } from "zustand";

export type AccentName = "slate" | "bone" | "ember" | "verdant";

export const themeDefaults = {
  accent: "slate" as AccentName,
  isDark: true,
};

interface ThemeStoreState {
  accent: AccentName;
  isDark: boolean;
  setAccent: (accent: AccentName) => void;
  setIsDark: (isDark: boolean) => void;
  reset: () => void;
}

export const useThemeStore = create<ThemeStoreState>((set) => ({
  ...themeDefaults,
  setAccent: (accent) => set({ accent }),
  setIsDark: (isDark) => set({ isDark }),
  reset: () => set(themeDefaults),
}));
