import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { StyleProp, TextStyle, ViewStyle } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { triggerTapHaptic } from "../feedback/haptics";
import type { ThemePalette } from "../theme/themePalette";

interface ButtonProps {
  label: string;
  onPress: () => void;
  palette: ThemePalette;
  kind?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
  isLoading?: boolean;
  style?: StyleProp<ViewStyle>;
  iconName?: string;
  iconLibrary?: "Ionicons" | "MaterialCommunityIcons";
  iconColor?: string;
  labelStyle?: StyleProp<TextStyle>;
}

interface BackButtonProps {
  onPress: () => void;
  palette: ThemePalette;
  label?: string;
  style?: StyleProp<ViewStyle>;
}

type AppButtonKind = NonNullable<ButtonProps["kind"]>;

interface ButtonAppearance {
  backgroundColor: string;
  borderColor: string;
  foregroundColor: string;
}

function getButtonAppearance(kind: AppButtonKind, palette: ThemePalette): ButtonAppearance {
  switch (kind) {
    case "primary":
      return {
        backgroundColor: palette.accent,
        borderColor: palette.accent,
        foregroundColor: palette.textOnAccent,
      };
    case "danger":
      return {
        backgroundColor: palette.danger,
        borderColor: palette.danger,
        foregroundColor: palette.textOnDanger,
      };
    case "ghost":
      return {
        backgroundColor: "transparent",
        borderColor: palette.border,
        foregroundColor: palette.textPrimary,
      };
    case "secondary":
    default:
      return {
        backgroundColor: palette.surfaceMuted,
        borderColor: palette.border,
        foregroundColor: palette.textPrimary,
      };
  }
}

function renderButtonIcon(
  iconLibrary: "Ionicons" | "MaterialCommunityIcons",
  iconName: string,
  iconColor: string,
): ReactNode {
  if (iconLibrary === "MaterialCommunityIcons") {
    return (
      <MaterialCommunityIcons
        name={iconName as keyof typeof MaterialCommunityIcons.glyphMap}
        size={16}
        color={iconColor}
      />
    );
  }

  return <Ionicons name={iconName as keyof typeof Ionicons.glyphMap} size={16} color={iconColor} />;
}

export function AppButton({
  label,
  onPress,
  palette,
  kind = "secondary",
  disabled = false,
  isLoading = false,
  style,
  iconName,
  iconLibrary = "Ionicons",
  iconColor,
  labelStyle,
}: Readonly<ButtonProps>) {
  const appearance = getButtonAppearance(kind, palette);
  const resolvedIconColor = iconColor ?? appearance.foregroundColor;
  const buttonOpacity = disabled || isLoading ? 0.65 : 1;
  const iconElement = iconName ? renderButtonIcon(iconLibrary, iconName, resolvedIconColor) : null;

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
          borderColor: appearance.borderColor,
          backgroundColor: appearance.backgroundColor,
          opacity: buttonOpacity,
        },
        style,
      ]}
    >
      {isLoading ? (
        <ActivityIndicator color={appearance.foregroundColor} />
      ) : (
        <View style={styles.buttonContent}>
          <Text style={[styles.buttonLabel, { color: appearance.foregroundColor }, labelStyle]}>
            {label}
          </Text>
          {iconElement}
        </View>
      )}
    </Pressable>
  );
}

export function AppBackButton({
  onPress,
  palette,
  label = "Back",
  style,
}: Readonly<BackButtonProps>) {
  return (
    <Pressable
      onPress={() => {
        triggerTapHaptic();
        onPress();
      }}
      style={[
        styles.backButton,
        { borderColor: palette.accent, backgroundColor: palette.backgroundAlt },
        style,
      ]}
    >
      <Text style={[styles.backIcon, { color: palette.textPrimary }]}>{"<"}</Text>
      <Text style={[styles.backLabel, { color: palette.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

interface SectionCardProps {
  title: string;
  subtitle?: string;
  palette: ThemePalette;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  bodyStyle?: StyleProp<ViewStyle>;
}

export function SectionCard({
  title,
  subtitle,
  palette,
  children,
  style,
  bodyStyle,
}: Readonly<SectionCardProps>) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.backgroundAlt,
          borderColor: palette.border,
          borderLeftWidth: 3.5,
          borderLeftColor: palette.accent,
        },
        style,
      ]}
    >
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]}>{subtitle}</Text>
        ) : null}
      </View>
      <View style={[styles.cardBody, bodyStyle]}>{children}</View>
    </View>
  );
}

