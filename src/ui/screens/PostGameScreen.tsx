import { useMemo } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";

import {
  calculateAverageScore,
  calculateAverageTimeSeconds,
  calculateCurrentStreak,
  formatPlayedDateLabel,
} from "../../domain/account/stats";
import { buildPuzzleCode } from "../../domain/puzzle/puzzleCode";
import { getTargetSolveSeconds } from "../../domain/scoring/score";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStatsStore } from "../../state/userStatsStore";
import {
  AppButton,
  AppChip,
  ScreenHeader,
  ScreenLayout,
  SectionCard,
  StatBlock,
} from "../components/AppPrimitives";
import { useThemePalette } from "../theme/themePalette";

interface GameReceiptScreenProps {
  onPlayAgain: () => void;
  onBackHome: () => void;
  isActive?: boolean;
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

function formatSignedNumber(value: number): string {
  if (value > 0) {
    return `+${value}`;
  }

  if (value < 0) {
    return `${value}`;
  }

  return "0";
}

function buildRunHeadline(
  cleanRunBonus: number,
  elapsedSeconds: number,
  targetSeconds: number,
  scoreDeltaFromAverage: number | null,
): string {
  if (cleanRunBonus > 0 && elapsedSeconds <= targetSeconds) {
    return "Fast, clean, and fully under control.";
  }

  if (cleanRunBonus > 0) {
    return "A sharp solve. Clean inputs kept the points intact.";
  }

  if (scoreDeltaFromAverage != null && scoreDeltaFromAverage > 0) {
    return "You pushed past your usual level on this run.";
  }

  if (elapsedSeconds <= targetSeconds) {
    return "Speed carried this board home.";
  }

  return "Finished strong. The next run has room to climb.";
}

function buildRecentResultLabel(dailyDate: string, mode: "daily" | "custom"): string {
  return mode === "daily" ? formatPlayedDateLabel(dailyDate) : "Custom Board";
}

export function GameReceiptScreen({ onPlayAgain, onBackHome }: Readonly<GameReceiptScreenProps>) {
  const { height } = useWindowDimensions();
  const compactLayout = height < 780;
  const palette = useThemePalette();

  const receipt = usePuzzleStore((state) => state.lastReceipt);
  const puzzle = usePuzzleStore((state) => state.puzzle);
  const puzzleCode = useMemo(() => buildPuzzleCode(puzzle), [puzzle]);
  const stats = useUserStatsStore((state) => state.stats);

  if (!receipt) {
    return (
      <ScreenLayout palette={palette} contentContainerStyle={styles.content}>
        <ScreenHeader
          title="Receipt"
          subtitle={`${puzzle.size}x${puzzle.size} ${puzzle.difficulty}`}
          palette={palette}
        />

        <SectionCard
          title="No Score Yet"
          subtitle="Complete a puzzle to fill this screen"
          palette={palette}
        >
          <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
            The receipt appears after a finished board, along with the points and momentum it
            created.
          </Text>
        </SectionCard>

        <View style={styles.buttonRow}>
          <AppButton
            label="Play Again"
            onPress={onPlayAgain}
            palette={palette}
            kind="primary"
            style={styles.button}
          />
          <AppButton label="Home" onPress={onBackHome} palette={palette} style={styles.button} />
        </View>
      </ScreenLayout>
    );
  }

  const targetSeconds = getTargetSolveSeconds(puzzle.difficulty, puzzle.size);
  const paceDeltaSeconds = Math.abs(targetSeconds - receipt.elapsedSeconds);
  const helpActions =
    receipt.hintsUsed +
    receipt.aidsUsed +
    (receipt.resetsUsed ?? 0) +
    (receipt.recoveriesUsed ?? 0);
  const supportCosts =
    receipt.breakdown.hintPenalty +
    receipt.breakdown.aidPenalty +
    receipt.breakdown.mistakePenalty +
    receipt.breakdown.resetPenalty +
    receipt.breakdown.recoveryPenalty;
  const priorCompleted = Math.max(0, stats.totalCompleted - 1);
  const priorAverageScore =
    priorCompleted > 0
      ? Math.round((stats.totalScore - receipt.totalScore) / priorCompleted)
      : null;
  const priorAverageTimeSeconds =
    priorCompleted > 0
      ? Math.round((stats.totalPlaySeconds - receipt.elapsedSeconds) / priorCompleted)
      : null;
  const scoreDeltaFromAverage =
    priorAverageScore == null ? null : receipt.totalScore - priorAverageScore;
  const averageTimeDelta =
    priorAverageTimeSeconds == null ? null : priorAverageTimeSeconds - receipt.elapsedSeconds;
  const currentStreak = calculateCurrentStreak(stats.playedDates);
  const recentResults = stats.recentResults.slice(0, 3);
  const runHeadline = buildRunHeadline(
    receipt.breakdown.cleanRunBonus,
    receipt.elapsedSeconds,
    targetSeconds,
    scoreDeltaFromAverage,
  );
  const recentAverageScore = calculateAverageScore(stats);
  const recentAverageTimeSeconds = calculateAverageTimeSeconds(stats);

  return (
    <ScreenLayout
      palette={palette}
      contentContainerStyle={[styles.content, compactLayout ? styles.contentCompact : null]}
    >
      <ScreenHeader
        title="Receipt"
        subtitle={`${puzzle.size}x${puzzle.size} ${puzzle.difficulty}`}
        palette={palette}
        titleStyle={compactLayout ? styles.titleCompact : undefined}
      />

      <SectionCard title="Run Summary" subtitle="Points, pressure, and control" palette={palette}>
        <View style={styles.chipRow}>
          <AppChip
            label={receipt.breakdown.cleanRunBonus > 0 ? "Clean Run" : "Finished"}
            active
            palette={palette}
          />
          <AppChip
            label={receipt.elapsedSeconds <= targetSeconds ? "Ahead of Pace" : "Over Pace"}
            active={receipt.elapsedSeconds <= targetSeconds}
            palette={palette}
          />
          {scoreDeltaFromAverage == null ? null : (
            <AppChip
              label={`${formatSignedNumber(scoreDeltaFromAverage)} vs Avg`}
              active={scoreDeltaFromAverage >= 0}
              palette={palette}
            />
          )}
        </View>

        <View
          style={[
            styles.heroBlock,
            { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.heroLabel, { color: palette.textSecondary }]}>Final Score</Text>
          <Text style={[styles.heroValue, { color: palette.accentStrong }]}>
            {receipt.totalScore}
          </Text>
          <Text style={[styles.heroCopy, { color: palette.textSecondary }]}>{runHeadline}</Text>
        </View>

        <View style={styles.gridRow}>
          <StatBlock
            label="Time"
            value={formatDuration(receipt.elapsedSeconds)}
            palette={palette}
          />
          <StatBlock
            label="Pace"
            value={formatDuration(paceDeltaSeconds)}
            subValue={receipt.elapsedSeconds <= targetSeconds ? "ahead" : "behind"}
            palette={palette}
          />
        </View>
        <View style={styles.gridRow}>
          <StatBlock label="Mistakes" value={receipt.mistakes} palette={palette} />
          <StatBlock label="Help Used" value={helpActions} palette={palette} />
        </View>

        <View style={styles.flowList}>
          <View style={styles.flowRow}>
            <Text style={[styles.flowLabel, { color: palette.textSecondary }]}>Foundation</Text>
            <Text style={[styles.flowValue, { color: palette.textPrimary }]}>
              +{receipt.breakdown.baseScore}
            </Text>
          </View>
          <View style={styles.flowRow}>
            <Text style={[styles.flowLabel, { color: palette.textSecondary }]}>Pace</Text>
            <Text
              style={[
                styles.flowValue,
                {
                  color:
                    receipt.breakdown.timeBonus > 0
                      ? palette.success
                      : receipt.breakdown.timePenalty > 0
                        ? palette.danger
                        : palette.textPrimary,
                },
              ]}
            >
              {receipt.breakdown.timeBonus > 0
                ? `+${receipt.breakdown.timeBonus}`
                : `-${receipt.breakdown.timePenalty}`}
            </Text>
          </View>
          <View style={styles.flowRow}>
            <Text style={[styles.flowLabel, { color: palette.textSecondary }]}>Clean Run</Text>
            <Text
              style={[
                styles.flowValue,
                {
                  color:
                    receipt.breakdown.cleanRunBonus > 0 ? palette.success : palette.textSecondary,
                },
              ]}
            >
              {receipt.breakdown.cleanRunBonus > 0 ? `+${receipt.breakdown.cleanRunBonus}` : "0"}
            </Text>
          </View>
          <View style={styles.flowRow}>
            <Text style={[styles.flowLabel, { color: palette.textSecondary }]}>Pressure Costs</Text>
            <Text style={[styles.flowValue, { color: palette.danger }]}>-{supportCosts}</Text>
          </View>
        </View>

        <View style={[styles.codeRow, { borderTopColor: palette.border }]}>
          <Text style={[styles.codeLabel, { color: palette.textSecondary }]}>Share Code</Text>
          <Text selectable style={[styles.codeText, { color: palette.accentTertiary }]}>
            {puzzleCode}
          </Text>
        </View>
      </SectionCard>

      <SectionCard
        title="Momentum"
        subtitle={
          priorCompleted > 0 ? "How this run moved your trend" : "Your score arc starts here"
        }
        palette={palette}
        style={styles.momentumCard}
      >
        <View style={styles.gridRow}>
          <StatBlock
            label="Vs Avg"
            value={
              scoreDeltaFromAverage == null ? "New" : formatSignedNumber(scoreDeltaFromAverage)
            }
            subValue={scoreDeltaFromAverage == null ? "first run" : undefined}
            palette={palette}
            color={
              scoreDeltaFromAverage == null || scoreDeltaFromAverage >= 0
                ? palette.accentStrong
                : palette.danger
            }
          />
          <StatBlock
            label="Vs Pace"
            value={averageTimeDelta == null ? "--:--" : formatDuration(Math.abs(averageTimeDelta))}
            subValue={
              averageTimeDelta == null ? "first run" : averageTimeDelta >= 0 ? "faster" : "slower"
            }
            palette={palette}
          />
        </View>
        <View style={styles.gridRow}>
          <StatBlock label="Streak" value={currentStreak} palette={palette} />
          <StatBlock label="Solves" value={stats.totalCompleted} palette={palette} />
        </View>
        <View style={styles.gridRow}>
          <StatBlock label="Avg Score" value={recentAverageScore} palette={palette} />
          <StatBlock
            label="Avg Time"
            value={formatDuration(recentAverageTimeSeconds)}
            palette={palette}
          />
        </View>

        {recentResults.length > 0 ? (
          <View style={styles.recentList}>
            {recentResults.map((result) => (
              <View
                key={`${result.puzzleId}-${result.completedAt}`}
                style={[styles.recentRow, { borderBottomColor: palette.border }]}
              >
                <View style={styles.recentTextBlock}>
                  <Text style={[styles.recentTitle, { color: palette.textPrimary }]}>
                    {result.size}x{result.size} {result.difficulty}
                  </Text>
                  <Text style={[styles.recentMeta, { color: palette.textSecondary }]}>
                    {buildRecentResultLabel(result.dailyDate, result.mode)}
                  </Text>
                </View>
                <View style={styles.recentMetricBlock}>
                  <Text style={[styles.recentScore, { color: palette.accentTertiary }]}>
                    {result.score}
                  </Text>
                  <Text style={[styles.recentTime, { color: palette.textSecondary }]}>
                    {formatDuration(result.elapsedSeconds)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </SectionCard>

      <View style={styles.buttonRow}>
        <AppButton
          label="Play Again"
          onPress={onPlayAgain}
          palette={palette}
          kind="primary"
          style={styles.button}
        />
        <AppButton label="Home" onPress={onBackHome} palette={palette} style={styles.button} />
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 10,
  },
  contentCompact: {
    gap: 8,
    paddingTop: 10,
    paddingBottom: 10,
  },
  titleCompact: {
    fontSize: 34,
    lineHeight: 34,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  heroBlock: {
    borderWidth: 1,
    minHeight: 108,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  heroValue: {
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: -1.1,
    lineHeight: 44,
  },
  heroCopy: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 18,
  },
  gridRow: {
    flexDirection: "row",
    gap: 8,
  },
  flowList: {
    gap: 6,
  },
  flowRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  flowLabel: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  flowValue: {
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: -0.2,
  },
  codeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  codeLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  codeText: {
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 1.8,
  },
  momentumCard: {
    flex: 1,
    minHeight: 0,
  },
  recentList: {
    gap: 2,
  },
  recentRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderBottomWidth: 1,
    paddingVertical: 4,
  },
  recentTextBlock: {
    flex: 1,
    gap: 2,
  },
  recentTitle: {
    fontSize: 13,
    fontWeight: "800",
  },
  recentMeta: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  recentMetricBlock: {
    alignItems: "flex-end",
    gap: 2,
  },
  recentScore: {
    fontSize: 16,
    fontWeight: "900",
  },
  recentTime: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 8,
  },
  button: {
    flex: 1,
  },
  emptyText: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
});
