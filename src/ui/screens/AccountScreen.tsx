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
  StatBlock,
} from "../components/AppPrimitives";
import { useThemePalette, withAlphaFromHsl } from "../theme/themePalette";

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
  const lastPlayedDate = stats.playedDates.at(-1);
  let lastPlayedLabel = "Never";
  if (hasCompletedBoards && lastPlayedDate) {
    lastPlayedLabel = formatPlayedDateLabel(lastPlayedDate);
  }

  const emptyStateTint = withAlphaFromHsl(palette.accent, palette.isDark ? 0.16 : 0.22);
  const emptyStateHighlight = withAlphaFromHsl(
    palette.accentSecondary,
    palette.isDark ? 0.24 : 0.18,
  );

  return (
    <ScreenLayout
      palette={palette}
      contentContainerStyle={compactLayout ? styles.contentCompact : styles.content}
    >
      <ScreenHeader
        title="Account"
        subtitle={user ? user.displayName : undefined}
        palette={palette}
        titleStyle={compactLayout ? styles.titleCompact : undefined}
      />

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
            compactLayout ? styles.emptyStateCompact : null,
            {
              backgroundColor: palette.backgroundAlt,
              borderColor: palette.border,
              shadowColor: palette.accent,
            },
          ]}
        >
          <View style={styles.emptyStateHeader}>
            <Text style={[styles.emptyKicker, { color: palette.accentSecondaryStrong }]}>
              Fresh Slate
            </Text>
            <View style={[styles.emptyRule, { backgroundColor: palette.accentStrong }]} />
          </View>

          <View
            style={[
              styles.emptyHero,
              compactLayout ? styles.emptyHeroCompact : null,
              {
                backgroundColor: emptyStateTint,
                borderColor: palette.accent,
              },
            ]}
          >
            <Text style={[styles.emptyHeroValue, { color: palette.accentStrong }]}>0</Text>
            <View style={styles.emptyHeroCopy}>
              <Text style={[styles.emptyHeroTitle, { color: palette.textPrimary }]}>
                Completed boards
              </Text>
              <Text style={[styles.emptyHeroBody, { color: palette.textSecondary }]}>
                Finish your first puzzle and this page will start tracking points, streaks, and
                standout solves.
              </Text>
            </View>
          </View>

          <View style={styles.emptyPreviewRow}>
            <View
              style={[
                styles.emptyPreviewCard,
                { backgroundColor: emptyStateHighlight, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.emptyPreviewValue, { color: palette.textPrimary }]}>0</Text>
              <Text style={[styles.emptyPreviewLabel, { color: palette.textSecondary }]}>
                Best Score
              </Text>
            </View>
            <View
              style={[
                styles.emptyPreviewCard,
                { backgroundColor: emptyStateHighlight, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.emptyPreviewValue, { color: palette.textPrimary }]}>0</Text>
              <Text style={[styles.emptyPreviewLabel, { color: palette.textSecondary }]}>
                Current Streak
              </Text>
            </View>
          </View>

          <Text style={[styles.emptyFooter, { color: palette.textSecondary }]}>
            Daily boards and custom runs both count once they are fully completed.
          </Text>
        </View>
      )}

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
  heroBlock: {
    borderWidth: 1,
    minHeight: 96,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  heroBlockCompact: {
    minHeight: 80,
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
    padding: 16,
    gap: 14,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 2,
  },
  emptyStateCompact: {
    padding: 14,
    gap: 12,
  },
  emptyStateHeader: {
    gap: 8,
  },
  emptyKicker: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  emptyRule: {
    width: 84,
    height: 3,
  },
  emptyHero: {
    borderWidth: 1,
    minHeight: 132,
    paddingHorizontal: 14,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  emptyHeroCompact: {
    minHeight: 116,
    paddingVertical: 14,
  },
  emptyHeroValue: {
    fontSize: 58,
    fontWeight: "900",
    letterSpacing: -2,
    lineHeight: 58,
  },
  emptyHeroCopy: {
    flex: 1,
    gap: 6,
  },
  emptyHeroTitle: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  emptyHeroBody: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  emptyPreviewRow: {
    flexDirection: "row",
    gap: 10,
  },
  emptyPreviewCard: {
    flex: 1,
    borderWidth: 1,
    minHeight: 76,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: "space-between",
  },
  emptyPreviewValue: {
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  emptyPreviewLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  emptyFooter: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
  },
  backButton: {
    marginTop: "auto",
  },
});
