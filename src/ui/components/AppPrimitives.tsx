import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { triggerTapHaptic } from "../feedback/haptics";
import type { ThemePalette } from "../theme/themePalette";

interface ButtonProps {
  label: string;
  onPress: () => void;
  palette: ThemePalette;
  kind?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
}

export function AppButton({
  label,
  onPress,
  palette,
  kind = "secondary",
  disabled = false,
}: Readonly<ButtonProps>) {
  const isPrimary = kind === "primary";
  const isGhost = kind === "ghost";
  const isDanger = kind === "danger";

  let backgroundColor = palette.surfaceMuted;
  if (isPrimary) {
    backgroundColor = palette.accent;
  } else if (isDanger) {
    backgroundColor = "#ef4444";
  } else if (isGhost) {
    backgroundColor = "transparent";
  }

  let borderColor = palette.border;
  if (isPrimary) {
    borderColor = palette.accent;
  } else if (isDanger) {
    borderColor = "#dc2626";
  }

  return (
    <Pressable
      onPress={() => {
        triggerTapHaptic();
        onPress();
      }}
      disabled={disabled}
      style={[
        styles.button,
        {
          borderColor,
          backgroundColor,
          opacity: disabled ? 0.65 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.buttonLabel,
          { color: isPrimary || isDanger ? "#ffffff" : palette.textPrimary },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

interface SectionCardProps {
  title: string;
  subtitle?: string;
  palette: ThemePalette;
  children: ReactNode;
}

export function SectionCard({ title, subtitle, palette, children }: Readonly<SectionCardProps>) {
  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]}>{subtitle}</Text>
      ) : null}
      <View style={styles.cardBody}>{children}</View>
    </View>
  );
}

interface ChipProps {
  label: string;
  palette: ThemePalette;
  active?: boolean;
  onPress?: () => void;
}

export function AppChip({ label, palette, active = false, onPress }: Readonly<ChipProps>) {
  const backgroundColor = active ? palette.accentSoft : palette.surfaceMuted;
  const borderColor = active ? palette.accent : palette.border;
  const labelColor = active ? palette.accentStrong : palette.textSecondary;

  if (!onPress) {
    return (
      <View style={[styles.chip, { backgroundColor, borderColor }]}>
        <Text style={[styles.chipLabel, { color: labelColor }]}>{label}</Text>
      </View>
    );
  }

  return (
    <Pressable
      onPress={() => {
        triggerTapHaptic();
        onPress();
      }}
      style={[styles.chip, { backgroundColor, borderColor }]}
    >
      <Text style={[styles.chipLabel, { color: labelColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    borderRadius: 0,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonLabel: {
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  card: {
    width: "100%",
    borderRadius: 0,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "800",
  },
  cardSubtitle: {
    fontSize: 13,
    fontWeight: "500",
  },
  cardBody: {
    gap: 10,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 0,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignSelf: "flex-start",
  },
  chipLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
});
