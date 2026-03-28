import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useFriendStore } from "../../state/friendStore";
import { useLeaderboardStore } from "../../state/leaderboardStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { AppChip, SectionCard } from "../components/AppPrimitives";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

type BoardTab = "friends" | "global";

interface LeaderboardScreenProps {
  onBack: () => void;
}

function withAlphaFromHsl(color: string, alpha: number): string {
  const regex = /^hsl\((\d+)\s+(\d+)%\s+(\d+)%\)$/i;
  const match = regex.exec(color);
  if (!match) {
    return color;
  }

  const [, hue, saturation, lightness] = match;
  return `hsla(${hue}, ${saturation}%, ${lightness}%, ${alpha})`;
}

export function LeaderboardScreen({ onBack }: Readonly<LeaderboardScreenProps>) {
  const [tab, setTab] = useState<BoardTab>("global");
  const palette = useThemePalette();

  const puzzle = usePuzzleStore((state) => state.puzzle);
  const dailyGlobal = useLeaderboardStore((state) => state.dailyGlobal);
  const dailyFriends = useLeaderboardStore((state) => state.dailyFriends);
  const isRefreshing = useLeaderboardStore((state) => state.isRefreshing);
  const ensureFresh = useLeaderboardStore((state) => state.ensureFresh);

  const relationships = useFriendStore((state) => state.relationships);
  const user = useUserStore((state) => state.user);

  const friendIds = useMemo(
    () => relationships.map((relationship) => relationship.id),
    [relationships],
  );
  const currentUserHighlight = useMemo(() => withAlphaFromHsl(palette.accentSoft, 0.38), [palette]);

  useEffect(() => {
    if (user && !user.isAnonymous) {
      void ensureFresh(user.id, friendIds, puzzle.size, puzzle.difficulty, puzzle.dailyDate);
    }
  }, [user, friendIds, puzzle.size, puzzle.difficulty, puzzle.dailyDate, ensureFresh]);

  const activeBoard = tab === "friends" ? dailyFriends : dailyGlobal;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>Leaderboard</Text>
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

          {tab === "friends" && (!user || user.isAnonymous) ? (
            <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
              Sign in and add friends to see your friend leaderboard.
            </Text>
          ) : isRefreshing ? (
            <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
              Loading leaderboard...
            </Text>
          ) : activeBoard.length > 0 ? (
            activeBoard.map((entry) => (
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
                <Text style={[styles.infoValue, { color: palette.textSecondary }]}>
                  {entry.score}
                </Text>
              </View>
            ))
          ) : (
            <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
              No scores yet. Be the first!
            </Text>
          )}
        </SectionCard>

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
    height: 56,
    borderWidth: 1,
    borderRadius: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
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
