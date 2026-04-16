import { StyleSheet, Text, View, useWindowDimensions } from "react-native";

import {
  calculateAverageTimeSeconds,
  calculateBestStreak,
  calculateCurrentStreak,
  formatPlayedDateLabel,
} from "../../domain/account/stats";
import { useFriendStore } from "../../state/friendStore";
import { useUserStore } from "../../state/userStore";
import { useUserStatsStore } from "../../state/userStatsStore";
import { AppBackButton, AppButton, SectionCard, StatBlock } from "../components/AppPrimitives";
import { SettingsSyncPanel } from "../components/SettingsSyncPanel";
import { useThemePalette } from "../theme/themePalette";

interface AccountScreenProps {
  onBack: () => void;
  onSignOut: () => void;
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

export function AccountScreen({ onBack, onSignOut }: Readonly<AccountScreenProps>) {
  const { height } = useWindowDimensions();
  const compactLayout = height < 780;
  const palette = useThemePalette();

  const user = useUserStore((state) => state.user);
  const signOut = useUserStore((state) => state.signOut);
  const clearFriends = useFriendStore((state) => state.clearFriends);
  const clearStats = useUserStatsStore((state) => state.clear);
  const stats = useUserStatsStore((state) => state.stats);
  const averageTimeSeconds = calculateAverageTimeSeconds(stats);
  const currentStreak = calculateCurrentStreak(stats.playedDates);
  const bestStreak = calculateBestStreak(stats.playedDates);
  const lastPlayedLabel =
    stats.playedDates.length > 0
      ? formatPlayedDateLabel(stats.playedDates[stats.playedDates.length - 1])
      : "Never";

  return (
    <View style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={[styles.content, compactLayout ? styles.contentCompact : null]}>
        <View style={styles.header}>
          <Text
            style={[
              styles.title,
              compactLayout ? styles.titleCompact : null,
              { color: palette.accentSecondaryStrong },
            ]}
          >
            Account
          </Text>
          {user ? (
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              {user.username ? `@${user.username}` : user.displayName}
            </Text>
          ) : null}
        </View>

        <SectionCard
          title="Profile"
          subtitle={stats.totalCompleted > 0 ? "Your steady record" : "Your profile starts here"}
          palette={palette}
        >
          {stats.totalCompleted > 0 ? (
            <>
              <View style={styles.gridRow}>
                <StatBlock label="Solves" value={stats.totalCompleted} palette={palette} />
                <StatBlock
                  label="Best"
                  value={stats.highestScore}
                  palette={palette}
                  color={palette.accentTertiary}
                />
              </View>
              <View style={styles.gridRow}>
                <StatBlock
                  label="Avg Time"
                  value={formatDuration(averageTimeSeconds)}
                  palette={palette}
                />
                <StatBlock
                  label="Streak"
                  value={currentStreak}
                  palette={palette}
                  color={palette.accentQuaternary}
                />
              </View>
              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <Text style={[styles.metaLabel, { color: palette.textSecondary }]}>
                    Last Played
                  </Text>
                  <Text style={[styles.metaValue, { color: palette.textPrimary }]}>
                    {lastPlayedLabel}
                  </Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={[styles.metaLabel, { color: palette.textSecondary }]}>
                    Best Streak
                  </Text>
                  <Text style={[styles.metaValue, { color: palette.textPrimary }]}>
                    {bestStreak}
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
              Finish your first board to start building your record.
            </Text>
          )}
        </SectionCard>

        <SettingsSyncPanel palette={palette} />

        <View style={styles.footer}>
          <AppButton
            kind="danger"
            label="Sign Out"
            onPress={async () => {
              await signOut();
              clearFriends();
              clearStats();
              onSignOut();
            }}
            palette={palette}
          />
          <AppBackButton onPress={onBack} palette={palette} style={styles.backButton} />
        </View>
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
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 10,
  },
  contentCompact: {
    paddingTop: 10,
    paddingBottom: 10,
    gap: 8,
  },
  header: {
    gap: 4,
  },
  title: {
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: 0.4,
    lineHeight: 36,
  },
  titleCompact: {
    fontSize: 30,
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.7,
  },
  gridRow: {
    flexDirection: "row",
    gap: 8,
  },
  metaRow: {
    flexDirection: "row",
    gap: 14,
  },
  metaItem: {
    flex: 1,
    gap: 2,
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.9,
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
  emptyText: {
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    paddingVertical: 8,
  },
  backButton: {
    marginTop: "auto",
  },
});
