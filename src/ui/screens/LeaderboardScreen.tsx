import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useFriendStore } from "../../state/friendStore";
import { buildLeaderboardScopeKey, useLeaderboardStore } from "../../state/leaderboardStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import {
  AppBackButton,
  AppChip,
  ScreenHeader,
  ScreenLayout,
  SectionCard,
} from "../components/AppPrimitives";
import { useThemePalette, withAlphaFromHsl } from "../theme/themePalette";

type BoardTab = "friends" | "global";

const LEADERBOARD_PENDING_POLL_MS = 2000;

interface LeaderboardScreenProps {
  onBack: () => void;
  isActive?: boolean;
}

export function LeaderboardScreen({ onBack, isActive = true }: Readonly<LeaderboardScreenProps>) {
  const [tab, setTab] = useState<BoardTab>("global");
  const palette = useThemePalette();

  const puzzle = usePuzzleStore((state) => state.puzzle);
  const pendingScores = usePuzzleStore((state) => state.pendingScores);
  const syncPendingGameData = usePuzzleStore((state) => state.syncPendingGameData);
  const dailyGlobal = useLeaderboardStore((state) => state.dailyGlobal);
  const dailyFriends = useLeaderboardStore((state) => state.dailyFriends);
  const ensureFresh = useLeaderboardStore((state) => state.ensureFresh);
  const currentBoardKey = useLeaderboardStore((state) => state.currentBoardKey);

  const relationships = useFriendStore((state) => state.relationships);
  const user = useUserStore((state) => state.user);

  const friendIds = useMemo(
    () =>
      relationships
        .filter((relationship) => relationship.status === "accepted")
        .map((relationship) => relationship.id),
    [relationships],
  );
  const currentUserHighlight = useMemo(
    () => withAlphaFromHsl(palette.accentSoft, 0.38),
    [palette.accentSoft],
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
      ensureFresh(
        user.id,
        friendIds,
        puzzle.id,
        puzzle.size,
        puzzle.difficulty,
        puzzle.dailyDate,
      ).catch(() => undefined);
    }
  }, [
    user,
    friendIds,
    puzzle.id,
    puzzle.size,
    puzzle.difficulty,
    puzzle.dailyDate,
    ensureFresh,
    isActive,
    hasPendingScoreForPuzzle,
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
  const shouldShowLoadingState = user != null && !user.isAnonymous && !hasCurrentBoardData;

  let boardContent: React.ReactNode;
  if (tab === "friends" && (!user || user.isAnonymous)) {
    boardContent = (
      <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
        Sign in and add friends to see your friend leaderboard.
      </Text>
    );
  } else if (activeBoard.length > 0) {
    boardContent = activeBoard.map((entry) => (
      <View
        key={entry.userId}
        style={[
          styles.infoRow,
          entry.userId === user?.id && {
            backgroundColor: currentUserHighlight,
            marginHorizontal: -14,
            paddingHorizontal: 14,
            paddingVertical: 4,
          },
        ]}
      >
        <Text style={[styles.infoLabel, { color: palette.textPrimary }]}>
          #{entry.rank} {entry.displayName}
        </Text>
        <Text style={[styles.infoValue, { color: palette.accentTertiary }]}>{entry.score}</Text>
      </View>
    ));
  } else if (shouldShowLoadingState) {
    boardContent = (
      <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
        Loading leaderboard...
      </Text>
    );
  } else {
    boardContent = (
      <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
        No scores yet. Be the first!
      </Text>
    );
  }

  return (
    <ScreenLayout palette={palette} contentContainerStyle={styles.content}>
      <ScreenHeader
        title="Leaderboard"
        subtitle={`${puzzle.size}x${puzzle.size} ${puzzle.difficulty}`}
        palette={palette}
      />

      <SectionCard title="Current Board" subtitle="Scores for the active puzzle" palette={palette}>
        <View style={styles.tabRow}>
          <AppChip
            label="Global"
            palette={palette}
            active={tab === "global"}
            onPress={() => setTab("global")}
          />
          <AppChip
            label="Friends"
            palette={palette}
            active={tab === "friends"}
            onPress={() => setTab("friends")}
          />
        </View>

        {boardContent}
      </SectionCard>

      <AppBackButton onPress={onBack} palette={palette} style={styles.backButton} />
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    gap: 10,
  },
  tabRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "800",
  },
  emptyText: {
    fontSize: 13,
    fontWeight: "500",
    paddingVertical: 12,
  },
  backButton: {
    marginTop: "auto",
  },
});
