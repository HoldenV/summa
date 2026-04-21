import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { buildPuzzleCode } from "../../domain/puzzle/puzzleCode";
import { useFriendStore } from "../../state/friendStore";
import { buildLeaderboardScopeKey, useLeaderboardStore } from "../../state/leaderboardStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import {
  AppButton,
  AppChip,
  ScreenHeader,
  ScreenLayout,
  SectionCard,
} from "../components/AppPrimitives";
import { useThemePalette, withAlphaFromHsl } from "../theme/themePalette";

type BoardTab = "friends" | "global";

const LEADERBOARD_RETRY_DELAY_MS = 1200;
const LEADERBOARD_PENDING_POLL_MS = 2000;

interface GameReceiptScreenProps {
  onPlayAgain: () => void;
  onBackHome: () => void;
  isActive?: boolean;
}

export function GameReceiptScreen({
  onPlayAgain,
  onBackHome,
  isActive = true,
}: Readonly<GameReceiptScreenProps>) {
  const [tab, setTab] = useState<BoardTab>("friends");
  const { height } = useWindowDimensions();
  const compactLayout = height < 780;
  const palette = useThemePalette();

  const receipt = usePuzzleStore((state) => state.lastReceipt);
  const puzzle = usePuzzleStore((state) => state.puzzle);
  const pendingScores = usePuzzleStore((state) => state.pendingScores);
  const lastSyncedAt = usePuzzleStore((state) => state.lastSyncedAt);
  const syncPendingGameData = usePuzzleStore((state) => state.syncPendingGameData);
  const puzzleCode = useMemo(() => buildPuzzleCode(puzzle), [puzzle]);

  const dailyGlobal = useLeaderboardStore((state) => state.dailyGlobal);
  const dailyFriends = useLeaderboardStore((state) => state.dailyFriends);
  const currentBoardKey = useLeaderboardStore((state) => state.currentBoardKey);
  const refreshLeaderboards = useLeaderboardStore((state) => state.refreshLeaderboards);

  const relationships = useFriendStore((state) => state.relationships);
  const user = useUserStore((state) => state.user);

  const friendIds = useMemo(
    () =>
      relationships
        .filter((relationship) => relationship.status === "accepted")
        .map((relationship) => relationship.id),
    [relationships],
  );
  const boardScopeKey = useMemo(
    () =>
      user && !user.isAnonymous ? buildLeaderboardScopeKey(user.id, friendIds, puzzle.id) : null,
    [friendIds, puzzle.id, user],
  );
  const hasPendingScoreForPuzzle = useMemo(() => {
    if (!user || user.isAnonymous) {
      return false;
    }

    return pendingScores.some(
      (pendingScore) => pendingScore.userId === user.id && pendingScore.puzzleId === puzzle.id,
    );
  }, [pendingScores, puzzle.id, user]);
  const hasCurrentBoardData = boardScopeKey != null && currentBoardKey === boardScopeKey;
  const penaltyTotal =
    (receipt?.breakdown.timePenalty ?? 0) +
    (receipt?.breakdown.hintPenalty ?? 0) +
    (receipt?.breakdown.aidPenalty ?? 0) +
    (receipt?.breakdown.mistakePenalty ?? 0) +
    (receipt?.breakdown.resetPenalty ?? 0);

  useEffect(() => {
    if (!isActive || !hasPendingScoreForPuzzle) {
      return undefined;
    }

    const syncPending = () => {
      syncPendingGameData().catch(() => undefined);
    };

    syncPending();
    const syncInterval = setInterval(syncPending, LEADERBOARD_PENDING_POLL_MS);

    return () => {
      clearInterval(syncInterval);
    };
  }, [hasPendingScoreForPuzzle, isActive, syncPendingGameData]);

  useEffect(() => {
    if (isActive && user && !user.isAnonymous) {
      const refreshBoard = () => {
        refreshLeaderboards(
          user.id,
          friendIds,
          puzzle.id,
          puzzle.size,
          puzzle.difficulty,
          puzzle.dailyDate,
        ).catch(() => undefined);
      };

      refreshBoard();

      // Re-check after the current request settles so newly synced scores appear quickly.
      const retryTimeout = setTimeout(refreshBoard, LEADERBOARD_RETRY_DELAY_MS);
      const pendingPollInterval = hasPendingScoreForPuzzle
        ? setInterval(refreshBoard, LEADERBOARD_PENDING_POLL_MS)
        : null;

      return () => {
        clearTimeout(retryTimeout);
        if (pendingPollInterval != null) {
          clearInterval(pendingPollInterval);
        }
      };
    }

    return undefined;
  }, [
    user,
    friendIds,
    puzzle.id,
    puzzle.size,
    puzzle.difficulty,
    puzzle.dailyDate,
    refreshLeaderboards,
    isActive,
    hasPendingScoreForPuzzle,
    lastSyncedAt,
  ]);

  const activeBoard = (() => {
    if (!hasCurrentBoardData) {
      return [];
    }

    if (tab === "friends") {
      return dailyFriends;
    }

    return dailyGlobal;
  })();
  const visibleBoard = useMemo(() => {
    const topRows = activeBoard.slice(0, 4);

    if (!user) {
      return topRows;
    }

    if (topRows.some((entry) => entry.userId === user.id)) {
      return topRows;
    }

    const userRow = activeBoard.find((entry) => entry.userId === user.id);
    return userRow ? [...topRows, userRow] : topRows;
  }, [activeBoard, user]);
  const currentUserHighlight = useMemo(
    () => withAlphaFromHsl(palette.accentSoft, 0.38),
    [palette.accentSoft],
  );

  let leaderboardContent;
  if (user?.isAnonymous) {
    leaderboardContent = (
      <View style={styles.messageBlock}>
        <Text style={[styles.messageTitle, { color: palette.accentStrong }]}>Guest Mode</Text>
        <Text style={[styles.messageBody, { color: palette.textSecondary }]}>
          Create an account to join the leaderboard.
        </Text>
      </View>
    );
  } else if (!hasCurrentBoardData) {
    leaderboardContent = (
      <View style={styles.messageBlock}>
        <Text style={[styles.messageBody, { color: palette.textSecondary }]}>
          Loading leaderboard...
        </Text>
      </View>
    );
  } else if (activeBoard.length === 0) {
    leaderboardContent = (
      <View style={styles.messageBlock}>
        <Text style={[styles.messageBody, { color: palette.textSecondary }]}>
          No scores yet. Be the first.
        </Text>
      </View>
    );
  } else {
    leaderboardContent = visibleBoard.map((entry) => (
      <View
        key={entry.userId}
        style={[
          styles.leaderboardRow,
          { borderBottomColor: palette.border },
          entry.userId === user?.id && { backgroundColor: currentUserHighlight },
        ]}
      >
        <Text numberOfLines={1} style={[styles.leaderboardName, { color: palette.textPrimary }]}>
          #{entry.rank} {entry.displayName}
        </Text>
        <Text style={[styles.leaderboardScore, { color: palette.accentSecondaryStrong }]}>
          {entry.score}
        </Text>
      </View>
    ));
  }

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

      <SectionCard
        title="Score"
        subtitle="Final board summary"
        palette={palette}
        style={compactLayout ? styles.scoreCardCompact : undefined}
      >
        {receipt ? (
          <>
            <View style={styles.receiptStrip}>
              <View
                style={[
                  styles.summaryPill,
                  { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>Base</Text>
                <Text style={[styles.summaryValue, { color: palette.textPrimary }]}>
                  {receipt.breakdown.baseScore}
                </Text>
              </View>
              <View
                style={[
                  styles.summaryPill,
                  { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>Bonus</Text>
                <Text style={[styles.summaryValue, { color: palette.success }]}>
                  +{receipt.breakdown.timeBonus}
                </Text>
              </View>
              <View
                style={[
                  styles.summaryPill,
                  { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.summaryLabel, { color: palette.textSecondary }]}>Penalty</Text>
                <Text style={[styles.summaryValue, { color: palette.danger }]}>
                  -{penaltyTotal}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.finalScoreBlock,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.finalScoreLabel, { color: palette.textSecondary }]}>
                Final Score
              </Text>
              <Text style={[styles.finalScoreValue, { color: palette.accentStrong }]}>
                {receipt.totalScore}
              </Text>
            </View>

            <View style={[styles.codeRow, { borderTopColor: palette.border }]}>
              <Text style={[styles.codeLabel, { color: palette.textSecondary }]}>Share Code</Text>
              <Text selectable style={[styles.codeText, { color: palette.accentTertiary }]}>
                {puzzleCode}
              </Text>
            </View>
          </>
        ) : (
          <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
            No receipt found yet. Complete a puzzle to populate this screen.
          </Text>
        )}
      </SectionCard>

      <SectionCard
        title="Leaderboard"
        subtitle={tab === "friends" ? "Friends" : "Global"}
        palette={palette}
        style={styles.leaderboardCard}
        bodyStyle={styles.leaderboardBody}
      >
        <View style={styles.tabRow}>
          <AppChip
            label="Friends"
            palette={palette}
            active={tab === "friends"}
            onPress={() => setTab("friends")}
          />
          <AppChip
            label="Global"
            palette={palette}
            active={tab === "global"}
            onPress={() => setTab("global")}
          />
        </View>
        <View style={styles.leaderboardContent}>{leaderboardContent}</View>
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
  scoreCardCompact: {
    paddingVertical: 10,
  },
  receiptStrip: {
    flexDirection: "row",
    gap: 8,
  },
  summaryPill: {
    flex: 1,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  summaryLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.4,
  },
  finalScoreBlock: {
    borderWidth: 1,
    minHeight: 96,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 10,
  },
  finalScoreLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  finalScoreValue: {
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: -1.1,
    lineHeight: 44,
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
  leaderboardCard: {
    flex: 1,
    minHeight: 0,
  },
  leaderboardBody: {
    flex: 1,
    minHeight: 0,
  },
  tabRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  leaderboardContent: {
    flex: 1,
    justifyContent: "center",
    gap: 6,
  },
  leaderboardRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderBottomWidth: 1,
    paddingHorizontal: 10,
  },
  leaderboardName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
  },
  leaderboardScore: {
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.3,
  },
  messageBlock: {
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
  },
  messageTitle: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  messageBody: {
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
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
    paddingVertical: 6,
  },
});
