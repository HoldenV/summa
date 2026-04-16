import { useMemo } from "react";

import { type AccentName, useThemeStore } from "../../state/themeStore";

/**
 * Palette architecture — three analogous colours + one complement:
 *
 *   colorA:     Background shade. The anchor of the triad.
 *   colorB:     Surface / border shade. Slight hue shift for depth.
 *   colorC:     Vibrant member of the triad — the interactive accent colour.
 *   complement: One contrasting pop colour for secondary accents.
 *
 *   Night mode (isDark) controls lightness only:
 *     Dark  → deep shades  (L ≈ 8-20)
 *     Light → TRUE colours  (L ≈ 35-48)   ← never washed-out pastel
 *
 *   Text is always white (both modes have coloured backgrounds).
 *   Surface (game board, number pad) is always dark.
 */
interface ThemeConfig {
  colorA: { hue: number; saturation: number };
  colorB: { hue: number; saturation: number };
  colorC: { hue: number; saturation: number };
  complement: { hue: number; saturation: number };
}

const themeConfigs: Record<AccentName, ThemeConfig> = {
  slate: {
    colorA: { hue: 228, saturation: 45 }, // royal blue
    colorB: { hue: 238, saturation: 38 }, // deep sapphire
    colorC: { hue: 210, saturation: 80 }, // electric azure
    complement: { hue: 350, saturation: 72 }, // rose
  },
  bone: {
    colorA: { hue: 32, saturation: 42 }, // warm tan
    colorB: { hue: 25, saturation: 34 }, // sandstone
    colorC: { hue: 40, saturation: 75 }, // rich amber
    complement: { hue: 195, saturation: 65 }, // ocean teal
  },
  ember: {
    colorA: { hue: 355, saturation: 32 }, // wine / burgundy
    colorB: { hue: 345, saturation: 26 }, // dusty mauve
    colorC: { hue: 8, saturation: 75 }, // bright coral-red
    complement: { hue: 180, saturation: 70 }, // teal / cyan
  },
  verdant: {
    colorA: { hue: 160, saturation: 32 }, // forest green
    colorB: { hue: 148, saturation: 26 }, // sage
    colorC: { hue: 155, saturation: 62 }, // emerald
    complement: { hue: 320, saturation: 55 }, // orchid / magenta
  },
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
  accentDark: string;
  accentSecondary: string;
  accentSecondaryStrong: string;
  accentSecondarySoft: string;
  accentTertiary: string;
  accentQuaternary: string;
  danger: string;
  success: string;
  textOnAccent: string;
  textOnDanger: string;
  textOnSurface: string;
}

// ─── Base palette ─────────────────────────────────────────────────────
// Dark  = deep shades (L 8-20).  Light = true mid-tones (L 35-48).
// Text is always white.  Surface is always dark.

function buildBasePalette(isDark: boolean, a: ThemeConfig["colorA"], b: ThemeConfig["colorB"]) {
  if (isDark) {
    return {
      background: hsl(a.hue, a.saturation, 8),
      backgroundAlt: hsl(b.hue, b.saturation, 12),
      surface: hsl(a.hue, Math.floor(a.saturation * 0.2), 14),
      surfaceMuted: hsl(b.hue, Math.floor(b.saturation * 0.7), 15),
      surfaceAccented: hsl(a.hue, Math.floor(a.saturation * 0.9), 13),
      border: hsl(b.hue, Math.floor(b.saturation * 0.5), 20),
      textPrimary: hsl(0, 0, 90), // Soft light grey instead of white
      textSecondary: hsl(0, 0, 55),
      textOnSurface: hsl(0, 0, 90),
    };
  }

  // Light mode — vivid background, theme-coloured chrome, light grey text.
  // Only `surface` is light grey (reserved for game board & number pad).
  return {
    background: hsl(a.hue, a.saturation, 40),
    backgroundAlt: hsl(b.hue, Math.floor(b.saturation * 0.9), 50),
    surface: hsl(a.hue, Math.floor(a.saturation * 0.15), 90), // Calming paper white
    surfaceMuted: hsl(b.hue, Math.floor(b.saturation * 0.7), 55),
    surfaceAccented: hsl(a.hue, Math.floor(a.saturation * 0.85), 45),
    border: hsl(b.hue, Math.floor(b.saturation * 0.5), 33),
    textPrimary: hsl(0, 0, 90), // All text is soft light grey on vivid bg
    textSecondary: hsl(0, 0, 75),
    textOnSurface: hsl(0, 0, 10),
  };
}