interface StatBlockProps {
  label: string;
  value: string | number;
  palette: ThemePalette;
  color?: string;
  subValue?: string;
}

export function StatBlock({ label, value, palette, color, subValue }: Readonly<StatBlockProps>) {
  return (
    <View
      style={[
        styles.statBlock,
        { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
      ]}
    >
      <Text style={[styles.statLabel, { color: palette.textSecondary }]}>{label}</Text>
      <View style={styles.statValueRow}>
        <Text style={[styles.statValue, { color: color ?? palette.textPrimary }]}>{value}</Text>
        {subValue ? (
          <Text style={[styles.statSubValue, { color: palette.textSecondary }]}>{subValue}</Text>
        ) : null}
      </View>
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

interface ScreenLayoutProps {
  palette: ThemePalette;
  children: ReactNode;
  keyboardMode?: "none" | "avoid" | "overlay";
  withKeyboard?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

export function ScreenLayout({
  palette,
  children,
  keyboardMode,
  withKeyboard,
  style,
  contentContainerStyle,
}: Readonly<ScreenLayoutProps>) {
  const resolvedKeyboardMode = keyboardMode ?? (withKeyboard ? "avoid" : "none");
  const content = <View style={[styles.screenContent, contentContainerStyle]}>{children}</View>;

  let wrapper = content;

  if (resolvedKeyboardMode === "avoid") {
    wrapper = (
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <Pressable style={styles.flex1} onPress={() => Keyboard.dismiss()} accessible={false}>
          {content}
        </Pressable>
      </KeyboardAvoidingView>
    );
  } else if (resolvedKeyboardMode === "overlay") {
    wrapper = (
      <Pressable style={styles.flex1} onPress={() => Keyboard.dismiss()} accessible={false}>
        {content}
      </Pressable>
    );
  }

  return (
    <View style={[styles.safeArea, { backgroundColor: palette.background }, style]}>{wrapper}</View>
  );
}

interface ScreenHeaderProps {
  title: string;
  subtitle?: string | ReactNode;
  palette: ThemePalette;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
}

export function ScreenHeader({
  title,
  subtitle,
  palette,
  style,
  titleStyle,
}: Readonly<ScreenHeaderProps>) {
  let subtitleContent: ReactNode = null;

  if (subtitle) {
    if (typeof subtitle === "string") {
      subtitleContent = (
        <Text style={[styles.screenSubtitle, { color: palette.textSecondary }]}>{subtitle}</Text>
      );
    } else {
      subtitleContent = subtitle;
    }
  }

  return (
    <View style={[styles.screenHeader, style]}>
      <Text style={[styles.screenTitle, { color: palette.accentSecondaryStrong }, titleStyle]}>
        {title}
      </Text>
      {subtitleContent}
    </View>
  );
}

interface AppBrandHeaderProps {
  palette: ThemePalette;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
}

export function AppBrandHeader({ palette, style, titleStyle }: Readonly<AppBrandHeaderProps>) {
  return (
    <ScreenHeader
      title="Summa"
      subtitle="A math sudoku game"
      palette={palette}
      style={[styles.appBrandHeader, style]}
      titleStyle={[styles.appBrandTitle, titleStyle]}
    />
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 0,
    borderWidth: 1,
    minHeight: 48,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  buttonLabel: {
    fontSize: 14,
    fontWeight: "800",
    textAlign: "center",
    lineHeight: 18,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    includeFontPadding: false,
  },
  backButton: {
    height: 56,
    borderWidth: 1,
    borderRadius: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  backIcon: {
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 24,
  },
  backLabel: {
    fontSize: 17,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1,
  },
  card: {
    width: "100%",
    borderRadius: 0,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
  },
  cardHeader: {
    gap: 2,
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
  statBlock: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 0,
    padding: 8,
    gap: 2,
    minHeight: 64,
    justifyContent: "center",
  },
  statLabel: {
    fontSize: 9,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1,
  },
  statValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  statSubValue: {
    fontSize: 12,
    fontWeight: "700",
  },
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  screenContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 14,
    gap: 12,
  },
  screenHeader: {
    gap: 6,
  },
  screenTitle: {
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  screenSubtitle: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.7,
  },
  appBrandHeader: {
    gap: 12,
    marginBottom: 10,
  },
  appBrandTitle: {
    fontSize: 72,
    fontWeight: "900",
    letterSpacing: -1,
    lineHeight: 72,
  },
});
