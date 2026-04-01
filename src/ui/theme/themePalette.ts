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
  const bgSat = Math.floor(pS * 0.35);
  const bgSatAlt = Math.floor(sS * 0.3);
  const surfSat = Math.floor(pS * 0.28);
  const textSat = Math.floor(pS * 0.18);
  const borderSat = Math.floor(pS * 0.25);

  return {
    isDark,

    // ── Backgrounds ──
    background: isDark ? hsl(pH, bgSat, 8) : hsl(pH, bgSat, 93),
    backgroundAlt: isDark ? hsl(sH, bgSatAlt, 11) : hsl(sH, bgSatAlt, 90),
    backgroundTintPrimary: isDark
      ? hsl(pH, Math.floor(pS * 0.45), 11)
      : hsl(pH, Math.floor(pS * 0.4), 90),
    backgroundTintSecondary: isDark
      ? hsl(sH, Math.floor(sS * 0.4), 10)
      : hsl(sH, Math.floor(sS * 0.35), 91),

    // ── Surfaces ──
    surface: isDark ? hsl(pH, surfSat, 14) : hsl(pH, surfSat, 97),
    surfaceMuted: isDark ? hsl(pH, Math.floor(pS * 0.2), 18) : hsl(pH, Math.floor(pS * 0.18), 89),
    surfaceAccented: isDark
      ? hsl(pH, Math.floor(pS * 0.5), 16)
      : hsl(pH, Math.floor(pS * 0.35), 94),

    // ── Text: auto contrast ──
    textPrimary: isDark ? hsl(pH, textSat, 92) : hsl(pH, textSat, 12),
    textSecondary: isDark ? hsl(sH, Math.floor(sS * 0.15), 62) : hsl(sH, Math.floor(sS * 0.15), 40),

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
