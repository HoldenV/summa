import { View, Text, StyleSheet, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { type HintExplanation, type PuzzleCellPosition } from "../../domain/puzzle/types";
import { type ThemePalette } from "../theme/themePalette";
import { AppButton } from "./AppPrimitives";

interface HintExplanationViewProps {
  explanation: HintExplanation;
  palette: ThemePalette;
  onDismiss: () => void;
  onFlashCells: (cells: PuzzleCellPosition[]) => void;
}

const cellCoordinatePattern = /\((\d+),\s*(\d+)\)/;

export function HintExplanationView({
  explanation,
  palette,
  onDismiss,
  onFlashCells,
}: Readonly<HintExplanationViewProps>) {
  /**
   * Parses the description text to find (R, C) patterns and make them clickable.
   */
  const renderDescription = () => {
    const parts = explanation.description.split(/(\(\d+,\s*\d+\))/g);
    let runningOffset = 0;

    return (
      <Text style={[styles.description, { color: palette.textPrimary }]}>
        {parts.map((part) => {
          const partKey = `${runningOffset}:${part}`;
          runningOffset += part.length;

          const match = cellCoordinatePattern.exec(part);
          if (match) {
            const row = Number.parseInt(match[1], 10) - 1;
            const col = Number.parseInt(match[2], 10) - 1;
            return (
              <Text
                key={partKey}
                onPress={() => onFlashCells([{ row, col }])}
                style={[styles.link, { color: palette.accentStrong }]}
              >
                {part}
              </Text>
            );
          }
          return <Text key={partKey}>{part}</Text>;
        })}
      </Text>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.surface }]}>
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <View style={styles.titleRow}>
          <Ionicons name="bulb" size={18} color={palette.accent} />
          <Text style={[styles.technique, { color: palette.accentStrong }]}>
            {explanation.technique.replaceAll(/([A-Z])/g, " $1").trim()}
          </Text>
        </View>
      </View>

      <ScrollView style={styles.content}>{renderDescription()}</ScrollView>

      <View style={styles.footer}>
        <AppButton
          label="OKAY"
          onPress={onDismiss}
          palette={palette}
          kind="primary"
          style={styles.okayButton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    gap: 12,
  },
  header: {
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  technique: {
    fontSize: 14,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  content: {
    flex: 1,
  },
  description: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "600",
  },
  link: {
    fontWeight: "900",
    textDecorationLine: "underline",
  },
  footer: {
    paddingTop: 12,
  },
  okayButton: {
    width: "100%",
    height: 50,
  },
});
