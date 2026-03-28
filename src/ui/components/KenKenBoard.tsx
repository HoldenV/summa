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
  selectedCell: SelectedCell | null;
  onSelectCell: (row: number, col: number) => void;
  onLongPressCell: (row: number, col: number) => void;
  showCageLabels?: boolean;
  palette: ThemePalette;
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
  selectedCell,
  onSelectCell,
  onLongPressCell,
  showCageLabels = true,
  palette,
}: Readonly<KenKenBoardProps>) {
  const cageLabels = useMemo(() => buildCageLabelMap(puzzle), [puzzle]);
  const rowKeys = useMemo(() => buildRowKeys(puzzle.size), [puzzle.size]);

  const selectedValue =
    selectedCell && grid[selectedCell.row] ? (grid[selectedCell.row][selectedCell.col] ?? 0) : 0;

  const screenWidth = Dimensions.get("window").width;
  const boardSize = Math.min(screenWidth - 40, 390);
  const cellSize = Math.max(30, Math.floor(boardSize / puzzle.size));

  const rowHighlight = withAlphaFromHsl(palette.accent, 0.11);
  const matchHighlight = withAlphaFromHsl(palette.accent, 0.22);

  return (
    <View
      style={[
        styles.grid,
        {
          width: cellSize * puzzle.size,
          borderColor: palette.border,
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
              const isSelected = selectedCell?.row === rowIndex && selectedCell?.col === colIndex;
              const inSelectedAxis =
                selectedCell && (selectedCell.row === rowIndex || selectedCell.col === colIndex);
              const isSameValue = selectedValue > 0 && value === selectedValue;

              let backgroundColor = palette.surface;
              let borderColor = palette.border;

              if (inSelectedAxis) {
                backgroundColor = rowHighlight;
              }

              if (isSameValue) {
                backgroundColor = matchHighlight;
                borderColor = palette.accent;
              }

              if (isSelected) {
                backgroundColor = palette.accentSoft;
                borderColor = palette.accentStrong;
              }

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
                  borderColor={borderColor}
                />
              );
            })}
          </View>
        );
      })}
    </View>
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
  borderColor: string;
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
  borderColor,
}: KenKenCellProps) {
  const valueSize = Math.max(16, Math.floor(cellSize * 0.34));
  const cageLabelSize = Math.max(8, Math.floor(cellSize * 0.14));
  const noteSize = Math.max(8, Math.floor(cellSize * 0.14));

  const noteSet = useMemo(() => new Set(noteValues), [noteValues]);
  const struckSet = useMemo(() => new Set(struckNoteValues), [struckNoteValues]);

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={220}
      style={[
        styles.cell,
        {
          width: cellSize,
          height: cellSize,
          borderColor,
          backgroundColor,
        },
      ]}
    >
      {cageLabel ? (
        <Text style={[styles.cageLabel, { color: palette.textSecondary, fontSize: cageLabelSize }]}>
          {cageLabel}
        </Text>
      ) : null}

      {value === 0 ? (
        <View style={styles.notesGrid}>
          {Array.from({ length: 9 }, (_, index) => index + 1).map((noteValue) => {
            const isOutOfRange = noteValue > puzzleSize;
            const isPresent = noteSet.has(noteValue);
            const isStruck = struckSet.has(noteValue);

            return (
              <Text
                key={noteValue}
                style={[
                  styles.noteValue,
                  {
                    fontSize: noteSize,
                    color: isOutOfRange || !isPresent ? "transparent" : palette.textSecondary,
                    textDecorationLine: isStruck ? "line-through" : "none",
                  },
                ]}
              >
                {noteValue}
              </Text>
            );
          })}
        </View>
      ) : (
        <Text style={[styles.value, { color: palette.textPrimary, fontSize: valueSize }]}>
          {value}
        </Text>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  grid: {
    borderWidth: 2,
    borderRadius: 0,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
  },
  cell: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  cageLabel: {
    position: "absolute",
    top: 2,
    left: 2,
    fontWeight: "700",
  },
  value: {
    fontWeight: "800",
  },
  notesGrid: {
    width: "90%",
    height: "90%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
  },
  noteValue: {
    width: "33.3%",
    textAlign: "center",
    fontWeight: "700",
    lineHeight: 10,
  },
});
