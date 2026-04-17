import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import type { ThemePalette } from "../theme/themePalette";

interface GameMetricsBarProps {
  palette: ThemePalette;
  elapsedSeconds: number;
  recoveriesUsed: number;
  notesCount: number;
  hintsUsed: number;
}

function formatElapsed(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");

  return `${minutes}:${seconds}`;
}

export function GameMetricsBar({
  palette,
  elapsedSeconds,
  recoveriesUsed,
  notesCount,
  hintsUsed,
}: Readonly<GameMetricsBarProps>) {
  return (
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
        <Text style={[styles.metricValue, { color: palette.textPrimary }]}>{recoveriesUsed}</Text>
      </View>
      <View style={styles.metricItem}>
        <Ionicons name="pencil-outline" size={12} color={palette.accent} />
        <View style={[styles.metricSeparator, { backgroundColor: palette.border }]} />
        <Text style={[styles.metricValue, { color: palette.textPrimary }]}>{notesCount}</Text>
      </View>
      <View style={styles.metricItem}>
        <Ionicons name="bulb-outline" size={12} color={palette.accentSecondary} />
        <View style={[styles.metricSeparator, { backgroundColor: palette.border }]} />
        <Text style={[styles.metricValue, { color: palette.textPrimary }]}>{hintsUsed}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  metricValue: {
    fontSize: 13,
    fontWeight: "900",
  },
});
