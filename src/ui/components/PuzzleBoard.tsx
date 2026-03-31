import { memo, useMemo, useRef } from "react";
import { Dimensions, PanResponder, Pressable, StyleSheet, Text, View } from "react-native";

import type { PuzzleDefinition } from "../../domain/puzzle/types";
import type { ThemePalette } from "../theme/themePalette";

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

function withAlphaFromHsl(color: string, alpha: number): string {
  const regex = /^hsl\((\d+)\s+(\d+)%\s+(\d+)%\)$/i;
  const match = regex.exec(color);
  if (!match) {
    return color;
  }

  const [, hue, saturation, lightness] = match;
  return `hsla(${hue}, ${saturation}%, ${lightness}%, ${alpha})`;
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
      backgroundColor = isStrikeMode ? dangerHighlight : palette.accentSecondarySoft;
    }
    return backgroundColor;
  };

  const getDynamicBorderStyles = (rowIndex: number, colIndex: number, myCage: string) => {
    const isTopCageEdge = rowIndex === 0 || cellToCageId[`${rowIndex - 1}:${colIndex}`] !== myCage;
    const isLeftCageEdge = colIndex === 0 || cellToCageId[`${rowIndex}:${colIndex - 1}`] !== myCage;
    const isBottomCageEdge =
      rowIndex === puzzle.size - 1 || cellToCageId[`${rowIndex + 1}:${colIndex}`] !== myCage;
    const isRightCageEdge =
      colIndex === puzzle.size - 1 || cellToCageId[`${rowIndex}:${colIndex + 1}`] !== myCage;

    return {
      borderTopWidth: isTopCageEdge ? 3.5 : 1,
      borderLeftWidth: isLeftCageEdge ? 3.5 : 1,
      borderBottomWidth: isBottomCageEdge ? 3.5 : 1,
      borderRightWidth: isRightCageEdge ? 3.5 : 1,
      borderTopColor: isTopCageEdge ? palette.textPrimary : palette.border,
      borderLeftColor: isLeftCageEdge ? palette.textPrimary : palette.border,
      borderBottomColor: isBottomCageEdge ? palette.textPrimary : palette.border,
      borderRightColor: isRightCageEdge ? palette.textPrimary : palette.border,
    };
  };

  const isDraggingRef = useRef(false);
  const lastSelectedCellRef = useRef<{ row: number; col: number } | null>(null);
  const panStartRef = useRef<{
    x: number;
    y: number;
    row: number;
    col: number;
    timeout?: NodeJS.Timeout;
  } | null>(null);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: () => true,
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

          if (!isDraggingRef.current) {
            const dx = Math.abs(locationX - x);
            const dy = Math.abs(locationY - y);
            if (dx > 10 || dy > 10) {
              if (timeout) clearTimeout(timeout);
              panStartRef.current.timeout = undefined;
            }
          } else {
            const col = Math.floor(locationX / cellSize);
            const row = Math.floor(locationY / cellSize);

            if (row >= 0 && row < puzzle.size && col >= 0 && col < puzzle.size) {
              const lastSelection = lastSelectedCellRef.current;
              if (!lastSelection || lastSelection.row !== row || lastSelection.col !== col) {
                lastSelectedCellRef.current = { row, col };
                onDragSelectCell(row, col);
              }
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
    ],
  );

  return (
    <Pressable onPress={onDeselectCell} style={styles.boardWrapper}>
      <View
        {...panResponder.panHandlers}
        style={[
          styles.grid,
          {
            width: cellSize * puzzle.size,
            borderColor: palette.textPrimary,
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

                  const myCage = cellToCageId[key];
                  const dynamicBorderStyles = getDynamicBorderStyles(rowIndex, colIndex, myCage);

                  return (
                    <PuzzleCell
                      key={key}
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
                      borderStyles={dynamicBorderStyles}
                      activeNumpadValue={disableHighlighting ? 0 : activeNumpadValue}
                      isSelected={isSelected}
                      isError={isError}
                      isEditMode={isEditMode}
                      selectedBorderColor={isStrikeMode ? palette.danger : palette.accentStrong}
                    />
                  );
                })}
              </View>
            );
          })}
        </View>
      </View>
    </Pressable>
  );
}

