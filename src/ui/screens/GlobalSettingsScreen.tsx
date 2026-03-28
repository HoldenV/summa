import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAppSettingsStore } from "../../state/appSettingsStore";
import { type AccentName, useThemeStore } from "../../state/themeStore";
import { AppChip, SectionCard } from "../components/AppPrimitives";
import { SettingsSyncPanel } from "../components/SettingsSyncPanel";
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

  const mode = useThemeStore((state) => state.mode);
  const accent = useThemeStore((state) => state.accent);
  const setMode = useThemeStore((state) => state.setMode);
  const setAccent = useThemeStore((state) => state.setAccent);

  const hapticsEnabled = useAppSettingsStore((state) => state.hapticsEnabled);
  const setHapticsEnabled = useAppSettingsStore((state) => state.setHapticsEnabled);
  const persistCurrentSettings = useAppSettingsStore((state) => state.persistCurrentSettings);

  const onModeChange = (nextMode: "light" | "dark") => {
    setMode(nextMode);
    void persistCurrentSettings();
  };

  const onAccentChange = (nextAccent: AccentName) => {
    setAccent(nextAccent);
    void persistCurrentSettings();
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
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
              label="Light"
              palette={palette}
              active={mode === "light"}
              onPress={() => onModeChange("light")}
            />
            <AppChip
              label="Dark"
              palette={palette}
              active={mode === "dark"}
              onPress={() => onModeChange("dark")}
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
                void setHapticsEnabled(true);
              }}
            />
            <AppChip
              label="Haptics Off"
              palette={palette}
              active={!hapticsEnabled}
              onPress={() => {
                void setHapticsEnabled(false);
              }}
            />
          </View>
        </SectionCard>

        <SettingsSyncPanel palette={palette} />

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
    </SafeAreaView>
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
});