// ─── Accent colour ramps ──────────────────────────────────────────────

function buildAccentRamp(isDark: boolean, h: number, s: number) {
  if (isDark) {
    return {
      base: hsl(h, s, 62),
      strong: hsl(h, Math.min(s + 12, 95), 72),
      soft: hsl(h, Math.floor(s * 0.5), 22),
    };
  }

  // Light mode: bright accents that pop against the deep vivid backgrounds.
  return {
    base: hsl(h, s, 72),
    strong: hsl(h, Math.min(s + 12, 95), 82),
    soft: hsl(h, Math.floor(s * 0.5), 30),
  };
}

// ─── Tinted backgrounds ───────────────────────────────────────────────

function buildTintedBackground(
  isDark: boolean,
  c: ThemeConfig["colorC"],
  comp: ThemeConfig["complement"],
) {
  if (isDark) {
    return {
      backgroundTintPrimary: hsl(c.hue, Math.floor(c.saturation * 0.3), 10),
      backgroundTintSecondary: hsl(comp.hue, Math.floor(comp.saturation * 0.25), 10),
    };
  }

  return {
    backgroundTintPrimary: hsl(c.hue, Math.floor(c.saturation * 0.3), 38),
    backgroundTintSecondary: hsl(comp.hue, Math.floor(comp.saturation * 0.25), 38),
  };
}

// ─── Semantic colours ──────────────────────────────────────────────────

function buildSemanticPalette(isDark: boolean) {
  return {
    danger: hsl(0, 82, 52),
    success: isDark ? hsl(150, 55, 58) : hsl(150, 55, 68),
  };
}

// ─── Public builder ───────────────────────────────────────────────────

export function buildThemePalette(accent: AccentName, isDark: boolean): ThemePalette {
  const cfg = themeConfigs[accent] ?? themeConfigs.slate;

  const basePalette = buildBasePalette(isDark, cfg.colorA, cfg.colorB);
  const primary = buildAccentRamp(isDark, cfg.colorC.hue, cfg.colorC.saturation);
  const secondary = buildAccentRamp(isDark, cfg.complement.hue, cfg.complement.saturation);
  const tints = buildTintedBackground(isDark, cfg.colorC, cfg.complement);

  // Tertiary: colorB at accent brightness — the muted "family" accent
  const tertiaryBase = isDark
    ? hsl(cfg.colorB.hue, Math.min(cfg.colorB.saturation * 2, 65), 58)
    : hsl(cfg.colorB.hue, Math.min(cfg.colorB.saturation * 2, 65), 72);

  // Quaternary: complement shifted +40° for a distinct minor pop
  const qHue = (cfg.complement.hue + 40) % 360;
  const quaternaryBase = isDark ? hsl(qHue, 50, 58) : hsl(qHue, 50, 72);

  const semantics = buildSemanticPalette(isDark);

  const accentDark = isDark
    ? primary.strong
    : hsl(cfg.colorC.hue, Math.min(cfg.colorC.saturation + 10, 95), 28);

  return {
    isDark,
    ...basePalette,
    ...tints,
    accent: primary.base,
    accentStrong: primary.strong,
    accentSoft: primary.soft,
    accentSecondary: secondary.base,
    accentSecondaryStrong: secondary.strong,
    accentSecondarySoft: secondary.soft,
    accentTertiary: tertiaryBase,
    accentQuaternary: quaternaryBase,
    ...semantics,
    accentDark,
    textOnAccent: isDark ? basePalette.textPrimary : basePalette.textOnSurface,
    textOnDanger: basePalette.textPrimary,
  };
}

export function useThemePalette(): ThemePalette {
  const accent = useThemeStore((state) => state.accent);
  const isDark = useThemeStore((state) => state.isDark);

  return useMemo(() => buildThemePalette(accent, isDark), [accent, isDark]);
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
