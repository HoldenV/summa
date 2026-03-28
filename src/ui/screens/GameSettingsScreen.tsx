import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useGameSettingsStore } from "../../state/gameSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { AppButton, AppChip, SectionCard } from "../components/AppPrimitives";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface GameSettingsScreenProps {
  onBack: () => void;
  onLeaveGame: () => void;
}

export function GameSettingsScreen({ onBack, onLeaveGame }: Readonly<GameSettingsScreenProps>) {
  const palette = useThemePalette();

  const autoNoteBehavior = useGameSettingsStore((state) => state.autoNoteBehavior);
  const setAutoNoteBehavior = useGameSettingsStore((state) => state.setAutoNoteBehavior);

  const disableHighlighting = useGameSettingsStore((state) => state.disableHighlighting);
  const setDisableHighlighting = useGameSettingsStore((state) => state.setDisableHighlighting);

  const zenMode = useGameSettingsStore((state) => state.zenMode);
  const setZenMode = useGameSettingsStore((state) => state.setZenMode);

  const resetToDefaults = useGameSettingsStore((state) => state.resetToDefaults);

  const resetPuzzle = usePuzzleStore((state) => state.reset);

  const handleResetPuzzle = () => {
    resetPuzzle();
    onBack();
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>Game Settings</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Tune board behavior for your play style
          </Text>
        </View>

        <SectionCard title="Board Behavior" subtitle="Input and visibility" palette={palette}>
          <View style={styles.settingRow}>
            <Text style={[styles.settingLabel, { color: palette.textPrimary }]}>
              Auto-note behavior
            </Text>
            <View style={styles.optionRow}>
              <AppChip
                label="On"
                palette={palette}
                active={autoNoteBehavior}
                onPress={() => setAutoNoteBehavior(true)}
              />
              <AppChip
                label="Off"
                palette={palette}
                active={!autoNoteBehavior}
                onPress={() => setAutoNoteBehavior(false)}
              />
            </View>
          </View>

          <View style={styles.settingRow}>
            <Text style={[styles.settingLabel, { color: palette.textPrimary }]}>
              Disable Highlighting
            </Text>
            <View style={styles.optionRow}>
              <AppChip
                label="On"
                palette={palette}
                active={disableHighlighting}
                onPress={() => setDisableHighlighting(true)}
              />
              <AppChip
                label="Off"
                palette={palette}
                active={!disableHighlighting}
                onPress={() => setDisableHighlighting(false)}
              />
            </View>
          </View>

          <View style={styles.settingRow}>
            <Text style={[styles.settingLabel, { color: palette.textPrimary }]}>
              Zen Mode (Hide metrics)
            </Text>
            <View style={styles.optionRow}>
              <AppChip
                label="On"
                palette={palette}
                active={zenMode}
                onPress={() => setZenMode(true)}
              />
              <AppChip
                label="Off"
                palette={palette}
                active={!zenMode}
                onPress={() => setZenMode(false)}
              />
            </View>
          </View>
        </SectionCard>

        <SectionCard title="Actions" subtitle="Reset behavior or puzzle progress" palette={palette}>
          <View style={styles.buttonRow}>
            <AppButton label="Reset Settings" onPress={resetToDefaults} palette={palette} />
            <AppButton label="Reset Puzzle" onPress={handleResetPuzzle} palette={palette} />
          </View>
          <View style={styles.buttonRow}>
            <AppButton label="Leave Game" onPress={onLeaveGame} palette={palette} kind="primary" />
          </View>
        </SectionCard>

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
  settingRow: {
    gap: 8,
  },
  settingLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
  optionRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  buttonRow: {
    flexDirection: "row",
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
