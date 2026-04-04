import { Pressable, StyleSheet, Text, View } from "react-native";

import { useGameSettingsStore } from "../../state/gameSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { AppButton, AppCheckbox, SectionCard } from "../components/AppPrimitives";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface GameSettingsScreenProps {
  onBack: () => void;
  onLeaveGame: () => void;
  isActive?: boolean;
}

export function GameSettingsScreen({ onBack, onLeaveGame }: Readonly<GameSettingsScreenProps>) {
  const palette = useThemePalette();

  const autoNoteBehavior = useGameSettingsStore((state) => state.autoNoteBehavior);
  const setAutoNoteBehavior = useGameSettingsStore((state) => state.setAutoNoteBehavior);

  const disableHighlighting = useGameSettingsStore((state) => state.disableHighlighting);
  const setDisableHighlighting = useGameSettingsStore((state) => state.setDisableHighlighting);

  const zenMode = useGameSettingsStore((state) => state.zenMode);
  const setZenMode = useGameSettingsStore((state) => state.setZenMode);

  const isLeftHandedMode = useGameSettingsStore((state) => state.isLeftHandedMode);
  const setIsLeftHandedMode = useGameSettingsStore((state) => state.setIsLeftHandedMode);

  const resetPuzzle = usePuzzleStore((state) => state.reset);
  const recoverBoard = usePuzzleStore((state) => state.recoverBoard);

  const handleResetPuzzle = () => {
    resetPuzzle();
    onBack();
  };

  const handleRecoverBoard = () => {
    recoverBoard();
    onBack();
  };

  return (
    <View style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.accentStrong }]}>Game Settings</Text>
          <Text style={[styles.subtitle, { color: palette.accentSecondary }]}>
            Tune board behavior for your play style
          </Text>
        </View>

        <SectionCard title="Board Behavior" subtitle="Input and visibility" palette={palette}>
          <View style={styles.settingRow}>
            <AppCheckbox
              label="Auto-note"
              checked={autoNoteBehavior}
              onToggle={() => setAutoNoteBehavior(!autoNoteBehavior)}
              palette={palette}
            />
          </View>

          <View style={styles.settingRow}>
            <AppCheckbox
              label="Disable Highlighting"
              checked={disableHighlighting}
              onToggle={() => setDisableHighlighting(!disableHighlighting)}
              palette={palette}
            />
          </View>

          <View style={styles.settingRow}>
            <AppCheckbox
              label="Zen Mode (Hide metrics)"
              checked={zenMode}
              onToggle={() => setZenMode(!zenMode)}
              palette={palette}
            />
          </View>

          <View style={styles.settingRow}>
            <AppCheckbox
              label="Left-Handed Mode"
              checked={isLeftHandedMode}
              onToggle={() => setIsLeftHandedMode(!isLeftHandedMode)}
              palette={palette}
            />
          </View>
        </SectionCard>

        <SectionCard title="Actions" subtitle="Reset behavior or puzzle progress" palette={palette}>
          <View style={styles.buttonRow}>
            <AppButton label="Reset Puzzle" onPress={handleResetPuzzle} palette={palette} />
            <AppButton label="Recover Board" onPress={handleRecoverBoard} palette={palette} />
          </View>
        </SectionCard>

        <View style={styles.leaveButtonRow}>
          <AppButton label="Leave Game" onPress={onLeaveGame} palette={palette} kind="danger" />
        </View>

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
  settingRow: {
    gap: 8,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 8,
  },
  leaveButtonRow: {
    marginTop: "auto",
    minHeight: 56,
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
});
