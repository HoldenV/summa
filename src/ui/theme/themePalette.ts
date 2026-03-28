import { useMemo } from "react";

import { type AccentName, type ThemeMode, useThemeStore } from "../../state/themeStore";

interface AccentConfig {
  hue: number;
  saturation: number;
}

const accentConfigs: Record<AccentName, AccentConfig> = {
  ocean: { hue: 197, saturation: 74 },
  sunset: { hue: 18, saturation: 81 },
  forest: { hue: 148, saturation: 47 },
  violet: { hue: 266, saturation: 62 },
};

function hsl(hue: number, saturation: number, lightness: number): string {
  return `hsl(${hue} ${saturation}% ${lightness}%)`;
}

export interface ThemePalette {
  isDark: boolean;
  background: string;
  backgroundAlt: string;
  surface: string;
  surfaceMuted: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  accent: string;
  accentStrong: string;
  accentSoft: string;
  danger: string;
  success: string;
}

export function buildThemePalette(mode: ThemeMode, accent: AccentName): ThemePalette {
  const isDark = mode === "dark";
  const accentConfig = accentConfigs[accent];

  return {
    isDark,
    background: isDark ? hsl(0, 0, 4) : hsl(0, 0, 99),
    backgroundAlt: isDark ? hsl(0, 0, 8) : hsl(0, 0, 95),
    surface: isDark ? hsl(0, 0, 12) : hsl(0, 0, 100),
    surfaceMuted: isDark ? hsl(0, 0, 16) : hsl(0, 0, 93),
    textPrimary: isDark ? hsl(0, 0, 96) : hsl(0, 0, 8),
    textSecondary: isDark ? hsl(0, 0, 74) : hsl(0, 0, 34),
    border: isDark ? hsl(0, 0, 24) : hsl(0, 0, 82),
    accent: isDark
      ? hsl(accentConfig.hue, accentConfig.saturation, 64)
      : hsl(accentConfig.hue, accentConfig.saturation, 45),
    accentStrong: isDark
      ? hsl(accentConfig.hue, Math.min(accentConfig.saturation + 10, 92), 74)
      : hsl(accentConfig.hue, Math.min(accentConfig.saturation + 10, 92), 33),
    accentSoft: isDark
      ? hsl(accentConfig.hue, Math.max(accentConfig.saturation - 30, 20), 28)
      : hsl(accentConfig.hue, Math.max(accentConfig.saturation - 30, 20), 88),
    danger: isDark ? hsl(4, 87, 69) : hsl(4, 77, 47),
    success: isDark ? hsl(150, 54, 63) : hsl(150, 54, 35),
  };
}

export function useThemePalette(): ThemePalette {
  const mode = useThemeStore((state) => state.mode);
  const accent = useThemeStore((state) => state.accent);

  return useMemo(() => buildThemePalette(mode, accent), [accent, mode]);
}
