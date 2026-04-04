import { useMemo } from "react";

import { type AccentName, useThemeStore } from "../../state/themeStore";

interface AccentConfig {
  hue: number;
  saturation: number;
  secondaryHue: number;
  secondarySaturation: number;
  isDark: boolean;
}

const accentConfigs: Record<AccentName, AccentConfig> = {
  obsidian: { hue: 215, saturation: 20, secondaryHue: 10, secondarySaturation: 85, isDark: true },
  dune: { hue: 25, saturation: 50, secondaryHue: 185, secondarySaturation: 65, isDark: true },
  forest: { hue: 148, saturation: 47, secondaryHue: 35, secondarySaturation: 68, isDark: true },
  violet: { hue: 266, saturation: 62, secondaryHue: 340, secondarySaturation: 65, isDark: true },
};

function hsl(hue: number, saturation: number, lightness: number): string {
  return `hsl(${hue} ${saturation}% ${lightness}%)`;
}

export interface ThemePalette {
  isDark: boolean;
  background: string;
  backgroundAlt: string;
  backgroundTintPrimary: string;
  backgroundTintSecondary: string;
  surface: string;
  surfaceMuted: string;
  surfaceAccented: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  accent: string;
  accentStrong: string;
  accentSoft: string;
  accentSecondary: string;
  accentSecondaryStrong: string;
  accentSecondarySoft: string;
  danger: string;
  success: string;
  textOnAccent: string;
  textOnDanger: string;
}

function selectByTheme<T>(isDark: boolean, darkValue: T, lightValue: T): T {
  return isDark ? darkValue : lightValue;
}

function buildBackgroundPalette(isDark: boolean, pH: number, pS: number, sH: number, sS: number) {
  const bgSat = Math.floor(pS * 0.42);
  const bgSatAlt = Math.floor(sS * 0.38);

  return {
    background: selectByTheme(isDark, hsl(pH, bgSat, 6), hsl(pH, bgSat, 96)),
    backgroundAlt: selectByTheme(isDark, hsl(sH, bgSatAlt, 10), hsl(sH, bgSatAlt, 92)),
    backgroundTintPrimary: selectByTheme(
      isDark,
      hsl(pH, Math.floor(pS * 0.5), 9),
      hsl(pH, Math.floor(pS * 0.45), 92),
    ),
    backgroundTintSecondary: selectByTheme(
      isDark,
      hsl(sH, Math.floor(sS * 0.45), 8),
      hsl(sH, Math.floor(sS * 0.4), 93),
    ),
  };
}

function buildSurfacePalette(isDark: boolean, pH: number, pS: number) {
  const surfSat = Math.floor(pS * 0.4);

  return {
    surface: selectByTheme(isDark, hsl(pH, surfSat, 11), hsl(pH, surfSat, 98)),
    surfaceMuted: selectByTheme(
      isDark,
      hsl(pH, Math.floor(pS * 0.25), 16),
      hsl(pH, Math.floor(pS * 0.2), 87),
    ),
    surfaceAccented: selectByTheme(
      isDark,
      hsl(pH, Math.floor(pS * 0.55), 14),
      hsl(pH, Math.floor(pS * 0.4), 93),
    ),
  };
}

function buildTextPalette(isDark: boolean, pH: number, pS: number, sH: number, sS: number) {
  const textSat = Math.floor(pS * 0.22);
  const secondarySat = Math.floor(sS * 0.25);

  return {
    textPrimary: selectByTheme(isDark, hsl(pH, textSat, 94), hsl(pH, textSat, 10)),
    textSecondary: selectByTheme(isDark, hsl(sH, secondarySat, 62), hsl(sH, secondarySat, 38)),
  };
}

