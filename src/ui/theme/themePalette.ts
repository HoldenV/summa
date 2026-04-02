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

export function buildThemePalette(accent: AccentName): ThemePalette {
  const cfg = accentConfigs[accent] || accentConfigs.obsidian;
  const isDark = cfg.isDark;
  const pH = cfg.hue;
  const pS = cfg.saturation;
  const sH = cfg.secondaryHue;
  const sS = cfg.secondarySaturation;

  // Saturation factors — enough color to feel themed, not so much it's garish
  const bgSat = Math.floor(pS * 0.42);
  const bgSatAlt = Math.floor(sS * 0.38);
  const surfSat = Math.floor(pS * 0.4);
  const textSat = Math.floor(pS * 0.22);
  const borderSat = Math.floor(pS * 0.32);

  return {
    isDark,

    // ── Backgrounds ──
    background: isDark ? hsl(pH, bgSat, 6) : hsl(pH, bgSat, 96),
    backgroundAlt: isDark ? hsl(sH, bgSatAlt, 10) : hsl(sH, bgSatAlt, 92),
    backgroundTintPrimary: isDark
      ? hsl(pH, Math.floor(pS * 0.5), 9)
      : hsl(pH, Math.floor(pS * 0.45), 92),
    backgroundTintSecondary: isDark
      ? hsl(sH, Math.floor(sS * 0.45), 8)
      : hsl(sH, Math.floor(sS * 0.4), 93),

    // ── Surfaces ──
    surface: isDark ? hsl(pH, surfSat, 11) : hsl(pH, surfSat, 98),
    surfaceMuted: isDark ? hsl(pH, Math.floor(pS * 0.25), 16) : hsl(pH, Math.floor(pS * 0.2), 87),
    surfaceAccented: isDark
      ? hsl(pH, Math.floor(pS * 0.55), 14)
      : hsl(pH, Math.floor(pS * 0.4), 93),

    // ── Text: auto contrast ──
    textPrimary: isDark ? hsl(pH, textSat, 94) : hsl(pH, textSat, 10),
    textSecondary: isDark ? hsl(sH, Math.floor(sS * 0.25), 62) : hsl(sH, Math.floor(sS * 0.25), 38),

    // ── Borders ──
    border: isDark ? hsl(pH, borderSat, 24) : hsl(pH, borderSat, 80),

    // ── Primary accent ──
    accent: isDark ? hsl(pH, pS, 62) : hsl(pH, pS, 42),
    accentStrong: isDark ? hsl(pH, Math.min(pS + 10, 92), 72) : hsl(pH, Math.min(pS + 10, 92), 30),
    accentSoft: isDark ? hsl(pH, Math.floor(pS * 0.55), 25) : hsl(pH, Math.floor(pS * 0.45), 85),

    // ── Secondary accent ──
    accentSecondary: isDark ? hsl(sH, sS, 62) : hsl(sH, sS, 42),
    accentSecondaryStrong: isDark
      ? hsl(sH, Math.min(sS + 10, 92), 72)
      : hsl(sH, Math.min(sS + 10, 92), 30),
    accentSecondarySoft: isDark
      ? hsl(sH, Math.floor(sS * 0.55), 25)
      : hsl(sH, Math.floor(sS * 0.45), 85),

    // ── Semantic ──
    danger: isDark ? hsl(4, 90, 62) : hsl(4, 75, 48),
    success: isDark ? hsl(150, 55, 58) : hsl(150, 55, 38),

    // ── Button Text ──
    textOnAccent: "#ffffff",
    textOnDanger: "#ffffff",
  };
}

export function useThemePalette(): ThemePalette {
  const accent = useThemeStore((state) => state.accent);

  return useMemo(() => buildThemePalette(accent), [accent]);
}

/**
 * Utility to apply alpha transparency to an HSL color string.
 */
export function withAlphaFromHsl(color: string, alpha: number): string {
  const regex = /^hsl\((\d+)\s+(\d+)%\s+(\d+)%\)$/i;
  const match = regex.exec(color);
  if (!match) {
    return color;
  }

  const [, hue, saturation, lightness] = match;
  return `hsla(${hue}, ${saturation}%, ${lightness}%, ${alpha})`;
}
