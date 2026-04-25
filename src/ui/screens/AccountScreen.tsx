import { StyleSheet, Text, View, useWindowDimensions } from "react-native";

import {
  calculateBestStreak,
  calculateCurrentStreak,
  formatPlayedDateLabel,
} from "../../domain/account/stats";
import { useUserStore } from "../../state/userStore";
import { useUserStatsStore } from "../../state/userStatsStore";
import {
  AppBackButton,
  AppButton,
  ScreenHeader,
  ScreenLayout,
  SectionCard,
  StatBlock,
} from "../components/AppPrimitives";
import { useThemePalette } from "../theme/themePalette";

interface AccountScreenProps {
  onBack: () => void;
  onSignOut: () => void;
  isActive?: boolean;
}

export function AccountScreen({ onBack, onSignOut }: Readonly<AccountScreenProps>) {
  const { height } = useWindowDimensions();
  const compactLayout = height < 780;
  const palette = useThemePalette();

  const user = useUserStore((state) => state.user);
  const signOut = useUserStore((state) => state.signOut);
  const clearStats = useUserStatsStore((state) => state.clear);
  const stats = useUserStatsStore((state) => state.stats);
  const currentStreak = calculateCurrentStreak(stats.playedDates);
  const bestStreak = calculateBestStreak(stats.playedDates);
  const hasCompletedBoards = stats.totalCompleted > 0;
  const lastPlayedLabel = hasCompletedBoards
    ? formatPlayedDateLabel(stats.playedDates[stats.playedDates.length - 1])
    : "Never";
  const recordSubtitle = hasCompletedBoards
    ? currentStreak > 0
      ? `${currentStreak}-day streak in motion`
      : "Your best runs at a glance"
    : user?.isAnonymous
      ? "Guest record"
      : "Your record starts here";

  return (
    <ScreenLayout
      palette={palette}
      contentContainerStyle={compactLayout ? styles.contentCompact : styles.content}
    >
      <ScreenHeader
        title="Account"
        subtitle={user ? (user.username ? `@${user.username}` : user.displayName) : undefined}
        palette={palette}
        titleStyle={compactLayout ? styles.titleCompact : undefined}
      />

      <SectionCard
        title="Record"
        subtitle={recordSubtitle}
        palette={palette}
        bodyStyle={compactLayout ? styles.cardBodyCompact : undefined}
      >
        {hasCompletedBoards ? (
          <>
            <View
              style={[
                styles.heroBlock,
                compactLayout ? styles.heroBlockCompact : null,
                { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.heroLabel, { color: palette.textSecondary }]}>Total Points</Text>
              <Text
                style={[
                  styles.heroValue,
                  compactLayout ? styles.heroValueCompact : null,
                  { color: palette.accentStrong },
                ]}
              >
                {stats.totalScore}
              </Text>
              <Text style={[styles.heroCopy, { color: palette.textSecondary }]}>
                Your running total from finished boards.
              </Text>
            </View>

            <View style={styles.gridRow}>
              <StatBlock label="Solves" value={stats.totalCompleted} palette={palette} />
              <StatBlock
                label="Best Score"
                value={stats.highestScore}
                palette={palette}
                color={palette.accentStrong}
              />
            </View>
            <View style={styles.gridRow}>
              <StatBlock label="Streak" value={currentStreak} palette={palette} />
              <StatBlock
                label="Best Streak"
                value={bestStreak}
                palette={palette}
                color={palette.accentQuaternary}
              />
            </View>
            <View style={[styles.metaRow, { borderTopColor: palette.border }]}>
              <Text style={[styles.metaLabel, { color: palette.textSecondary }]}>Last Played</Text>
              <Text style={[styles.metaValue, { color: palette.textPrimary }]}>
                {lastPlayedLabel}
              </Text>
            </View>
          </>
        ) : (
          <View
            style={[
              styles.emptyState,
              { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.emptyTitle, { color: palette.textPrimary }]}>
              No finished boards yet
            </Text>
            <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
              Finish your first board and this screen will track your points, best score, and
              streaks.
            </Text>
          </View>
        )}
      </SectionCard>

      <View style={styles.footer}>
        <AppButton
          kind="danger"
          label="Sign Out"
          onPress={async () => {
            await signOut();
            clearStats();
            onSignOut();
          }}
          palette={palette}
        />
        <AppBackButton onPress={onBack} palette={palette} style={styles.backButton} />
      </View>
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
  contentCompact: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 8,
  },
  titleCompact: {
    fontSize: 30,
    lineHeight: 32,
  },
  cardBodyCompact: {
    gap: 8,
  },
  heroBlock: {
    borderWidth: 1,
    minHeight: 112,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  heroBlockCompact: {
    minHeight: 96,
    paddingVertical: 10,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  heroValue: {
    fontSize: 40,
    fontWeight: "900",
    letterSpacing: -1,
    lineHeight: 42,
  },
  heroValueCompact: {
    fontSize: 34,
    lineHeight: 36,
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
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  metaLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  metaValue: {
    fontSize: 15,
    fontWeight: "800",
  },
  footer: {
    marginTop: "auto",
    gap: 12,
  },
  emptyState: {
    borderWidth: 1,
    minHeight: 132,
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  emptyText: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  backButton: {
    marginTop: "auto",
  },
});
