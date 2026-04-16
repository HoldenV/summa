import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { isMoveValid } from "../../domain/puzzle/validator";
import { useGameSettingsStore } from "../../state/gameSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { AppButton } from "../components/AppPrimitives";
import { PuzzleBoard } from "../components/PuzzleBoard";
import { triggerSuccessHaptic, triggerTapHaptic, triggerWarningHaptic } from "../feedback/haptics";
import { useThemePalette, withAlphaFromHsl } from "../theme/themePalette";
import { HintExplanationView } from "../components/HintExplanationView";
import { useEffect, useMemo, useRef, useState } from "react";

import type { PuzzleCellPosition, PuzzleCage } from "../../domain/puzzle/types";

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

function buildHelperText(
  isHydrating: boolean,
  isNoteMode: boolean,
  isStrikeMode: boolean,
  isRecovering: boolean,
): string {
  if (isRecovering) {
    return "Fixing mistakes...";
  }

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
  const isRecovering = usePuzzleStore((state) => state.isRecovering);
  const recoveringCell = usePuzzleStore((state) => state.recoveringCell);
  const isAutoSolving = usePuzzleStore((state) => state.isAutoSolving);
  const autoSolvingCell = usePuzzleStore((state) => state.autoSolvingCell);
  const recoveriesUsed = usePuzzleStore((state) => state.recoveriesUsed);
  const hintsUsed = usePuzzleStore((state) => state.hintsUsed);
  const activeExplanation = usePuzzleStore((state) => state.activeExplanation);
  const highlightedCells = usePuzzleStore((state) => state.highlightedCells);
  const setHighlightedCells = usePuzzleStore((state) => state.setHighlightedCells);
  const dismissExplanation = usePuzzleStore((state) => state.dismissExplanation);
  const flashCells = usePuzzleStore((state) => state.flashCells);
  const hapticPulse = usePuzzleStore((state) => state.hapticPulse);

  const softHighlightColor = useMemo(
    () => withAlphaFromHsl(palette.accent, 0.25),
    [palette.accent],
  );

  const transitionAnim = useRef(new Animated.Value(0)).current;
  const lastHapticPulseRef = useRef(hapticPulse);

  useEffect(() => {
    if (hapticPulse === lastHapticPulseRef.current) {
      return;
    }

    lastHapticPulseRef.current = hapticPulse;
    triggerTapHaptic();
  }, [hapticPulse]);

  useEffect(() => {
    if (activeExplanation) {
      const persistentHighlights: Record<string, string> = {};
      for (const cell of activeExplanation.relevantCells) {
        persistentHighlights[`${cell.row}:${cell.col}`] = softHighlightColor;
      }
      setHighlightedCells(persistentHighlights);

      Animated.timing(transitionAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    } else {
      setHighlightedCells({});
      Animated.timing(transitionAnim, {
        toValue: 0,
        duration: 350,
        useNativeDriver: true,
      }).start();
    }
  }, [activeExplanation, setHighlightedCells, softHighlightColor, transitionAnim]);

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
  const isLeftHandedMode = useGameSettingsStore((state) => state.isLeftHandedMode);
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

  const helperText = buildHelperText(isHydrating, isNoteMode, isStrikeMode, isRecovering);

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
    const cage = puzzle.cages.find((cg: PuzzleCage) =>
      cg.cells.some((cell: PuzzleCellPosition) => cell.row === r && cell.col === c),
    );
    if (cage) {
      const cageCells = cage.cells;

      if (!isMoveValid(puzzle, grid, r, c, val)) {
        cageCells.forEach((cell: PuzzleCellPosition) => {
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

    setErrorMap({});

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

    let clearedValue = false;
    selectedCells.forEach((cell) => {
      if (isStrikeMode) {
        toggleCellStruckNote(cell.row, cell.col, value);
      } else if (isNoteMode) {
        toggleCellNote(cell.row, cell.col, value);
      } else if (grid[cell.row][cell.col] === value) {
        // Clear if tapping the exact same value
        setCellValue(cell.row, cell.col, 0);
        clearedValue = true;
      } else {
        setCellValue(cell.row, cell.col, value);
      }
    });

    if (!isStrikeMode && !isNoteMode && !clearedValue) {
      setSelectedCells([]);
    }

    triggerTapHaptic();
    setActiveNumpadValue(value);
  };

  const notesCount = notes.flat(2).filter((v) => v > 0).length;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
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
                  <Ionicons name="time-outline" size={12} color={palette.accentTertiary} />
                  <View style={[styles.metricSeparator, { backgroundColor: palette.border }]} />
                  <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                    {formatElapsed(elapsedSeconds)}
                  </Text>
                </View>
                <View style={styles.metricItem}>
                  <Ionicons name="sync-outline" size={12} color={palette.accentQuaternary} />
                  <View style={[styles.metricSeparator, { backgroundColor: palette.border }]} />
                  <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                    {recoveriesUsed}
                  </Text>
                </View>
                <View style={styles.metricItem}>
                  <Ionicons name="pencil-outline" size={12} color={palette.accent} />
                  <View style={[styles.metricSeparator, { backgroundColor: palette.border }]} />
                  <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                    {notesCount}
                  </Text>
                </View>
                <View style={styles.metricItem}>
                  <Ionicons name="bulb-outline" size={12} color={palette.accentSecondary} />
                  <View style={[styles.metricSeparator, { backgroundColor: palette.border }]} />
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
            {
              borderColor: palette.border,
              backgroundColor: palette.surface,
              flex: 1,
              flexShrink: 1,
            },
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
              activeNumpadValue={
                disableHighlighting ? 0 : (activeExplanation?.value ?? activeNumpadValue)
              }
              errorMap={errorMap}
              recoveringCell={recoveringCell ?? autoSolvingCell}
              highlightedCells={highlightedCells}
              isEditable={!isRecovering && !isAutoSolving && !activeExplanation}
            />
          </View>
        </View>

        <View style={styles.inputContainer}>
          <Animated.View
            style={[
              styles.inputStack,
              {
                opacity: transitionAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
                transform: [
                  {
                    translateY: transitionAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, 30],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.helperTextWrap}>
              <Text style={[styles.helperText, { color: palette.textSecondary }]}>
                {helperText}
              </Text>
            </View>

            <View
              style={[styles.inputRow, { flexDirection: isLeftHandedMode ? "row" : "row-reverse" }]}
            >
              <View
                style={[
                  styles.numberPad,
                  { borderColor: palette.accent, backgroundColor: palette.surface },
                ]}
              >
                {padNumbers.map((value) => {
                  let isEnabled = value <= puzzle.size;

                  if (isEnabled && selectedCells.length > 0) {
                    isEnabled = selectedCells.every((cell) =>
                      isMoveValid(puzzle, grid, cell.row, cell.col, value),
                    );
                  }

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
                      <Text style={[styles.padKeyLabel, { color: palette.textPrimary }]}>
                        {value}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.optionsColumn}>
                <AppButton
                  label="Undo"
                  onPress={undo}
                  palette={palette}
                  iconName="arrow-undo-outline"
                  iconLibrary="Ionicons"
                />
                <AppButton
                  label="Hint"
                  onPress={recordHint}
                  palette={palette}
                  iconName="lightbulb-variant-outline"
                  iconLibrary="MaterialCommunityIcons"
                />
                <AppButton
                  label="Note"
                  onPress={toggleNoteMode}
                  palette={palette}
                  kind={isNoteMode ? "primary" : "secondary"}
                  iconName="pencil-outline"
                  iconLibrary="MaterialCommunityIcons"
                />
                <AppButton
                  label="/"
                  onPress={toggleStrikeMode}
                  palette={palette}
                  kind={isStrikeMode ? "primary" : "secondary"}
                  labelStyle={{ color: palette.danger, fontSize: 18 }}
                />
              </View>
            </View>
          </Animated.View>

          {activeExplanation && (
            <Animated.View
              style={[
                styles.hintOverlayContainer,
                {
                  opacity: transitionAnim,
                  transform: [
                    {
                      translateY: transitionAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [30, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              <HintExplanationView
                explanation={activeExplanation}
                palette={palette}
                onDismiss={() => {
                  if (activeExplanation.targetCell && activeExplanation.value !== undefined) {
                    setCellValue(
                      activeExplanation.targetCell.row,
                      activeExplanation.targetCell.col,
                      activeExplanation.value,
                    );
                    triggerSuccessHaptic();
                  }
                  dismissExplanation();
                }}
                onFlashCells={(cells) =>
                  flashCells(cells, palette.accentStrong, softHighlightColor)
                }
              />
            </Animated.View>
          )}
        </View>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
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
    justifyContent: "center",
    paddingHorizontal: 8,
    gap: 2,
  },
  metricSeparator: {
    width: 12,
    height: 1,
    opacity: 0.5,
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
    flex: 1,
    minHeight: 250,
    borderWidth: 1,
    borderRadius: 0,
    paddingTop: 6,
    paddingBottom: 4,
    paddingHorizontal: 8,
    gap: 2,
    zIndex: 1, // Stay above the input area to prevent climbing overlaps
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
  helperTextWrap: {
    paddingVertical: 4,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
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
    width: 100,
    justifyContent: "center",
    gap: 10,
  },
  inputContainer: {
    flex: 0.8,
    minHeight: 220,
    position: "relative",
    paddingBottom: 4,
    zIndex: 2, // Ensure interactions aren't blocked
  },
  inputStack: {
    flex: 1,
    justifyContent: "center",
  },
  hintOverlayContainer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    paddingTop: 24, // Match helper text + gap spacing
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  hintOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});
