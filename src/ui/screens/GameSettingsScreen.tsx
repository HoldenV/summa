import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { buildPuzzleCode } from "../../domain/puzzle/puzzleCode";
import { useGameSettingsStore } from "../../state/gameSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { AppBackButton, AppButton, AppCheckbox, SectionCard } from "../components/AppPrimitives";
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
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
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
              label="Auto-solve (Cascades singles)"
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

        <SectionCard
          title="Puzzle Code"
          subtitle="Reopen this exact board anytime"
          palette={palette}
        >
          <Text selectable style={[styles.codeText, { color: palette.accentTertiary }]}>
            {puzzleCode}
          </Text>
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

        <AppBackButton onPress={onBack} palette={palette} />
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
  codeText: {
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 1.7,
    paddingVertical: 4,
  },
  leaveButtonRow: {
    marginTop: "auto",
    minHeight: 56,
  },
});
