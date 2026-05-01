import { Animated, Dimensions, Pressable, StyleSheet, Text, View } from "react-native";

import { isMoveValid } from "../../domain/puzzle/validator";
import { useGameSettingsStore } from "../../state/gameSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { AppButton } from "../components/AppPrimitives";
import { GameMetricsBar } from "../components/GameMetricsBar";
import { NumberPad } from "../components/NumberPad";
import { PuzzleBoard } from "../components/PuzzleBoard";
import { triggerSuccessHaptic, triggerTapHaptic, triggerWarningHaptic } from "../feedback/haptics";
import { useThemePalette, withAlphaFromHsl } from "../theme/themePalette";
import { HintExplanationView } from "../components/HintExplanationView";
import { GameReceiptPanel } from "../components/GameReceiptPanel";
import { useEffect, useMemo, useRef, useState } from "react";

import type { HintExplanation, PuzzleCellPosition, PuzzleCage } from "../../domain/puzzle/types";

interface GameScreenProps {
  onOpenGameSettings: () => void;
  onBackHome: () => void;
  isActive?: boolean;
  interactionLocked?: boolean;
}

interface SelectedCell {
  row: number;
  col: number;
}

function toCellKey(row: number, col: number): string {
  return `${row}:${col}`;
}

function addHintHighlight(
  highlightedValuesByCell: Map<string, Set<number>>,
  row: number,
  col: number,
  value: number,
): void {
  const key = toCellKey(row, col);
  const current = highlightedValuesByCell.get(key) ?? new Set<number>();
  current.add(value);
  highlightedValuesByCell.set(key, current);
}

function addRelevantCellHintHighlights(
  explanation: HintExplanation,
  grid: number[][],
  addHighlight: (row: number, col: number) => void,
): void {
  for (const cell of explanation.relevantCells) {
    if (grid[cell.row]?.[cell.col] === 0) {
      addHighlight(cell.row, cell.col);
    }
  }

  if (explanation.targetCell) {
    addHighlight(explanation.targetCell.row, explanation.targetCell.col);
  }
}

function isCageTechnique(technique: HintExplanation["technique"]): boolean {
  return technique === "CageConstraint" || technique === "CageHiddenSingle";
}

function addCageBlockerHintHighlights(
  explanation: HintExplanation,
  grid: number[][],
  puzzleSize: number,
  value: number,
  addHighlight: (row: number, col: number) => void,
): void {
  if (!isCageTechnique(explanation.technique)) {
    return;
  }

  for (const cell of explanation.relevantCells) {
    if (grid[cell.row]?.[cell.col] !== 0) {
      continue;
    }

    for (let col = 0; col < puzzleSize; col += 1) {
      if (grid[cell.row]?.[col] === value) {
        addHighlight(cell.row, col);
      }
    }

    for (let row = 0; row < puzzleSize; row += 1) {
      if (grid[row]?.[cell.col] === value) {
        addHighlight(row, cell.col);
      }
    }
  }
}

function serializeHintHighlights(
  highlightedValuesByCell: Map<string, Set<number>>,
): Record<string, number[]> {
  const serialized: Record<string, number[]> = {};
  for (const [key, values] of highlightedValuesByCell.entries()) {
    serialized[key] = [...values];
  }
  return serialized;
}

function buildHintValueHighlights(
  explanation: HintExplanation | null,
  grid: number[][],
  puzzleSize: number,
): Record<string, number[]> {
  if (!explanation) {
    return {};
  }

  const highlightedValuesByCell = new Map<string, Set<number>>();

  if (explanation.value !== undefined) {
    const hintValue = explanation.value;
    const addHighlight = (row: number, col: number) => {
      addHintHighlight(highlightedValuesByCell, row, col, hintValue);
    };

    addRelevantCellHintHighlights(explanation, grid, addHighlight);
    addCageBlockerHintHighlights(explanation, grid, puzzleSize, hintValue, addHighlight);
  }

  if (explanation.targets) {
    for (const t of explanation.targets) {
      addHintHighlight(highlightedValuesByCell, t.row, t.col, t.value);
    }
  }

  return serializeHintHighlights(highlightedValuesByCell);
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

  return "";
}

