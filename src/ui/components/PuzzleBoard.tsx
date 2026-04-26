import { memo, useEffect, useMemo, useRef } from "react";
import {
  Animated,
  Dimensions,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";

import type { PuzzleDefinition } from "../../domain/puzzle/types";
import { type ThemePalette, withAlphaFromHsl } from "../theme/themePalette";

interface SelectedCell {
  row: number;
  col: number;
}

interface PuzzleBoardProps {
  puzzle: PuzzleDefinition;
  grid: number[][];
  notes: number[][][];
  systemNotes: number[][][];
  excludedNotes: number[][][];
  struckNotes: number[][][];
  autoNoteBehavior: boolean;
  selectedCells: SelectedCell[];
  onSelectCell: (row: number, col: number) => void;
  onDragSelectCell: (row: number, col: number) => void;
  onDeselectCell: () => void;
  onLongPressCell: (row: number, col: number) => void;
  showCageLabels?: boolean;
  disableHighlighting?: boolean;
  isNoteMode?: boolean;
  isStrikeMode?: boolean;
  palette: ThemePalette;
  activeNumpadValue?: number;
  errorMap?: Record<string, boolean>;
  recoveringCell?: { row: number; col: number } | null;
  highlightedCells?: Record<string, string>;
  hintValueHighlights?: Record<string, number[]>;
  isEditable?: boolean;
  isComplete?: boolean;
}

function buildRowKeys(size: number): string[] {
  return Array.from({ length: size }, (_, rowIndex) => `row-${rowIndex}`);
}

function toCellKey(row: number, col: number): string {
  return `${row}:${col}`;
}

function buildCageLabelMap(puzzle: PuzzleDefinition): Record<string, string> {
  const labels: Record<string, string> = {};

  for (const cage of puzzle.cages) {
    const firstCell = [...cage.cells].sort(
      (left, right) => left.row - right.row || left.col - right.col,
    )[0];

    if (!firstCell) {
      continue;
    }

    let operatorSuffix: string = cage.operator;
    if (cage.operator === "=") {
      operatorSuffix = "";
    } else if (cage.operator === "/") {
      operatorSuffix = "÷";
    }
    labels[toCellKey(firstCell.row, firstCell.col)] = `${cage.target}${operatorSuffix}`;
  }

  return labels;
}

interface GridEdge {
  type: "horizontal" | "vertical";
  row: number;
  col: number;
  length: number;
}

export function PuzzleBoard({
  puzzle,
  grid,
  notes,
  systemNotes,
  excludedNotes,
  struckNotes,
  autoNoteBehavior,
  selectedCells,
  onSelectCell,
  onDragSelectCell,
  onDeselectCell,
  onLongPressCell,
  showCageLabels = true,
  disableHighlighting = false,
  isNoteMode = false,
  isStrikeMode = false,
  palette,
  activeNumpadValue = 0,
  errorMap = {},
  recoveringCell = null,
  highlightedCells = {},
  hintValueHighlights = {},
  isEditable = true,
  isComplete = false,
}: Readonly<PuzzleBoardProps>) {
  const cageLabels = useMemo(() => buildCageLabelMap(puzzle), [puzzle]);
  const rowKeys = useMemo(() => buildRowKeys(puzzle.size), [puzzle.size]);

  const cellToCageId = useMemo(() => {
    const map: Record<string, string> = {};
    puzzle.cages.forEach((cage, index) => {
      cage.cells.forEach((cell) => {
        map[`${cell.row}:${cell.col}`] = `cage-${index}`;
      });
    });
    return map;
  }, [puzzle.cages]);

  const firstSelectedCell = selectedCells[0];

  const screenWidth = Dimensions.get("window").width;
  const boardSize = Math.min(screenWidth - 32, 390);
  const cellSize = Math.max(30, Math.floor(boardSize / puzzle.size));

  const rowHighlight = withAlphaFromHsl(palette.accent, 0.11);
  const matchHighlight = withAlphaFromHsl(palette.accent, 0.22);
  const dangerHighlight = withAlphaFromHsl(palette.danger, 0.15);

  const isEditMode = isNoteMode || isStrikeMode;

  const isCellSelected = (row: number, col: number): boolean => {
    return selectedCells.some((c) => c.row === row && c.col === col);
  };

  const getBackgroundColor = (
    inSelectedAxis: boolean,
    isSameValue: boolean,
    hasStruckActive: boolean,
    isError: boolean,
    isSelected: boolean,
  ) => {
    let backgroundColor = palette.surface;
    if (inSelectedAxis) backgroundColor = rowHighlight;
    if (hasStruckActive) backgroundColor = dangerHighlight;
    if (isSameValue) backgroundColor = matchHighlight;
    if (isError) backgroundColor = dangerHighlight;
    if (isSelected) {
      backgroundColor = "transparent"; // No background fill for any selection mode
    }
    return backgroundColor;
  };

  const cageEdges = useMemo(() => {
    const edges: GridEdge[] = [];

    // Vertical edges (between columns)
    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c <= puzzle.size; c++) {
        const isPerimeter = c === 0 || c === puzzle.size;
        const currentCageId = cellToCageId[`${r}:${c}`];
        const nextCageId = cellToCageId[`${r}:${c - 1}`];

        if (isPerimeter || currentCageId !== nextCageId) {
          edges.push({ type: "vertical", row: r, col: c, length: 1 });
        }
      }
    }

    // Horizontal edges (between rows)
    for (let c = 0; c < puzzle.size; c++) {
      for (let r = 0; r <= puzzle.size; r++) {
        const isPerimeter = r === 0 || r === puzzle.size;
        const currentCageId = cellToCageId[`${r}:${c}`];
        const prevCageId = cellToCageId[`${r - 1}:${c}`];

        if (isPerimeter || currentCageId !== prevCageId) {
          edges.push({ type: "horizontal", row: r, col: c, length: 1 });
        }
      }
    }

    return edges;
  }, [puzzle.size, cellToCageId]);

  const isDraggingRef = useRef(false);
  const lastSelectedCellRef = useRef<{ row: number; col: number } | null>(null);
  const panStartRef = useRef<{
    x: number;
    y: number;
    row: number;
    col: number;
    timeout?: ReturnType<typeof setTimeout>;
  } | null>(null);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => isEditable,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: () => isEditable,
        onMoveShouldSetPanResponderCapture: () => false,
        onPanResponderGrant: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          const col = Math.floor(locationX / cellSize);
          const row = Math.floor(locationY / cellSize);

          if (row < 0 || row >= puzzle.size || col < 0 || col >= puzzle.size) return;

          const isImmediateDrag = isNoteMode || isStrikeMode;

          panStartRef.current = {
            x: locationX,
            y: locationY,
            row,
            col,
            timeout: isImmediateDrag
              ? undefined
              : setTimeout(() => {
                  isDraggingRef.current = true;
                  lastSelectedCellRef.current = { row, col };
                  if (panStartRef.current) panStartRef.current.timeout = undefined;
                  onLongPressCell(row, col);
                }, 220),
          };

          if (isImmediateDrag) {
            isDraggingRef.current = true;
            lastSelectedCellRef.current = { row, col };
            onSelectCell(row, col);
          }
        },
        onPanResponderMove: (evt) => {
          if (!panStartRef.current) return;

          const { locationX, locationY } = evt.nativeEvent;
          const { x, y, timeout } = panStartRef.current;

          if (isDraggingRef.current) {
            const col = Math.floor(locationX / cellSize);
            const row = Math.floor(locationY / cellSize);

            if (row >= 0 && row < puzzle.size && col >= 0 && col < puzzle.size) {
              const lastSelection = lastSelectedCellRef.current;
              if (lastSelection?.row !== row || lastSelection?.col !== col) {
                lastSelectedCellRef.current = { row, col };
                onDragSelectCell(row, col);
              }
            }
          } else {
            const dx = Math.abs(locationX - x);
            const dy = Math.abs(locationY - y);
            if (dx > 10 || dy > 10) {
              if (timeout) clearTimeout(timeout);
              panStartRef.current.timeout = undefined;
            }
          }
        },
        onPanResponderRelease: () => {
          if (panStartRef.current?.timeout) {
            clearTimeout(panStartRef.current.timeout);
            onSelectCell(panStartRef.current.row, panStartRef.current.col);
          }
          isDraggingRef.current = false;
          lastSelectedCellRef.current = null;
          panStartRef.current = null;
        },
        onPanResponderTerminate: () => {
          if (panStartRef.current?.timeout) {
            clearTimeout(panStartRef.current.timeout);
          }
          isDraggingRef.current = false;
          lastSelectedCellRef.current = null;
          panStartRef.current = null;
        },
      }),
    [
      cellSize,
      puzzle.size,
      onSelectCell,
      onLongPressCell,
      onDragSelectCell,
      isNoteMode,
      isStrikeMode,
      isEditable,
    ],
  );

  return (
    <Pressable onPress={() => isEditable && onDeselectCell()} style={styles.boardWrapper}>
      <View
        {...panResponder.panHandlers}
        style={[
          styles.grid,
          {
            width: cellSize * puzzle.size,
            height: cellSize * puzzle.size,
            backgroundColor: palette.surface,
          },
        ]}
      >
        <View style={{ pointerEvents: "none" }}>
          {rowKeys.map((rowKey) => {
            const rowIndex = Number.parseInt(rowKey.replace("row-", ""), 10);
            const row = grid[rowIndex] ?? [];
            const hasSelectedInRow = row.some((_, colIndex) => isCellSelected(rowIndex, colIndex));

            return (
              <View key={rowKey} style={[styles.row, { zIndex: hasSelectedInRow ? 10 : 0 }]}>
                {row.map((value, colIndex) => {
                  const key = toCellKey(rowIndex, colIndex);
                  const cageLabel = cageLabels[key];
                  const isSelected = isCellSelected(rowIndex, colIndex);

                  const inSelectedAxis =
                    !isEditMode &&
                    firstSelectedCell &&
                    (firstSelectedCell.row === rowIndex || firstSelectedCell.col === colIndex);

                  const isSameValue = disableHighlighting
                    ? false
                    : activeNumpadValue > 0 && value === activeNumpadValue;

                  const hasStruckActive =
                    !disableHighlighting &&
                    activeNumpadValue > 0 &&
                    struckNotes[rowIndex]?.[colIndex]?.includes(activeNumpadValue);
                  const isError = errorMap[key] === true;

                  const backgroundColor = getBackgroundColor(
                    disableHighlighting ? false : inSelectedAxis,
                    isSameValue,
                    hasStruckActive,
                    isError,
                    isSelected,
                  );

                  return (
                    <PuzzleCell
                      key={key}
                      rowIndex={rowIndex}
                      colIndex={colIndex}
                      value={value}
                      noteValues={notes[rowIndex]?.[colIndex] ?? []}
                      systemNoteValues={systemNotes[rowIndex]?.[colIndex] ?? []}
                      excludedNoteValues={excludedNotes[rowIndex]?.[colIndex] ?? []}
                      autoNoteBehavior={autoNoteBehavior}
                      struckNoteValues={struckNotes[rowIndex]?.[colIndex] ?? []}
                      cageLabel={showCageLabels ? cageLabel : undefined}
                      palette={palette}
                      puzzleSize={puzzle.size}
                      cellSize={cellSize}
                      backgroundColor={backgroundColor}
                      activeNumpadValue={disableHighlighting ? 0 : activeNumpadValue}
                      isSelected={isSelected}
                      isError={isError}
                      isRecovering={
                        recoveringCell?.row === rowIndex && recoveringCell?.col === colIndex
                      }
                      highlightColor={highlightedCells[`${rowIndex}:${colIndex}`]}
                      hintValues={hintValueHighlights[`${rowIndex}:${colIndex}`] ?? []}
                      isEditMode={isEditMode}
                      selectedBorderColor={isStrikeMode ? palette.danger : palette.accentDark}
                      isComplete={isComplete}
                    />
                  );
                })}
              </View>
            );
          })}
        </View>

        {/* Cage Boundaries Overlay */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {cageEdges.map((edge: GridEdge, index: number) => {
            const isHorizontal = edge.type === "horizontal";
            const thickness = 3.5;
            const halfThickness = thickness / 2;

            const style: ViewStyle = {
              position: "absolute",
              backgroundColor: palette.textOnSurface,
              zIndex: 20,
            };

            if (isHorizontal) {
              style.left = edge.col * cellSize;
              style.top = edge.row * cellSize - halfThickness;
              style.width = cellSize * edge.length;
              style.height = thickness;
            } else {
              style.left = edge.col * cellSize - halfThickness;
              style.top = edge.row * cellSize;
              style.width = thickness;
              style.height = cellSize * edge.length;
            }

            return <View key={`${edge.type}-${index}`} style={style} />;
          })}
        </View>
      </View>
    </Pressable>
  );
}

