import { memo, useMemo } from "react";
import { Dimensions, Pressable, StyleSheet, Text, View } from "react-native";

import type { KenKenPuzzleDefinition } from "../../domain/kenken/types";
import type { ThemePalette } from "../theme/themePalette";

interface SelectedCell {
  row: number;
  col: number;
}

interface KenKenBoardProps {
  puzzle: KenKenPuzzleDefinition;
  grid: number[][];
  notes: number[][][];
  struckNotes: number[][][];
  selectedCells: SelectedCell[];
  onSelectCell: (row: number, col: number) => void;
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

function buildCageLabelMap(puzzle: KenKenPuzzleDefinition): Record<string, string> {
  const labels: Record<string, string> = {};

  for (const cage of puzzle.cages) {
    const firstCell = [...cage.cells].sort(
      (left, right) => left.row - right.row || left.col - right.col,
    )[0];

    if (!firstCell) {
      continue;
    }

    const operatorSuffix = cage.operator === "=" ? "" : cage.operator;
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

export function KenKenBoard({
  puzzle,
  grid,
  notes,
  struckNotes,
  selectedCells,
  onSelectCell,
  onDeselectCell,
  onLongPressCell,
  showCageLabels = true,
  disableHighlighting = false,
  isNoteMode = false,
  isStrikeMode = false,
  palette,
  activeNumpadValue = 0,
  errorMap = {},
}: Readonly<KenKenBoardProps>) {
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
  const selectedValue =
    firstSelectedCell && grid[firstSelectedCell.row]
      ? (grid[firstSelectedCell.row][firstSelectedCell.col] ?? 0)
      : 0;

  const screenWidth = Dimensions.get("window").width;
  const boardSize = Math.min(screenWidth - 32, 390);
  const cellSize = Math.max(30, Math.floor(boardSize / puzzle.size));

  const rowHighlight = withAlphaFromHsl(palette.accent, 0.11);
  const matchHighlight = withAlphaFromHsl(palette.accent, 0.22);

  const isEditMode = isNoteMode || isStrikeMode;

  const isCellSelected = (row: number, col: number): boolean => {
    return selectedCells.some((c) => c.row === row && c.col === col);
  };

  const getBackgroundColor = (
    inSelectedAxis: boolean,
    isSameValue: boolean,
    isError: boolean,
    isSelected: boolean,
  ) => {
    let backgroundColor = palette.surface;
    if (inSelectedAxis) backgroundColor = rowHighlight;
    if (isSameValue) backgroundColor = matchHighlight;
    if (isError) backgroundColor = "rgba(255, 0, 0, 0.22)";
    if (isSelected) backgroundColor = palette.accentSoft;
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

  return (
    <Pressable onPress={onDeselectCell} style={styles.boardWrapper}>
      <View
        style={[
          styles.grid,
          {
            width: cellSize * puzzle.size,
            borderColor: palette.textPrimary,
            backgroundColor: palette.surface,
          },
        ]}
      >
        {rowKeys.map((rowKey) => {
          const rowIndex = Number.parseInt(rowKey.replace("row-", ""), 10);
          const row = grid[rowIndex] ?? [];

          return (
            <View key={rowKey} style={styles.row}>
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
                  : (selectedValue > 0 && value === selectedValue) ||
                    (activeNumpadValue > 0 && value === activeNumpadValue);
                const isError = errorMap[key] === true;

                const backgroundColor = getBackgroundColor(
                  disableHighlighting ? false : inSelectedAxis,
                  isSameValue,
                  isError,
                  isSelected,
                );

                const myCage = cellToCageId[key];
                const dynamicBorderStyles = getDynamicBorderStyles(rowIndex, colIndex, myCage);

                return (
                  <KenKenCell
                    key={key}
                    value={value}
                    noteValues={notes[rowIndex]?.[colIndex] ?? []}
                    struckNoteValues={struckNotes[rowIndex]?.[colIndex] ?? []}
                    cageLabel={showCageLabels ? cageLabel : undefined}
                    onPress={() => onSelectCell(rowIndex, colIndex)}
                    onLongPress={() => onLongPressCell(rowIndex, colIndex)}
                    palette={palette}
                    puzzleSize={puzzle.size}
                    cellSize={cellSize}
                    backgroundColor={backgroundColor}
                    borderStyles={dynamicBorderStyles}
                    activeNumpadValue={disableHighlighting ? 0 : activeNumpadValue}
                    isSelected={isSelected}
                    isError={isError}
                    isEditMode={isEditMode}
                  />
                );
              })}
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

interface KenKenCellProps {
  value: number;
  noteValues: number[];
  struckNoteValues: number[];
  cageLabel?: string;
  onPress: () => void;
  onLongPress: () => void;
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
}

const KenKenCell = memo(function KenKenCell({
  value,
  noteValues,
  struckNoteValues,
  cageLabel,
  onPress,
  onLongPress,
  palette,
  puzzleSize,
  cellSize,
  backgroundColor,
  borderStyles,
  activeNumpadValue,
  isSelected,
  isError,
  isEditMode,
}: KenKenCellProps) {
  const cageLabelSize = Math.max(7, Math.floor(cellSize * 0.18));
  const noteSize = Math.max(6, Math.floor(cellSize * 0.18));
  const valueSize = Math.floor(cellSize * 0.38);

  const noteSet = useMemo(() => new Set(noteValues), [noteValues]);
  const struckSet = useMemo(() => new Set(struckNoteValues), [struckNoteValues]);

  return (
    <Pressable
      onPress={(event) => {
        event.stopPropagation();
        onPress();
      }}
      onLongPress={(event) => {
        event.stopPropagation();
        onLongPress();
      }}
      delayLongPress={220}
      style={[
        styles.cell,
        {
          width: cellSize,
          height: cellSize,
          backgroundColor,
          ...borderStyles,
        },
        isSelected && {
          zIndex: 1,
          borderWidth: 2,
          borderColor: palette.accentStrong,
          borderStyle: isEditMode ? "dotted" : "solid",
        },
      ]}
    >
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
          const isPresent = noteSet.has(noteValue);
          const isStruck = struckSet.has(noteValue);
          const isHighlighted = activeNumpadValue === noteValue && isPresent;

          let noteColor = palette.textSecondary;
          if (isOutOfRange || !isPresent) {
            noteColor = "transparent";
          } else if (isHighlighted) {
            noteColor = palette.accent;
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
    </Pressable>
  );
});

const styles = StyleSheet.create({
  boardWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  grid: {
    borderWidth: 2,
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
