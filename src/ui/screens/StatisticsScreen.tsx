import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { usePuzzleStore } from "../../state/puzzleStore";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface StatisticsScreenProps {
  onBack: () => void;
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

export function StatisticsScreen({ onBack }: Readonly<StatisticsScreenProps>) {
  const palette = useThemePalette();

  const receipt = usePuzzleStore((state) => state.lastReceipt);
  const pendingAttempts = usePuzzleStore((state) => state.pendingAttempts);
  const syncStatus = usePuzzleStore((state) => state.syncStatus);
  const elapsedSeconds = usePuzzleStore((state) => state.elapsedSeconds);
  const hintsUsed = usePuzzleStore((state) => state.hintsUsed);
  const aidsUsed = usePuzzleStore((state) => state.aidsUsed);
  const mistakes = usePuzzleStore((state) => state.mistakes);
  const resetsUsed = usePuzzleStore((state) => state.resetsUsed);

  const attemptsQueued = pendingAttempts.length;
  const attemptsFailed = pendingAttempts.filter(
    (attempt) => attempt.syncStatus === "failed",
  ).length;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>Statistics</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Your local play history snapshot
          </Text>
        </View>

        <View
          style={[styles.panel, { borderColor: palette.border, backgroundColor: palette.surface }]}
        >
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              Last Completed
            </Text>
            {receipt ? (
              <>
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Score</Text>
                  <Text style={[styles.infoValue, { color: palette.accentStrong }]}>
                    {receipt.totalScore}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>
                    Difficulty
                  </Text>
                  <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
                    {receipt.difficulty}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Time</Text>
                  <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
                    {formatDuration(receipt.elapsedSeconds)}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Resets</Text>
                  <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
                    {receipt.resetsUsed ?? 0}
                  </Text>
                </View>
              </>
            ) : (
              <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
                No completed games yet.
              </Text>
            )}
          </View>

          <View
            style={[styles.sectionBlock, styles.sectionDivider, { borderTopColor: palette.border }]}
          >
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>Current Run</Text>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Elapsed</Text>
              <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
                {formatDuration(elapsedSeconds)}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Hints</Text>
              <Text style={[styles.infoValue, { color: palette.textPrimary }]}>{hintsUsed}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Aids</Text>
              <Text style={[styles.infoValue, { color: palette.textPrimary }]}>{aidsUsed}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Mistakes</Text>
              <Text style={[styles.infoValue, { color: palette.textPrimary }]}>{mistakes}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Resets</Text>
              <Text style={[styles.infoValue, { color: palette.textPrimary }]}>{resetsUsed}</Text>
            </View>
          </View>

          <View
            style={[styles.sectionBlock, styles.sectionDivider, { borderTopColor: palette.border }]}
          >
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>Sync Queue</Text>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Status</Text>
              <Text style={[styles.infoValue, { color: palette.textPrimary }]}>{syncStatus}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Queued</Text>
              <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
                {attemptsQueued}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Failed</Text>
              <Text
                style={[
                  styles.infoValue,
                  { color: attemptsFailed > 0 ? palette.danger : palette.textPrimary },
                ]}
              >
                {attemptsFailed}
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => {
            triggerTapHaptic();
            onBack();
          }}
          style={[
            styles.backButton,
            { borderColor: palette.border, backgroundColor: palette.surface },
          ]}
        >
          <Text style={[styles.backIcon, { color: palette.textPrimary }]}>{"<"}</Text>
          <Text style={[styles.backLabel, { color: palette.textPrimary }]}>Back</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 16,
    gap: 16,
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 52,
    fontWeight: "900",
    letterSpacing: 0.8,
    lineHeight: 56,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: "600",
    lineHeight: 24,
  },
  panel: {
    borderWidth: 1,
    borderRadius: 0,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  sectionBlock: {
    gap: 8,
    paddingVertical: 4,
  },
  sectionDivider: {
    borderTopWidth: 1,
    marginTop: 4,
    paddingTop: 10,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.9,
  },
  infoValue: {
    fontSize: 15,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  emptyText: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  backButton: {
    marginTop: "auto",
    height: 56,
    borderWidth: 1,
    borderRadius: 0,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  backIcon: {
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 24,
  },
  backLabel: {
    fontSize: 17,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1,
  },
});