interface PuzzleCellProps {
  rowIndex: number;
  colIndex: number;
  value: number;
  noteValues: number[];
  systemNoteValues: number[];
  excludedNoteValues: number[];
  autoNoteBehavior: boolean;
  struckNoteValues: number[];
  cageLabel?: string;
  palette: ThemePalette;
  puzzleSize: number;
  cellSize: number;
  backgroundColor: string;
  activeNumpadValue: number;
  isSelected: boolean;
  isError: boolean;
  isRecovering: boolean;
  highlightColor?: string;
  hintValues: number[];
  isEditMode: boolean;
  selectedBorderColor: string;
  isComplete: boolean;
}

const PuzzleCell = memo(function PuzzleCell({
  rowIndex,
  colIndex,
  value,
  noteValues,
  systemNoteValues,
  excludedNoteValues,
  autoNoteBehavior,
  struckNoteValues,
  cageLabel,
  palette,
  puzzleSize,
  cellSize,
  backgroundColor,
  activeNumpadValue,
  isSelected,
  isError,
  isRecovering,
  highlightColor,
  hintValues,
  isEditMode,
  selectedBorderColor,
  isComplete,
}: PuzzleCellProps) {
  const cageLabelSize = Math.max(8, Math.floor(cellSize * 0.15));
  const noteSize = Math.max(7, Math.floor(cellSize * 0.18));
  const valueSize = Math.floor(cellSize * 0.4);

  const noteSet = useMemo(() => new Set(noteValues), [noteValues]);
  const systemNoteSet = useMemo(() => new Set(systemNoteValues), [systemNoteValues]);
  const excludedNoteSet = useMemo(() => new Set(excludedNoteValues), [excludedNoteValues]);
  const struckSet = useMemo(() => new Set(struckNoteValues), [struckNoteValues]);
  const hintSet = useMemo(() => new Set(hintValues), [hintValues]);

  const scale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isRecovering) {
      // Zoom in from outside (Bolder scale effect)
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0,
          duration: 250,
          delay: 50,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      scale.setValue(0);
    }
  }, [isRecovering, scale]);

  const celebrationOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isComplete) {
      celebrationOpacity.setValue(0);
      return;
    }

    const startDelay = Math.random() * 2000;
    const duration = 1000 + Math.random() * 2000;

    const timeout = setTimeout(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(celebrationOpacity, { toValue: 1, duration, useNativeDriver: true }),
          Animated.timing(celebrationOpacity, { toValue: 0, duration, useNativeDriver: true }),
        ]),
      ).start();
    }, startDelay);

    return () => clearTimeout(timeout);
  }, [isComplete, celebrationOpacity]);

  return (
    <View
      style={[
        styles.cell,
        {
          width: cellSize,
          height: cellSize,
          backgroundColor,
          borderBottomWidth: 1,
          borderRightWidth: 1,
          borderTopWidth: rowIndex === 0 ? 1 : 0,
          borderLeftWidth: colIndex === 0 ? 1 : 0,
          borderColor: palette.border,
          zIndex: isSelected || isRecovering ? 10 : 0,
        },
      ]}
    >
      {isSelected && (
        <View
          style={{
            position: "absolute",
            top: 0.5,
            left: 0.5,
            right: 0.5,
            bottom: 0.5,
            zIndex: 10,
            borderWidth: 3.5,
            borderColor: selectedBorderColor,
            borderStyle: isEditMode ? "dashed" : "solid",
            pointerEvents: "none",
          }}
        />
      )}

      {isComplete ? (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: withAlphaFromHsl(palette.accent, 0.4),
              opacity: celebrationOpacity,
              zIndex: 15,
            },
          ]}
          pointerEvents="none"
        />
      ) : highlightColor ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: highlightColor, zIndex: 15 }]} />
      ) : null}

      {isRecovering && (
        <Animated.View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 20,
            borderWidth: 5,
            borderColor: palette.accentStrong,
            opacity: scale.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 1],
            }),
            transform: [
              {
                scale: scale.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1.5, 1],
                }),
              },
            ],
            pointerEvents: "none",
          }}
        />
      )}

      {isError && (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: withAlphaFromHsl(palette.danger, 0.12), pointerEvents: "none" },
          ]}
        />
      )}

      {cageLabel ? (
        <Text
          style={[
            styles.cageLabel,
            { color: palette.textOnSurface, fontSize: cageLabelSize, fontWeight: "900" },
          ]}
        >
          {cageLabel}
        </Text>
      ) : null}

      {value !== 0 && (
        <View style={styles.valueCentering}>
          <Text
            style={[
              styles.value,
              {
                color: hintSet.has(value) ? palette.accentStrong : palette.textOnSurface,
                fontSize: valueSize,
                lineHeight: valueSize * 1.2,
              },
            ]}
          >
            {value}
          </Text>
        </View>
      )}

      {value === 0 && (
        <View
          style={[
            styles.notesContainer,
            {
              paddingTop: cageLabelSize + 4,
              paddingLeft: cageLabelSize + 4,
            },
          ]}
        >
          {Array.from({ length: 9 }, (_, index) => index + 1).map((noteValue) => {
            const isOutOfRange = noteValue > puzzleSize;
            const hasManual = noteSet.has(noteValue);
            const hasSystem = systemNoteSet.has(noteValue);
            const isExcluded = excludedNoteSet.has(noteValue);
            const isPresent = autoNoteBehavior
              ? hasManual || (hasSystem && !isExcluded)
              : hasManual;

            const isStruck = struckSet.has(noteValue);
            const isNumpadHighlighted = activeNumpadValue === noteValue && (isPresent || isStruck);
            const isHintHighlighted = hintSet.has(noteValue) && (isPresent || isStruck);
            const isHighlighted = isNumpadHighlighted || isHintHighlighted;

            let noteColor = withAlphaFromHsl(palette.textOnSurface, 0.6);
            if (isOutOfRange || (!isPresent && !isStruck)) {
              noteColor = "transparent";
            } else if (isStruck) {
              noteColor = palette.danger;
            } else if (isHighlighted) {
              noteColor = palette.accentStrong;
            }

            return (
              <View key={noteValue} style={styles.noteWrapper}>
                <Text
                  style={[
                    styles.noteValue,
                    {
                      fontSize: noteSize,
                      color: noteColor,
                      textDecorationLine: isStruck ? "line-through" : "none",
                      fontWeight: isHighlighted ? "900" : "700",
                    },
                  ]}
                >
                  {noteValue}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  boardWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  grid: {
    borderRadius: 0,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
  },
  cell: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  cageLabel: {
    position: "absolute",
    top: 4,
    left: 4,
    fontWeight: "900",
  },
  valueCentering: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 2, // Fine-tuned vertical alignment adjustment
  },
  value: {
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  notesContainer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
  },
  noteWrapper: {
    width: "33.3%",
    height: "33.3%",
    alignItems: "center",
    justifyContent: "center",
  },
  noteValue: {
    fontWeight: "600",
    textAlign: "center",
    includeFontPadding: false,
    textAlignVertical: "center",
  },
});
