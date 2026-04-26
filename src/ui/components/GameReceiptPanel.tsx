import { StyleSheet, Text, View } from "react-native";

import type { PuzzleDefinition, ScoreReceipt } from "../../domain/puzzle/types";
import { AppButton } from "./AppPrimitives";
import { buildPuzzleCode } from "../../domain/puzzle/puzzleCode";
import type { ThemePalette } from "../theme/themePalette";

interface GameReceiptPanelProps {
  puzzle: PuzzleDefinition;
  receipt: ScoreReceipt;
  onHome: () => void;
  palette: ThemePalette;
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");

  return `${minutes}:${seconds}`;
}

export function GameReceiptPanel({
  puzzle,
  receipt,
  onHome,
  palette,
}: Readonly<GameReceiptPanelProps>) {
  const { breakdown } = receipt;
  const puzzleCode = buildPuzzleCode(puzzle);

  const difficultyBaseScore = breakdown.baseScore; // Actually size + difficulty
  const speedScore = breakdown.timeBonus - breakdown.timePenalty;

  const renderLineItem = (label: string, value: number, detail?: string) => {
    let valueColor = palette.textPrimary;
    let formattedValue = value.toString();

    if (value > 0) {
      valueColor = palette.success;
      formattedValue = `+${value}`;
    } else if (value < 0) {
      valueColor = palette.danger;
      formattedValue = `${value}`;
    }

    return (
      <View key={label} style={styles.lineItem}>
        <View style={styles.labelCol}>
          <Text style={[styles.itemLabel, { color: palette.textPrimary }]}>{label}</Text>
          <Text
            style={[styles.itemDetail, { color: detail ? palette.textSecondary : "transparent" }]}
          >
            {detail || "0"}
          </Text>
        </View>
        <Text style={[styles.itemValue, { color: valueColor }]}>{formattedValue}</Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.receiptBody}>
        <View style={styles.lineItem}>
          <Text
            style={[styles.itemLabel, { color: palette.textSecondary, textTransform: "uppercase" }]}
          >
            Share Code
          </Text>
          <Text
            selectable
            style={[styles.itemValue, { color: palette.accentTertiary, letterSpacing: 1 }]}
          >
            {puzzleCode}
          </Text>
        </View>

        {renderLineItem(
          "Base Score",
          difficultyBaseScore,
          `${puzzle.size}x${puzzle.size} | ${puzzle.difficulty}`,
        )}
        {renderLineItem("Speed Bonus", speedScore, formatDuration(receipt.elapsedSeconds))}

        {renderLineItem(
          "Hints",
          -breakdown.hintPenalty,
          receipt.hintsUsed > 0
            ? `${receipt.hintsUsed} * -${breakdown.hintPenalty / receipt.hintsUsed}`
            : "0",
        )}
        {renderLineItem(
          "Recoveries",
          -breakdown.recoveryPenalty,
          (receipt.recoveriesUsed ?? 0) > 0
            ? `${receipt.recoveriesUsed} * -${breakdown.recoveryPenalty / (receipt.recoveriesUsed ?? 1)}`
            : "0",
        )}

        <View style={[styles.divider, { backgroundColor: palette.border }]} />

        <View style={styles.totalRow}>
          <Text style={[styles.totalLabel, { color: palette.textPrimary }]}>TOTAL</Text>
          <Text style={[styles.totalValue, { color: palette.accentStrong }]}>
            {receipt.totalScore}
          </Text>
        </View>
      </View>

      <AppButton
        label="Done"
        onPress={onHome}
        palette={palette}
        kind="primary"
        style={styles.homeButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 12,
    justifyContent: "center",
  },
  receiptBody: {
    gap: 8,
  },
  lineItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  labelCol: {
    flex: 1,
    gap: 2,
  },
  itemLabel: {
    fontSize: 14,
    fontWeight: "800",
  },
  itemDetail: {
    fontSize: 12,
    fontWeight: "600",
  },
  itemValue: {
    fontSize: 16,
    fontWeight: "900",
  },
  divider: {
    height: 1,
    marginVertical: 4,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 1,
  },
  totalValue: {
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  homeButton: {
    marginTop: "auto",
  },
});
