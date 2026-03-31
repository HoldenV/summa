import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { isMoveValid } from "../../domain/puzzle/validator";
import { useGameSettingsStore } from "../../state/gameSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { AppButton } from "../components/AppPrimitives";
import { PuzzleBoard } from "../components/PuzzleBoard";
import { triggerSuccessHaptic, triggerTapHaptic, triggerWarningHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface GameScreenProps {
  onOpenGameSettings: () => void;
  onCompleted: () => void;
  isActive?: boolean;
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
    return "Strike mode active";
  }

  if (isNoteMode) {
    return "Note mode active";
  }

  return "Tapping a number on the board highlights it.";
}

export function GameScreen({
  onOpenGameSettings,
  onCompleted,
  isActive = true,
}: Readonly<GameScreenProps>) {
  const palette = useThemePalette();

  const puzzle = usePuzzleStore((state) => state.puzzle);
  const grid = usePuzzleStore((state) => state.grid);
  const notes = usePuzzleStore((state) => state.notes);
  const systemNotes = usePuzzleStore((state) => state.systemNotes);
  const excludedNotes = usePuzzleStore((state) => state.excludedNotes);
  const struckNotes = usePuzzleStore((state) => state.struckNotes);
  const elapsedSeconds = usePuzzleStore((state) => state.elapsedSeconds);
  const isHydrating = usePuzzleStore((state) => state.isHydrating);
  const isNoteMode = usePuzzleStore((state) => state.isNoteMode);
  const isStrikeMode = usePuzzleStore((state) => state.isStrikeMode);
  const tick = usePuzzleStore((state) => state.tick);
  const recordHint = usePuzzleStore((state) => state.recordHint);
  const submit = usePuzzleStore((state) => state.submit);
  const setCellValue = usePuzzleStore((state) => state.setCellValue);
  const toggleCellNote = usePuzzleStore((state) => state.toggleCellNote);
  const toggleCellStruckNote = usePuzzleStore((state) => state.toggleCellStruckNote);
  const setNoteMode = usePuzzleStore((state) => state.setNoteMode);
  const setStrikeMode = usePuzzleStore((state) => state.setStrikeMode);
  const undo = usePuzzleStore((state) => state.undo);

  const toggleNoteMode = () => {
    const nextValue = !isNoteMode;
    setNoteMode(nextValue);
    setSelectedCells([]);
    if (nextValue) {
      setStrikeMode(false);
    }
  };

  const toggleStrikeMode = () => {
    const nextValue = !isStrikeMode;
    setStrikeMode(nextValue);
    setSelectedCells([]);
    if (nextValue) {
      setNoteMode(false);
    }
  };

  const zenMode = useGameSettingsStore((state) => state.zenMode);
  const disableHighlighting = useGameSettingsStore((state) => state.disableHighlighting);
  const autoNoteBehavior = useGameSettingsStore((state) => state.autoNoteBehavior);

  const [selectedCells, setSelectedCells] = useState<SelectedCell[]>([]);
  const [activeNumpadValue, setActiveNumpadValue] = useState<number>(0);
  const [errorMap, setErrorMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelectedCells([]);
    setActiveNumpadValue(0);
    setErrorMap({});
  }, [puzzle.id]);

  const helperText = buildHelperText(isHydrating, isNoteMode, isStrikeMode);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const interval = setInterval(() => {
      tick();
    }, 1000);

    return () => clearInterval(interval);
  }, [tick, isActive]);

  const validateCell = (
    r: number,
    c: number,
    val: number,
    nextErrorMap: Record<string, boolean>,
  ) => {
    // Row/Col uniqueness check
    const rowValues = grid[r];
    const colValues = grid.map((row) => row[c]);

    const isRowError = rowValues.filter((v) => v === val).length > 1;
    const isColError = colValues.filter((v) => v === val).length > 1;

    if (isRowError || isColError) {
      nextErrorMap[`${r}:${c}`] = true;
    }

    // Cage validation
    const cage = puzzle.cages.find((cg) =>
      cg.cells.some((cell) => cell.row === r && cell.col === c),
    );
    if (cage) {
      const cageCells = cage.cells;
      const cageValues = cageCells.map((cell) => grid[cell.row][cell.col]);
      const isCageFull = cageValues.every((v) => v > 0);

      if (isCageFull && !isMoveValid(puzzle, grid, r, c, val)) {
        cageCells.forEach((cell) => {
          nextErrorMap[`${cell.row}:${cell.col}`] = true;
        });
      }
    }
  };

  const checkErrors = () => {
    const nextErrorMap: Record<string, boolean> = {};
    let isFull = true;

    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        const val = grid[r][c];
        if (val === 0) {
          isFull = false;
          continue;
        }

        validateCell(r, c, val, nextErrorMap);
      }
    }

    setErrorMap(nextErrorMap);

    if (isFull && Object.keys(nextErrorMap).length === 0) {
      const solved = submit();
      if (solved) {
        triggerSuccessHaptic();
        setSelectedCells([]);
        onCompleted();
      } else {
        triggerWarningHaptic();
      }
    }
  };

  useEffect(() => {
    if (!isHydrating) {
      checkErrors();
    }
  }, [grid, isHydrating]);

  const padNumbers = useMemo(() => Array.from({ length: 9 }, (_, index) => index + 1), []);

  const handleSelectCell = (row: number, col: number) => {
    const isAlreadySelected = selectedCells.some((c) => c.row === row && c.col === col);

    if (isAlreadySelected) {
      if (selectedCells.length === 1) {
        setSelectedCells([]);
        setNoteMode(false);
        setStrikeMode(false);
      } else {
        setSelectedCells((prev) => prev.filter((c) => c.row !== row || c.col !== col));
      }
    } else {
      setSelectedCells([{ row, col }]);
    }

    const cellValue = grid[row][col];
    if (cellValue > 0) {
      setActiveNumpadValue(cellValue);
    } else {
      setActiveNumpadValue(0);
    }

    triggerTapHaptic();
  };

  const handleDragSelectCell = (row: number, col: number) => {
    setSelectedCells((prev) => {
      const exists = prev.some((c) => c.row === row && c.col === col);
      if (!exists) {
        return [...prev, { row, col }];
      }
      return prev;
    });
    triggerTapHaptic();
  };

  const handleBackgroundPress = () => {
    setSelectedCells([]);
    setActiveNumpadValue(0);
  };

  const handleLongPressCell = (row: number, col: number) => {
    setSelectedCells([{ row, col }]);
    setStrikeMode(false);
    setNoteMode(true);
    triggerTapHaptic();
  };

  const applyValue = (value: number) => {
    if (value > puzzle.size) {
      return;
    }

    if (selectedCells.length === 0) {
      triggerTapHaptic();
      setActiveNumpadValue(value === activeNumpadValue ? 0 : value);
      return;
    }

    selectedCells.forEach((cell) => {
      if (isStrikeMode) {
        toggleCellStruckNote(cell.row, cell.col, value);
      } else if (isNoteMode) {
        toggleCellNote(cell.row, cell.col, value);
      } else {
        // Clear if tapping the exact same value
        if (grid[cell.row][cell.col] === value) {
          setCellValue(cell.row, cell.col, 0);
        } else {
          setCellValue(cell.row, cell.col, value);
        }
      }
    });

    triggerTapHaptic();
    setActiveNumpadValue(value);
  };

  const hintsUsed = usePuzzleStore((state) => state.hintsUsed);
  const errorCount = Object.keys(errorMap || {}).length;
  const notesCount = Object.values(notes || {})
    .flat(2)
    .filter((v) => v > 0).length;

  return (
    <View style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <Pressable style={styles.content} onPress={handleBackgroundPress}>
        <View
          style={[
            styles.topBar,
            { borderColor: palette.border, backgroundColor: palette.surfaceAccented },
          ]}
        >
          <View style={styles.topHeaderInfo}>
            <View>
              <Text style={[styles.title, { color: palette.accentSecondaryStrong }]}>Game</Text>
              <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                {puzzle.size}x{puzzle.size} | {puzzle.difficulty}
              </Text>
            </View>

            {!zenMode && (
              <View style={styles.metricsGroup}>
                <View style={styles.metricItem}>
                  <Text style={[styles.metricLabel, { color: palette.accentSecondary }]}>Time</Text>
                  <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                    {formatElapsed(elapsedSeconds)}
                  </Text>
                </View>
                <View style={styles.metricItem}>
                  <Text style={[styles.metricLabel, { color: palette.accentSecondary }]}>Err</Text>
                  <Text
                    style={[
                      styles.metricValue,
                      { color: errorCount > 0 ? palette.danger : palette.textPrimary },
                    ]}
                  >
                    {errorCount}
                  </Text>
                </View>
                <View style={styles.metricItem}>
                  <Text style={[styles.metricLabel, { color: palette.accentSecondary }]}>Note</Text>
                  <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                    {notesCount}
                  </Text>
                </View>
                <View style={styles.metricItem}>
                  <Text style={[styles.metricLabel, { color: palette.accentSecondary }]}>Hint</Text>
                  <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                    {hintsUsed}
                  </Text>
                </View>
              </View>
            )}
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

        <View
          style={[
            styles.boardPanel,
            { borderColor: palette.border, backgroundColor: palette.surface },
          ]}
        >
          <View style={styles.boardWrap}>
            <PuzzleBoard
              puzzle={puzzle}
              grid={grid}
              notes={notes}
              systemNotes={systemNotes}
              excludedNotes={excludedNotes}
              struckNotes={struckNotes}
              autoNoteBehavior={autoNoteBehavior}
              selectedCells={selectedCells}
              onSelectCell={handleSelectCell}
              onDragSelectCell={handleDragSelectCell}
              onDeselectCell={handleBackgroundPress}
              onLongPressCell={handleLongPressCell}
              isNoteMode={isNoteMode}
              isStrikeMode={isStrikeMode}
              showCageLabels={true}
              disableHighlighting={disableHighlighting}
              palette={palette}
              activeNumpadValue={activeNumpadValue}
              errorMap={errorMap}
            />
          </View>
          <Text style={[styles.helperText, { color: palette.textSecondary }]}>{helperText}</Text>
        </View>

        <View style={styles.inputRow}>
          <View
            style={[
              styles.numberPad,
              { borderColor: palette.accentSecondary, backgroundColor: palette.surface },
            ]}
          >
            {padNumbers.map((value) => {
              const isEnabled = value <= puzzle.size;
              let backgroundColor = palette.background;
              const isSelected = activeNumpadValue === value;

              if (!isEnabled) {
                backgroundColor = palette.surfaceMuted;
              } else if (isSelected) {
                backgroundColor = palette.accentSecondarySoft;
              }

              return (
                <Pressable
                  key={value}
                  onPress={() => applyValue(value)}
                  onLongPress={() => {
                    triggerTapHaptic();
                    const nextValue = value === activeNumpadValue ? 0 : value;
                    setActiveNumpadValue(nextValue);
                    setStrikeMode(false);
                    setNoteMode(nextValue > 0);
                  }}
                  disabled={!isEnabled}
                  style={[
                    styles.padKey,
                    {
                      borderColor: isSelected ? palette.accent : palette.border,
                      backgroundColor,
                      opacity: isEnabled ? 1 : 0.45,
                    },
                  ]}
                >
                  <Text style={[styles.padKeyLabel, { color: palette.textPrimary }]}>{value}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.optionsColumn}>
            <AppButton label="Undo" onPress={undo} palette={palette} />
            <AppButton label="Hint" onPress={recordHint} palette={palette} />
            <AppButton
              label="Note"
              onPress={toggleNoteMode}
              palette={palette}
              kind={isNoteMode ? "primary" : "secondary"}
            />
            <AppButton
              label="Strike"
              onPress={toggleStrikeMode}
              palette={palette}
              kind={isStrikeMode ? "primary" : "secondary"}
            />
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 6,
  },
  topBar: {
    minHeight: 64,
    borderWidth: 1,
    borderRadius: 0,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topHeaderInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  metricsGroup: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  metricItem: {
    alignItems: "center",
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  metricValue: {
    fontSize: 13,
    fontWeight: "900",
  },
  menuButton: {
    width: 44,
    height: 44,
    borderWidth: 1,
    borderRadius: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  menuBar: {
    width: 20,
    height: 2,
  },
  title: {
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  subtitle: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  boardPanel: {
    borderWidth: 1,
    borderRadius: 0,
    paddingTop: 6,
    paddingBottom: 4,
    paddingHorizontal: 8,
    gap: 2,
  },
  boardWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  helperText: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  inputRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  numberPad: {
    borderWidth: 1,
    borderRadius: 0,
    flex: 1,
    aspectRatio: 1,
    alignSelf: "flex-start",
    padding: 6,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    justifyContent: "center",
    alignContent: "center",
  },
  padKey: {
    width: "30%",
    height: "30%",
    aspectRatio: 1,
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
    width: 86,
    justifyContent: "flex-start",
    gap: 8,
  },
});