export function GameScreen({
  onOpenGameSettings,
  onBackHome,
  isActive = true,
  interactionLocked = false,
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
  const isComplete = usePuzzleStore((state) => state.isComplete);
  const lastReceipt = usePuzzleStore((state) => state.lastReceipt);

  const softHighlightColor = useMemo(
    () => withAlphaFromHsl(palette.accent, 0.25),
    [palette.accent],
  );

  const screenWidth = Dimensions.get("window").width;
  const transitionAnim = useRef(new Animated.Value(0)).current;
  const completionAnim = useRef(new Animated.Value(0)).current;
  const lastHapticPulseRef = useRef(hapticPulse);

  useEffect(() => {
    if (isComplete) {
      Animated.timing(completionAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    } else {
      completionAnim.setValue(0);
    }
  }, [isComplete, completionAnim]);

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
    if (interactionLocked) {
      return;
    }
    const nextValue = !isNoteMode;
    setNoteMode(nextValue);
    setSelectedCells([]);
    if (nextValue) {
      setStrikeMode(false);
    }
  };

  const toggleStrikeMode = () => {
    if (interactionLocked) {
      return;
    }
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

  const effectiveSelectedCells = useMemo(() => {
    if (activeExplanation) {
      if (activeExplanation.targets) {
        return activeExplanation.targets.map((t) => ({ row: t.row, col: t.col }));
      }
      if (activeExplanation.targetCell) {
        return [activeExplanation.targetCell];
      }
    }
    return selectedCells;
  }, [selectedCells, activeExplanation]);

  const hintValueHighlights = useMemo(
    () => buildHintValueHighlights(activeExplanation, grid, puzzle.size),
    [activeExplanation, grid, puzzle.size],
  );

  useEffect(() => {
    setSelectedCells([]);
    setActiveNumpadValue(0);
    setErrorMap({});
  }, [puzzle.id]);

  const helperText = buildHelperText(isHydrating, isNoteMode, isStrikeMode, isRecovering);
  const isInteractionLocked = isRecovering || isAutoSolving || interactionLocked;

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
    if (interactionLocked) {
      return;
    }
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
    if (interactionLocked) {
      return;
    }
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
    if (interactionLocked) {
      return;
    }
    setSelectedCells([]);
    setActiveNumpadValue(0);
  };

  const handleLongPressCell = (row: number, col: number) => {
    if (interactionLocked) {
      return;
    }
    setSelectedCells([{ row, col }]);
    setStrikeMode(false);
    setNoteMode(true);
    triggerTapHaptic();
  };

  const applyValue = (value: number) => {
    if (interactionLocked) {
      return;
    }
    if (value > puzzle.size) {
      return;
    }

    if (selectedCells.length === 0) {
      triggerTapHaptic();
      setActiveNumpadValue(value === activeNumpadValue ? 0 : value);
      return;
    }

    // During recovery or cascade auto-solve, keep interaction responsive by allowing
    // selection/value prep, but defer actual board mutations until the lock ends.
    if (isInteractionLocked) {
      triggerTapHaptic();
      setActiveNumpadValue(value);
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
    <View style={[{ flex: 1 }, { backgroundColor: palette.background }]}>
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
              <GameMetricsBar
                palette={palette}
                elapsedSeconds={elapsedSeconds}
                recoveriesUsed={recoveriesUsed}
                notesCount={notesCount}
                hintsUsed={hintsUsed}
              />
            )}
          </View>

          <Pressable
            onPress={() => {
              if (interactionLocked) {
                return;
              }
              triggerTapHaptic();
              onOpenGameSettings();
            }}
            disabled={interactionLocked}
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
              selectedCells={effectiveSelectedCells}
              onSelectCell={handleSelectCell}
              onDragSelectCell={handleDragSelectCell}
              onDeselectCell={handleBackgroundPress}
              onLongPressCell={handleLongPressCell}
              isNoteMode={isNoteMode}
              isStrikeMode={isStrikeMode}
              showCageLabels={true}
              disableHighlighting={disableHighlighting}
              palette={palette}
              activeNumpadValue={disableHighlighting || activeExplanation ? 0 : activeNumpadValue}
              errorMap={errorMap}
              recoveringCell={recoveringCell ?? autoSolvingCell}
              highlightedCells={highlightedCells}
              hintValueHighlights={hintValueHighlights}
              isEditable={!isInteractionLocked}
              isComplete={isComplete}
            />
          </View>
        </View>

        <View style={styles.inputContainer}>
          <Animated.View
            style={[
              styles.inputStack,
              {
                position: isComplete ? "absolute" : "relative",
                top: 0,
                left: 0,
                right: 0,
                opacity: transitionAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
                transform: [
                  {
                    translateY: transitionAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, 30],
                    }),
                  },
                  {
                    translateX: completionAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -screenWidth],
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
              <NumberPad
                palette={palette}
                padNumbers={padNumbers}
                puzzleSize={puzzle.size}
                activeNumpadValue={activeNumpadValue}
                selectedCellsLength={effectiveSelectedCells.length}
                isMoveValidForSelected={(val) =>
                  effectiveSelectedCells.every((cell) =>
                    isMoveValid(puzzle, grid, cell.row, cell.col, val),
                  )
                }
                onApplyValue={applyValue}
                onLongPressValue={(value) => {
                  if (interactionLocked) {
                    return;
                  }
                  triggerTapHaptic();
                  const nextValue = value === activeNumpadValue ? 0 : value;
                  setActiveNumpadValue(nextValue);
                  setStrikeMode(false);
                  setNoteMode(nextValue > 0);
                }}
              />

              <View style={styles.optionsColumn}>
                <AppButton
                  label="Undo"
                  onPress={undo}
                  palette={palette}
                  iconName="arrow-undo-outline"
                  iconLibrary="Ionicons"
                  disabled={interactionLocked}
                />
                <AppButton
                  label="Hint"
                  onPress={() => {
                    if (interactionLocked) {
                      return;
                    }
                    setSelectedCells([]);
                    setActiveNumpadValue(0);
                    recordHint();
                  }}
                  palette={palette}
                  iconName="lightbulb-variant-outline"
                  iconLibrary="MaterialCommunityIcons"
                  disabled={interactionLocked}
                />
                <AppButton
                  label="Note"
                  onPress={toggleNoteMode}
                  palette={palette}
                  kind={isNoteMode ? "primary" : "secondary"}
                  iconName="pencil-outline"
                  iconLibrary="MaterialCommunityIcons"
                  disabled={interactionLocked}
                />
                <AppButton
                  label="/"
                  onPress={toggleStrikeMode}
                  palette={palette}
                  kind={isStrikeMode ? "primary" : "secondary"}
                  labelStyle={{ color: palette.danger, fontSize: 18 }}
                  disabled={interactionLocked}
                />
              </View>
            </View>
          </Animated.View>

          {isComplete && lastReceipt && (
            <Animated.View
              style={[
                styles.inputStack,
                {
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  opacity: completionAnim,
                  transform: [
                    {
                      translateX: completionAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [screenWidth, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              <GameReceiptPanel
                puzzle={puzzle}
                receipt={lastReceipt}
                onHome={onBackHome}
                palette={palette}
              />
            </Animated.View>
          )}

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
                  if (activeExplanation.targets) {
                    activeExplanation.targets.forEach((t) => setCellValue(t.row, t.col, t.value));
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
    </View>
  );
}

const styles = StyleSheet.create({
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
    justifyContent: "flex-start",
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
