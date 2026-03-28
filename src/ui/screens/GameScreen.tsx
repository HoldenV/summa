import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { isMoveValid } from "../../domain/kenken/validator";
import { useGameSettingsStore } from "../../state/gameSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { AppButton, AppChip } from "../components/AppPrimitives";
import { KenKenBoard } from "../components/KenKenBoard";
import { triggerSuccessHaptic, triggerTapHaptic, triggerWarningHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface GameScreenProps {
  onOpenGameSettings: () => void;
  onCompleted: () => void;
}

interface SelectedCell {
  row: number;
  col: number;
}

function formatElapsed(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");

  return `${minutes}:${seconds}`;
}

function buildHelperText(isHydrating: boolean, isNoteMode: boolean, isStrikeMode: boolean): string {
  if (isHydrating) {
    return "Restoring your last local session...";
  }

  if (isStrikeMode) {
    return "Strike mode: tap digits to strike or unstrike notes.";
  }

  if (isNoteMode) {
    return "Note mode: tap digits to toggle candidates.";
  }

  return "Long-press any cell to jump into note mode.";
}

export function GameScreen({ onOpenGameSettings, onCompleted }: Readonly<GameScreenProps>) {
  const palette = useThemePalette();

  const puzzle = usePuzzleStore((state) => state.puzzle);
  const grid = usePuzzleStore((state) => state.grid);
  const notes = usePuzzleStore((state) => state.notes);
  const struckNotes = usePuzzleStore((state) => state.struckNotes);
  const elapsedSeconds = usePuzzleStore((state) => state.elapsedSeconds);
  const hintsUsed = usePuzzleStore((state) => state.hintsUsed);
  const aidsUsed = usePuzzleStore((state) => state.aidsUsed);
  const mistakes = usePuzzleStore((state) => state.mistakes);
  const resetsUsed = usePuzzleStore((state) => state.resetsUsed);
  const isHydrating = usePuzzleStore((state) => state.isHydrating);
  const isNoteMode = usePuzzleStore((state) => state.isNoteMode);
  const isStrikeMode = usePuzzleStore((state) => state.isStrikeMode);
  const syncStatus = usePuzzleStore((state) => state.syncStatus);
  const pendingAttempts = usePuzzleStore((state) => state.pendingAttempts);
  const tick = usePuzzleStore((state) => state.tick);
  const recordHint = usePuzzleStore((state) => state.recordHint);
  const recordAid = usePuzzleStore((state) => state.recordAid);
  const submit = usePuzzleStore((state) => state.submit);
  const reset = usePuzzleStore((state) => state.reset);
  const syncPendingAttempts = usePuzzleStore((state) => state.syncPendingAttempts);
  const setCellValue = usePuzzleStore((state) => state.setCellValue);
  const toggleCellNote = usePuzzleStore((state) => state.toggleCellNote);
  const toggleCellStruckNote = usePuzzleStore((state) => state.toggleCellStruckNote);
  const setNoteMode = usePuzzleStore((state) => state.setNoteMode);
  const toggleNoteMode = usePuzzleStore((state) => state.toggleNoteMode);
  const toggleStrikeMode = usePuzzleStore((state) => state.toggleStrikeMode);
  const undo = usePuzzleStore((state) => state.undo);

  const showCageLabels = useGameSettingsStore((state) => state.showCageLabels);

  const [selectedCell, setSelectedCell] = useState<SelectedCell | null>(null);

  useEffect(() => {
    setSelectedCell(null);
  }, [puzzle.id]);

  const helperText = buildHelperText(isHydrating, isNoteMode, isStrikeMode);

  useEffect(() => {
    const interval = setInterval(() => {
      tick();
    }, 1000);

    return () => clearInterval(interval);
  }, [tick]);

  const handleSubmit = () => {
    const solved = submit();

    if (!solved) {
      triggerWarningHaptic();
      Alert.alert("Not solved yet", "Keep going. You can do it.");
      return;
    }

    triggerSuccessHaptic();
    onCompleted();
  };

  const padNumbers = useMemo(() => Array.from({ length: 9 }, (_, index) => index + 1), []);

  const isPadValueEnabled = (value: number): boolean => {
    if (!selectedCell || value > puzzle.size) {
      return false;
    }

    if (isNoteMode || isStrikeMode) {
      return true;
    }

    return isMoveValid(puzzle, grid, selectedCell.row, selectedCell.col, value);
  };

  const applyValue = (value: number) => {
    if (!selectedCell || value > puzzle.size) {
      return;
    }

    if (isStrikeMode) {
      triggerTapHaptic();
      toggleCellStruckNote(selectedCell.row, selectedCell.col, value);
      return;
    }

    if (isNoteMode) {
      triggerTapHaptic();
      toggleCellNote(selectedCell.row, selectedCell.col, value);
      return;
    }

    if (!isPadValueEnabled(value)) {
      triggerWarningHaptic();
      return;
    }

    triggerTapHaptic();
    setCellValue(selectedCell.row, selectedCell.col, value);
  };

  const selectedCellValue = selectedCell ? (grid[selectedCell.row][selectedCell.col] ?? 0) : 0;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View
          style={[styles.topBar, { borderColor: palette.border, backgroundColor: palette.surface }]}
        >
          <View>
            <Text style={[styles.title, { color: palette.textPrimary }]}>Game</Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              {puzzle.size}x{puzzle.size} | {puzzle.difficulty}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              triggerTapHaptic();
              onOpenGameSettings();
            }}
            style={[
              styles.menuButton,
              { borderColor: palette.border, backgroundColor: palette.background },
            ]}
          >
            <View style={[styles.menuBar, { backgroundColor: palette.textPrimary }]} />
            <View style={[styles.menuBar, { backgroundColor: palette.textPrimary }]} />
            <View style={[styles.menuBar, { backgroundColor: palette.textPrimary }]} />
          </Pressable>
        </View>

        <View style={styles.metaRow}>
          <AppChip label={`Timer ${formatElapsed(elapsedSeconds)}`} palette={palette} active />
          <AppChip label={`Mistakes ${mistakes}`} palette={palette} />
          <AppChip label={`Resets ${resetsUsed}`} palette={palette} />
          <AppChip label={`Sync ${syncStatus}`} palette={palette} />
          <AppChip label={`Pending ${pendingAttempts.length}`} palette={palette} />
        </View>

        <View
          style={[
            styles.boardPanel,
            { borderColor: palette.border, backgroundColor: palette.surface },
          ]}
        >
          <View style={styles.boardWrap}>
            <KenKenBoard
              puzzle={puzzle}
              grid={grid}
              notes={notes}
              struckNotes={struckNotes}
              selectedCell={selectedCell}
              onSelectCell={(row, col) => setSelectedCell({ row, col })}
              onLongPressCell={(row, col) => {
                setSelectedCell({ row, col });
                setNoteMode(true);
                triggerTapHaptic();
              }}
              showCageLabels={showCageLabels}
              palette={palette}
            />
          </View>
          <Text style={[styles.helperText, { color: palette.textSecondary }]}>{helperText}</Text>
        </View>

        <View style={styles.inputRow}>
          <View style={styles.optionsColumn}>
            <AppButton label="Undo" onPress={undo} palette={palette} />
            <AppButton
              label={isNoteMode ? "Notes On" : "Notes Off"}
              onPress={toggleNoteMode}
              palette={palette}
              kind={isNoteMode ? "primary" : "secondary"}
            />
            <AppButton
              label={isStrikeMode ? "Strike On" : "Strike Off"}
              onPress={toggleStrikeMode}
              palette={palette}
              kind={isStrikeMode ? "primary" : "secondary"}
            />
            <AppButton label={`Hint ${hintsUsed}`} onPress={recordHint} palette={palette} />
            <AppButton label="Reset" onPress={reset} palette={palette} />
          </View>

          <View
            style={[
              styles.numberPad,
              { borderColor: palette.border, backgroundColor: palette.surface },
            ]}
          >
            {padNumbers.map((value) =>
              (() => {
                const isEnabled = isPadValueEnabled(value);
                let backgroundColor = palette.background;

                if (isEnabled === false) {
                  backgroundColor = palette.surfaceMuted;
                } else if (
                  selectedCellValue === value &&
                  isNoteMode === false &&
                  isStrikeMode === false
                ) {
                  backgroundColor = palette.accentSoft;
                }

                return (
                  <Pressable
                    key={value}
                    onPress={() => applyValue(value)}
                    disabled={isEnabled === false}
                    style={[
                      styles.padKey,
                      {
                        borderColor: palette.border,
                        backgroundColor,
                        opacity: isEnabled === false ? 0.45 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.padKeyLabel, { color: palette.textPrimary }]}>
                      {value}
                    </Text>
                  </Pressable>
                );
              })(),
            )}
          </View>

          <View style={styles.optionsColumn}>
            <AppButton label={`Aid ${aidsUsed}`} onPress={recordAid} palette={palette} />
            <AppButton
              label="Clear"
              onPress={() => {
                if (!selectedCell) {
                  return;
                }
                triggerTapHaptic();
                setCellValue(selectedCell.row, selectedCell.col, 0);
              }}
              palette={palette}
            />
            <AppButton label="Submit" onPress={handleSubmit} palette={palette} kind="primary" />
            <AppButton
              label="Sync"
              onPress={() => {
                void syncPendingAttempts();
              }}
              palette={palette}
            />
          </View>
        </View>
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
    paddingTop: 12,
    paddingBottom: 14,
    gap: 10,
  },
  topBar: {
    minHeight: 74,
    borderWidth: 1,
    borderRadius: 0,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  menuButton: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  menuBar: {
    width: 21,
    height: 2,
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  boardPanel: {
    borderWidth: 1,
    borderRadius: 0,
    paddingTop: 8,
    paddingBottom: 8,
    paddingHorizontal: 10,
    gap: 6,
  },
  boardWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  helperText: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  inputRow: {
    marginTop: "auto",
    minHeight: 190,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  numberPad: {
    borderWidth: 1,
    borderRadius: 0,
    width: 176,
    padding: 6,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    justifyContent: "center",
    alignContent: "center",
  },
  padKey: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  padKeyLabel: {
    fontSize: 20,
    fontWeight: "900",
  },
  optionsColumn: {
    width: 90,
    gap: 6,
  },
});
