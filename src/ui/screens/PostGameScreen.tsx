import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useFriendStore } from "../../state/friendStore";
import { useLeaderboardStore } from "../../state/leaderboardStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { AppButton, AppChip, SectionCard } from "../components/AppPrimitives";
import { useThemePalette } from "../theme/themePalette";

type BoardTab = "friends" | "global";

interface GameReceiptScreenProps {
  onPlayAgain: () => void;
  onBackHome: () => void;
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

export function GameReceiptScreen({ onPlayAgain, onBackHome }: Readonly<GameReceiptScreenProps>) {
  const [tab, setTab] = useState<BoardTab>("friends");
  const palette = useThemePalette();

  const receipt = usePuzzleStore((state) => state.lastReceipt);
  const puzzle = usePuzzleStore((state) => state.puzzle);

  const dailyGlobal = useLeaderboardStore((state) => state.dailyGlobal);
  const dailyFriends = useLeaderboardStore((state) => state.dailyFriends);
  const isRefreshing = useLeaderboardStore((state) => state.isRefreshing);
  const refreshLeaderboards = useLeaderboardStore((state) => state.refreshLeaderboards);

  const relationships = useFriendStore((state) => state.relationships);
  const user = useUserStore((state) => state.user);

  const friendIds = useMemo(() => relationships.map((r) => r.id), [relationships]);

  useEffect(() => {
    if (user && !user.isAnonymous) {
      void refreshLeaderboards(
        user.id,
        friendIds,
        puzzle.size,
        puzzle.difficulty,
        puzzle.dailyDate,
      );
    }
  }, [user, friendIds, puzzle.size, puzzle.difficulty, puzzle.dailyDate, refreshLeaderboards]);

  const activeBoard = tab === "friends" ? dailyFriends : dailyGlobal;
  const currentUserHighlight = useMemo(() => withAlphaFromHsl(palette.accentSoft, 0.38), [palette]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>Game Receipt</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            {puzzle.size}x{puzzle.size} {puzzle.difficulty}
          </Text>
        </View>

        <SectionCard title="Score Receipt" palette={palette}>
          {receipt ? (
            <>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Base score</Text>
                <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
                  {receipt.breakdown.baseScore}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Time bonus</Text>
                <Text style={[styles.infoValue, { color: palette.success }]}>
                  +{receipt.breakdown.timeBonus}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>
                  Penalty total
                </Text>
                <Text style={[styles.infoValue, { color: palette.danger }]}>
                  -
                  {receipt.breakdown.timePenalty +
                    receipt.breakdown.hintPenalty +
                    receipt.breakdown.aidPenalty +
                    receipt.breakdown.mistakePenalty +
                    receipt.breakdown.resetPenalty}
                </Text>
              </View>
              <View style={[styles.infoRow, styles.totalRow]}>
                <Text style={[styles.totalLabel, { color: palette.textPrimary }]}>Total</Text>
                <Text style={[styles.totalValue, { color: palette.accentStrong }]}>
                  {receipt.totalScore}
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
          subtitle={`${puzzle.size}x${puzzle.size} ${puzzle.difficulty}`}
          palette={palette}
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

          {user?.isAnonymous ? (
            <View style={{ paddingVertical: 12 }}>
              <Text
                style={{
                  color: palette.accentStrong,
                  fontSize: 13,
                  fontWeight: "800",
                  textTransform: "uppercase",
                }}
              >
                GUEST MODE
              </Text>
              <Text
                style={{
                  color: palette.textSecondary,
                  fontSize: 13,
                  fontWeight: "500",
                  marginTop: 4,
                }}
              >
                Create an account to participate in the global and friend leaderboards.
              </Text>
            </View>
          ) : isRefreshing ? (
            <Text
              style={{
                color: palette.textSecondary,
                fontSize: 13,
                fontWeight: "500",
                paddingVertical: 12,
              }}
            >
              Loading leaderboard...
            </Text>
          ) : activeBoard.length > 0 ? (
            activeBoard.slice(0, 4).map((entry) => (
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
            <Text
              style={{
                color: palette.textSecondary,
                fontSize: 13,
                fontWeight: "500",
                paddingVertical: 12,
              }}
            >
              No scores yet. Be the first!
            </Text>
          )}
        </SectionCard>

        <View style={[styles.buttonRow, styles.footerRow]}>
          <AppButton label="Play Again" onPress={onPlayAgain} palette={palette} kind="primary" />
          <AppButton label="Home" onPress={onBackHome} palette={palette} />
        </View>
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
  totalRow: {
    marginTop: 6,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: "800",
  },
  totalValue: {
    fontSize: 21,
    fontWeight: "900",
  },
  buttonRow: {
    flexDirection: "row",
    gap: 8,
  },
  footerRow: {
    marginTop: "auto",
  },
  emptyText: {
    fontSize: 13,
    fontWeight: "500",
  },
});
