import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import type { ViewStyle } from "react-native";

import { triggerTapHaptic } from "../feedback/haptics";
import type { ThemePalette } from "../theme/themePalette";

interface ButtonProps {
  label: string;
  onPress: () => void;
  palette: ThemePalette;
  kind?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
  isLoading?: boolean;
  style?: ViewStyle;
}

export function AppButton({
  label,
  onPress,
  palette,
  kind = "secondary",
  disabled = false,
  isLoading = false,
  style,
}: Readonly<ButtonProps>) {
  const isPrimary = kind === "primary";
  const isGhost = kind === "ghost";
  const isDanger = kind === "danger";

  let backgroundColor = palette.surfaceMuted;
  if (isPrimary) {
    backgroundColor = palette.accent;
  } else if (isDanger) {
    backgroundColor = palette.danger;
  } else if (isGhost) {
    backgroundColor = "transparent";
  }

  let borderColor = palette.border;
  if (isPrimary) {
    borderColor = palette.accent;
  } else if (isDanger) {
    borderColor = palette.danger;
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
          opacity: disabled || isLoading ? 0.65 : 1,
        },
        style,
      ]}
    >
      {isLoading ? (
        <ActivityIndicator
          color={
            isPrimary ? palette.textOnAccent : isDanger ? palette.textOnDanger : palette.textPrimary
          }
        />
      ) : (
        <Text
          style={[
            styles.buttonLabel,
            {
              color: isPrimary
                ? palette.textOnAccent
                : isDanger
                  ? palette.textOnDanger
                  : palette.textPrimary,
            },
          ]}
        >
          {label}
        </Text>
      )}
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

interface CheckboxProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
  palette: ThemePalette;
}

export function AppCheckbox({ label, checked, onToggle, palette }: Readonly<CheckboxProps>) {
  const boxBorderColor = checked ? palette.accent : palette.border;
  const boxBackgroundColor = checked ? palette.accentSoft : palette.surfaceMuted;

  return (
    <Pressable
      onPress={() => {
        triggerTapHaptic();
        onToggle();
      }}
      style={styles.checkboxRow}
    >
      <View
        style={[
          styles.checkboxBox,
          { borderColor: boxBorderColor, backgroundColor: boxBackgroundColor },
        ]}
      >
        {checked && <Text style={[styles.checkboxMark, { color: palette.accent }]}>✓</Text>}
      </View>
      <Text style={[styles.checkboxLabel, { color: palette.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 0,
    borderWidth: 1,
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonLabel: {
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 18,
    includeFontPadding: false,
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
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderRadius: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxMark: {
    fontSize: 14,
    fontWeight: "900",
    includeFontPadding: false,
  },
  checkboxLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
});
