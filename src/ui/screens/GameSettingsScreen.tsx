import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { buildPuzzleCode } from "../../domain/puzzle/puzzleCode";
import { useGameSettingsStore } from "../../state/gameSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { AppBackButton, AppButton, AppCheckbox } from "../components/AppPrimitives";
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

  const autoSolveBehavior = useGameSettingsStore((state) => state.autoSolveBehavior);
  const setAutoSolveBehavior = useGameSettingsStore((state) => state.setAutoSolveBehavior);

  const disableHighlighting = useGameSettingsStore((state) => state.disableHighlighting);
  const setDisableHighlighting = useGameSettingsStore((state) => state.setDisableHighlighting);

  const zenMode = useGameSettingsStore((state) => state.zenMode);
  const setZenMode = useGameSettingsStore((state) => state.setZenMode);

  const isLeftHandedMode = useGameSettingsStore((state) => state.isLeftHandedMode);
  const setIsLeftHandedMode = useGameSettingsStore((state) => state.setIsLeftHandedMode);

  const resetPuzzle = usePuzzleStore((state) => state.reset);
  const recoverBoard = usePuzzleStore((state) => state.recoverBoard);
  const puzzle = usePuzzleStore((state) => state.puzzle);
  const puzzleCode = useMemo(() => buildPuzzleCode(puzzle), [puzzle]);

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
          <Text style={[styles.title, { color: palette.accentSecondaryStrong }]}>
            Game Settings
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>Board</Text>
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
              label="Auto-solve"
              checked={autoSolveBehavior}
              onToggle={() => setAutoSolveBehavior(!autoSolveBehavior)}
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
              label="Hide Metrics"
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
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>Puzzle Code</Text>
          <Text selectable style={[styles.codeText, { color: palette.accentTertiary }]}>
            {puzzleCode}
          </Text>
        </View>

        <View style={styles.buttonRow}>
          <AppButton label="Reset Puzzle" onPress={handleResetPuzzle} palette={palette} />
          <AppButton label="Recover Board" onPress={handleRecoverBoard} palette={palette} />
        </View>

        <View style={styles.footer}>
          <AppButton label="Leave Game" onPress={onLeaveGame} palette={palette} kind="danger" />
          <AppBackButton onPress={onBack} palette={palette} />
        </View>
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
    gap: 16,
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  section: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  settingRow: {
    gap: 8,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 8,
  },
  codeText: {
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 1.7,
    paddingVertical: 4,
  },
  footer: {
    marginTop: "auto",
    gap: 12,
  },
});
