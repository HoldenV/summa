import { Pressable, StyleSheet, Text, View } from "react-native";

import type { ThemePalette } from "../theme/themePalette";

interface NumberPadProps {
  palette: ThemePalette;
  padNumbers: number[];
  puzzleSize: number;
  activeNumpadValue: number;
  selectedCellsLength: number;
  restrictToValidMoves?: boolean;
  isMoveValidForSelected: (val: number) => boolean;
  onApplyValue: (val: number) => void;
  onLongPressValue: (val: number) => void;
}

export function NumberPad({
  palette,
  padNumbers,
  puzzleSize,
  activeNumpadValue,
  selectedCellsLength,
  restrictToValidMoves = false,
  isMoveValidForSelected,
  onApplyValue,
  onLongPressValue,
}: Readonly<NumberPadProps>) {
  return (
    <View
      style={[styles.numberPad, { borderColor: palette.accent, backgroundColor: palette.surface }]}
    >
      {padNumbers.map((value) => {
        let isEnabled = value <= puzzleSize;

        if (isEnabled && restrictToValidMoves && selectedCellsLength > 0) {
          isEnabled = isMoveValidForSelected(value);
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
            onPress={() => onApplyValue(value)}
            onLongPress={() => onLongPressValue(value)}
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
  );
}

const styles = StyleSheet.create({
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
});