function buildAccentPalette(isDark: boolean, pH: number, pS: number, sH: number, sS: number) {
  return {
    accent: selectByTheme(isDark, hsl(pH, pS, 62), hsl(pH, pS, 42)),
    accentStrong: selectByTheme(
      isDark,
      hsl(pH, Math.min(pS + 10, 92), 72),
      hsl(pH, Math.min(pS + 10, 92), 30),
    ),
    accentSoft: selectByTheme(
      isDark,
      hsl(pH, Math.floor(pS * 0.55), 25),
      hsl(pH, Math.floor(pS * 0.45), 85),
    ),
    accentSecondary: selectByTheme(isDark, hsl(sH, sS, 62), hsl(sH, sS, 42)),
    accentSecondaryStrong: selectByTheme(
      isDark,
      hsl(sH, Math.min(sS + 10, 92), 72),
      hsl(sH, Math.min(sS + 10, 92), 30),
    ),
    accentSecondarySoft: selectByTheme(
      isDark,
      hsl(sH, Math.floor(sS * 0.55), 25),
      hsl(sH, Math.floor(sS * 0.45), 85),
    ),
  };
}

function buildSemanticPalette(isDark: boolean) {
  return {
    danger: selectByTheme(isDark, hsl(4, 90, 62), hsl(4, 75, 48)),
    success: selectByTheme(isDark, hsl(150, 55, 58), hsl(150, 55, 38)),
  };
}

export function buildThemePalette(accent: AccentName): ThemePalette {
  const cfg = accentConfigs[accent] ?? accentConfigs.obsidian;
  const isDark = cfg.isDark;
  const pH = cfg.hue;
  const pS = cfg.saturation;
  const sH = cfg.secondaryHue;
  const sS = cfg.secondarySaturation;

  const backgroundPalette = buildBackgroundPalette(isDark, pH, pS, sH, sS);
  const surfacePalette = buildSurfacePalette(isDark, pH, pS);
  const textPalette = buildTextPalette(isDark, pH, pS, sH, sS);
  const accentPalette = buildAccentPalette(isDark, pH, pS, sH, sS);
  const semanticPalette = buildSemanticPalette(isDark);
  const borderSat = Math.floor(pS * 0.32);

  return {
    isDark,
    ...backgroundPalette,
    ...surfacePalette,
    ...textPalette,
    border: selectByTheme(isDark, hsl(pH, borderSat, 24), hsl(pH, borderSat, 80)),
    ...accentPalette,
    ...semanticPalette,
    textOnAccent: "#ffffff",
    textOnDanger: "#ffffff",
  };
}

export function useThemePalette(): ThemePalette {
  const accent = useThemeStore((state) => state.accent);

  return useMemo(() => buildThemePalette(accent), [accent]);
}

function clampAlpha(alpha: number): number {
  if (!Number.isFinite(alpha)) {
    return 1;
  }

  return Math.max(0, Math.min(1, alpha));
}

function parseHslComponent(value: string): number | null {
  if (!value.endsWith("%")) {
    return null;
  }

  const numericValue = Number.parseFloat(value.slice(0, -1));
  if (!Number.isFinite(numericValue)) {
    return null;
  }

  return numericValue;
}

function parseHslColor(
  color: string,
): { hue: number; saturation: number; lightness: number } | null {
  const match = /^hsla?\((.+)\)$/i.exec(color.trim());
  if (!match) {
    return null;
  }

  // Supports both comma syntax (`hsl(210, 40%, 50%)`) and modern syntax (`hsl(210 40% 50%)`).
  const tokens = match[1].replaceAll(",", " ").replace("/", " ").split(/\s+/).filter(Boolean);
  if (tokens.length < 3) {
    return null;
  }

  const hue = Number.parseFloat(tokens[0]);
  const saturation = parseHslComponent(tokens[1]);
  const lightness = parseHslComponent(tokens[2]);

  if (!Number.isFinite(hue) || saturation == null || lightness == null) {
    return null;
  }

  return { hue, saturation, lightness };
}

/**
 * Utility to apply alpha transparency to an HSL color string.
 */
export function withAlphaFromHsl(color: string, alpha: number): string {
  const parsedColor = parseHslColor(color);
  if (!parsedColor) {
    return color;
  }

  const normalizedAlpha = clampAlpha(alpha);
  return `hsla(${parsedColor.hue}, ${parsedColor.saturation}%, ${parsedColor.lightness}%, ${normalizedAlpha})`;
}