interface PuzzleCellProps {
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
  borderStyles: {
    borderTopWidth: number;
    borderLeftWidth: number;
    borderBottomWidth: number;
    borderRightWidth: number;
    borderTopColor: string;
    borderLeftColor: string;
    borderBottomColor: string;
    borderRightColor: string;
  };
  activeNumpadValue: number;
  isSelected: boolean;
  isError: boolean;
  isEditMode: boolean;
  selectedBorderColor: string;
}

const PuzzleCell = memo(function PuzzleCell({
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
  borderStyles,
  activeNumpadValue,
  isSelected,
  isError,
  isEditMode,
  selectedBorderColor,
}: PuzzleCellProps) {
  const cageLabelSize = Math.max(7, Math.floor(cellSize * 0.18));
  const noteSize = Math.max(6, Math.floor(cellSize * 0.18));
  const valueSize = Math.floor(cellSize * 0.38);

  const noteSet = useMemo(() => new Set(noteValues), [noteValues]);
  const systemNoteSet = useMemo(() => new Set(systemNoteValues), [systemNoteValues]);
  const excludedNoteSet = useMemo(() => new Set(excludedNoteValues), [excludedNoteValues]);
  const struckSet = useMemo(() => new Set(struckNoteValues), [struckNoteValues]);

  return (
    <View
      style={[
        styles.cell,
        {
          width: cellSize,
          height: cellSize,
          backgroundColor,
          borderWidth: 1,
          borderColor: palette.border,
          zIndex: isSelected ? 10 : 0,
        },
      ]}
    >
      <View style={[StyleSheet.absoluteFill, borderStyles, { pointerEvents: "none" }]} />

      {isSelected && (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              zIndex: 1,
              borderWidth: 2,
              borderColor: selectedBorderColor,
              borderStyle: isEditMode ? "dotted" : "solid",
              pointerEvents: "none",
            },
          ]}
        />
      )}

      {isError && (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(255, 0, 0, 0.05)", pointerEvents: "none" },
          ]}
        />
      )}

      {cageLabel ? (
        <Text
          style={[
            styles.cageLabel,
            { color: palette.textPrimary, fontSize: cageLabelSize, fontWeight: "900" },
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
                color: palette.textPrimary,
                fontSize: valueSize,
                lineHeight: valueSize * 1.2,
              },
            ]}
          >
            {value}
          </Text>
        </View>
      )}

      <View style={styles.notesContainer}>
        {Array.from({ length: 9 }, (_, index) => index + 1).map((noteValue) => {
          const isOutOfRange = noteValue > puzzleSize;
          const hasManual = noteSet.has(noteValue);
          const hasSystem = systemNoteSet.has(noteValue);
          const isExcluded = excludedNoteSet.has(noteValue);
          const isPresent = autoNoteBehavior ? hasManual || (hasSystem && !isExcluded) : hasManual;

          const isStruck = struckSet.has(noteValue);
          const isHighlighted = activeNumpadValue === noteValue && (isPresent || isStruck);

          let noteColor = palette.textSecondary;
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
    </View>
  );
});

const styles = StyleSheet.create({
  boardWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  grid: {
    borderWidth: 3.5,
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
    top: 2,
    left: 2,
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
    bottom: 1,
    right: 1,
    width: "50%",
    height: "50%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-end",
    justifyContent: "flex-end",
  },
  noteWrapper: {
    width: "33.3%",
    height: "33.3%",
    alignItems: "center",
    justifyContent: "center",
  },
  noteValue: {
    textAlign: "center",
    includeFontPadding: false,
    textAlignVertical: "center",
  },
});
