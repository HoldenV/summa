import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useFriendStore } from "../../state/friendStore";
import { buildLeaderboardScopeKey, useLeaderboardStore } from "../../state/leaderboardStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { AppBackButton, AppChip, SectionCard } from "../components/AppPrimitives";
import { useThemePalette, withAlphaFromHsl } from "../theme/themePalette";

type BoardTab = "friends" | "global";

interface LeaderboardScreenProps {
  onBack: () => void;
  isActive?: boolean;
}

export function LeaderboardScreen({ onBack, isActive = true }: Readonly<LeaderboardScreenProps>) {
  const [tab, setTab] = useState<BoardTab>("global");
  const palette = useThemePalette();

  const puzzle = usePuzzleStore((state) => state.puzzle);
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
  const hasCurrentBoardData = boardScopeKey != null && currentBoardKey === boardScopeKey;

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
    <View style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.accentSecondaryStrong }]}>Leaderboard</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            {puzzle.size}x{puzzle.size} {puzzle.difficulty}
          </Text>
        </View>

        <SectionCard
          title="Current Board"
          subtitle="Scores for the active puzzle"
          palette={palette}
        >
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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    gap: 10,
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.7,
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
