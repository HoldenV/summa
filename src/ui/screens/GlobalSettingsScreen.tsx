import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { appSettingsDefaults, useAppSettingsStore } from "../../state/appSettingsStore";
import { gameSettingsDefaults, useGameSettingsStore } from "../../state/gameSettingsStore";
import { themeDefaults, type AccentName, useThemeStore } from "../../state/themeStore";
import { AppButton, AppChip, SectionCard } from "../components/AppPrimitives";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface GlobalSettingsScreenProps {
  onBack: () => void;
}

const accentOptions: ReadonlyArray<{ value: AccentName; label: string }> = [
  { value: "ocean", label: "Ocean" },
  { value: "sunset", label: "Sunset" },
  { value: "forest", label: "Forest" },
  { value: "violet", label: "Violet" },
];

export function GlobalSettingsScreen({ onBack }: Readonly<GlobalSettingsScreenProps>) {
  const palette = useThemePalette();
  const [showResetConfirmation, setShowResetConfirmation] = useState(false);

  const mode = useThemeStore((state) => state.mode);
  const accent = useThemeStore((state) => state.accent);
  const setMode = useThemeStore((state) => state.setMode);
  const setAccent = useThemeStore((state) => state.setAccent);

  const hapticsEnabled = useAppSettingsStore((state) => state.hapticsEnabled);
  const setHapticsEnabled = useAppSettingsStore((state) => state.setHapticsEnabled);
  const animationsDisabled = useAppSettingsStore((state) => state.animationsDisabled);
  const setAnimationsDisabled = useAppSettingsStore((state) => state.setAnimationsDisabled);
  const persistCurrentSettings = useAppSettingsStore((state) => state.persistCurrentSettings);
  const resetToDefaults = useAppSettingsStore((state) => state.resetToDefaults);
  const resetGameSettingsToDefaults = useGameSettingsStore((state) => state.resetToDefaults);
  const autoNoteBehavior = useGameSettingsStore((state) => state.autoNoteBehavior);
  const disableHighlighting = useGameSettingsStore((state) => state.disableHighlighting);
  const zenMode = useGameSettingsStore((state) => state.zenMode);

  const hasNonDefaultSettings =
    mode !== themeDefaults.mode ||
    accent !== themeDefaults.accent ||
    hapticsEnabled !== appSettingsDefaults.hapticsEnabled ||
    animationsDisabled !== appSettingsDefaults.animationsDisabled ||
    autoNoteBehavior !== gameSettingsDefaults.autoNoteBehavior ||
    disableHighlighting !== gameSettingsDefaults.disableHighlighting ||
    zenMode !== gameSettingsDefaults.zenMode;

  const onModeChange = (nextMode: "light" | "dark") => {
    setShowResetConfirmation(false);
    setMode(nextMode);
    void persistCurrentSettings();
  };

  const onAccentChange = (nextAccent: AccentName) => {
    setShowResetConfirmation(false);
    setAccent(nextAccent);
    void persistCurrentSettings();
  };

  const handleResetPress = () => {
    triggerTapHaptic();
    if (!showResetConfirmation) {
      setShowResetConfirmation(true);
      return;
    }

    setShowResetConfirmation(false);
    void (async () => {
      await resetToDefaults();
      // `resetGameSettingsToDefaults` is synchronous; do not await a non-Promise
      resetGameSettingsToDefaults();
    })();
  };

  return (
    <View style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>Global Settings</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Tune your app profile
          </Text>
        </View>

        <SectionCard title="Theme Mode" subtitle="Light or dark interface" palette={palette}>
          <View style={styles.optionRow}>
            <AppChip
              label="Dark"
              palette={palette}
              active={mode === "dark"}
              onPress={() => onModeChange("dark")}
            />
            <AppChip
              label="Light"
              palette={palette}
              active={mode === "light"}
              onPress={() => onModeChange("light")}
            />
          </View>
        </SectionCard>

        <SectionCard
          title="Accent Hue"
          subtitle="A compact palette of pleasant accents"
          palette={palette}
        >
          <View style={styles.optionRow}>
            {accentOptions.map((option) => (
              <AppChip
                key={option.value}
                label={option.label}
                palette={palette}
                active={accent === option.value}
                onPress={() => onAccentChange(option.value)}
              />
            ))}
          </View>
        </SectionCard>

        <SectionCard
          title="Feedback"
          subtitle="Tactile response for interactions"
          palette={palette}
        >
          <View style={styles.optionRow}>
            <AppChip
              label="Haptics On"
              palette={palette}
              active={hapticsEnabled}
              onPress={() => {
                setShowResetConfirmation(false);
                void setHapticsEnabled(true);
              }}
            />
            <AppChip
              label="Haptics Off"
              palette={palette}
              active={!hapticsEnabled}
              onPress={() => {
                setShowResetConfirmation(false);
                void setHapticsEnabled(false);
              }}
            />
          </View>
        </SectionCard>

        <SectionCard title="Animations" subtitle="Screen transition effects" palette={palette}>
          <Pressable
            onPress={() => {
              triggerTapHaptic();
              setShowResetConfirmation(false);
              void setAnimationsDisabled(!animationsDisabled);
            }}
            style={styles.checkboxRow}
          >
            <View
              style={[
                styles.checkbox,
                { borderColor: palette.border },
                animationsDisabled && {
                  backgroundColor: palette.accent,
                  borderColor: palette.accent,
                },
              ]}
            >
              {animationsDisabled && <Text style={styles.checkmark}>✓</Text>}
            </View>
            <Text style={[styles.checkboxLabel, { color: palette.textPrimary }]}>
              Disable animations
            </Text>
          </Pressable>
        </SectionCard>

        {hasNonDefaultSettings ? (
          <View style={styles.actionRow}>
            <AppButton
              label={showResetConfirmation ? "Confirm" : "Reset All Settings"}
              onPress={handleResetPress}
              palette={palette}
              kind={showResetConfirmation ? "danger" : "secondary"}
            />
          </View>
        ) : null}

        <Pressable
          onPress={() => {
            triggerTapHaptic();
            onBack();
          }}
          style={[
            styles.backButton,
            { borderColor: palette.border, backgroundColor: palette.surface },
          ]}
        >
          <Text style={[styles.backIcon, { color: palette.textPrimary }]}>{"<"}</Text>
          <Text style={[styles.backLabel, { color: palette.textPrimary }]}>Back</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 14,
    gap: 12,
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.7,
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  actionRow: {
    minHeight: 56,
  },
  backButton: {
    marginTop: "auto",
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
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  checkmark: {
    fontSize: 14,
    fontWeight: "900",
    color: "#ffffff",
    lineHeight: 16,
  },
  checkboxLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
});
