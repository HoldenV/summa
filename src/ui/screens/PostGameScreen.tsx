import { useMemo } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { buildPuzzleCode } from "../../domain/puzzle/puzzleCode";
import { getTargetSolveSeconds } from "../../domain/scoring/score";
import { usePuzzleStore } from "../../state/puzzleStore";
import {
  AppButton,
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

function buildRunHeadline(
  cleanRunBonus: number,
  elapsedSeconds: number,
  targetSeconds: number,
): string {
  if (cleanRunBonus > 0 && elapsedSeconds <= targetSeconds) {
    return "Fast, clean, and fully under control.";
  }

  if (cleanRunBonus > 0) {
    return "A sharp solve. Clean inputs kept the points intact.";
  }

  if (elapsedSeconds <= targetSeconds) {
    return "Speed carried this board home.";
  }

  return "Finished strong. The next run has room to climb.";
}

export function GameReceiptScreen({ onPlayAgain, onBackHome }: Readonly<GameReceiptScreenProps>) {
  const { height } = useWindowDimensions();
  const compactLayout = height < 780;
  const palette = useThemePalette();

  const receipt = usePuzzleStore((state) => state.lastReceipt);
  const puzzle = usePuzzleStore((state) => state.puzzle);
  const puzzleCode = useMemo(() => buildPuzzleCode(puzzle), [puzzle]);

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
  const runHeadline = buildRunHeadline(
    receipt.breakdown.cleanRunBonus,
    receipt.elapsedSeconds,
    targetSeconds,
  );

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
            <Text style={[styles.flowLabel, { color: palette.textSecondary }]}>Base Points</Text>
            <Text style={[styles.flowValue, { color: palette.textPrimary }]}>
              +{receipt.breakdown.baseScore}
            </Text>
          </View>
          <View style={styles.flowRow}>
            <Text style={[styles.flowLabel, { color: palette.textSecondary }]}>Time Bonus</Text>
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
            <Text style={[styles.flowLabel, { color: palette.textSecondary }]}>Clean Bonus</Text>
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
            <Text style={[styles.flowLabel, { color: palette.textSecondary }]}>Penalties</Text>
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

  buttonRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: "auto",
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
