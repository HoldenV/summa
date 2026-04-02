import { Pressable, StyleSheet, Text, View } from "react-native";

import { useFriendStore } from "../../state/friendStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { AppButton, SectionCard, StatBlock } from "../components/AppPrimitives";
import { SettingsSyncPanel } from "../components/SettingsSyncPanel";
import { triggerTapHaptic } from "../feedback/haptics";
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
  const palette = useThemePalette();

  const signOut = useUserStore((state) => state.signOut);
  const clearFriends = useFriendStore((state) => state.clearFriends);
  const receipt = usePuzzleStore((state) => state.lastReceipt);
  const elapsedSeconds = usePuzzleStore((state) => state.elapsedSeconds);
  const hintsUsed = usePuzzleStore((state) => state.hintsUsed);
  const aidsUsed = usePuzzleStore((state) => state.aidsUsed);
  const mistakes = usePuzzleStore((state) => state.mistakes);
  const resetsUsed = usePuzzleStore((state) => state.resetsUsed);

  return (
    <View style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.accentSecondaryStrong }]}>Account</Text>
        </View>

        <SectionCard title="Last Completed Session" palette={palette}>
          {receipt ? (
            <View style={styles.dashboard}>
              <StatBlock
                label="Total Score"
                value={receipt.totalScore}
                palette={palette}
                color={palette.accentStrong}
                subValue={receipt.difficulty}
              />
              <View style={styles.infoGridRow}>
                <View style={styles.infoItem}>
                  <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Time</Text>
                  <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
                    {formatDuration(receipt.elapsedSeconds)}
                  </Text>
                </View>
                <View style={styles.infoItem}>
                  <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Mistakes</Text>
                  <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
                    {receipt.breakdown.mistakePenalty / 50}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
              No session data yet. Complete a puzzle!
            </Text>
          )}
        </SectionCard>

        <SectionCard
          title="Active Session"
          subtitle="Real-time metrics for your current puzzle"
          palette={palette}
        >
          <View style={styles.statGrid}>
            <View style={styles.gridRow}>
              <StatBlock
                label="Elapsed"
                value={formatDuration(elapsedSeconds)}
                palette={palette}
                color={palette.accentSecondaryStrong}
              />
              <StatBlock label="Hints" value={hintsUsed} palette={palette} />
              <StatBlock label="Mistakes" value={mistakes} palette={palette} />
            </View>
            <View style={styles.gridRow}>
              <StatBlock label="Aids" value={aidsUsed} palette={palette} />
              <StatBlock label="Resets" value={resetsUsed} palette={palette} />
              <View style={{ flex: 1 }} />
            </View>
          </View>
        </SectionCard>

        <SettingsSyncPanel palette={palette} />

        <View style={{ marginTop: "auto", gap: 12 }}>
          <AppButton
            kind="danger"
            label="Sign Out"
            onPress={async () => {
              triggerTapHaptic();
              await signOut();
              clearFriends();
              onSignOut();
            }}
            palette={palette}
          />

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
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 12,
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 36,
    fontWeight: "900",
    letterSpacing: 0.8,
    lineHeight: 40,
  },
  dashboard: {
    gap: 12,
  },
  infoGridRow: {
    flexDirection: "row",
    gap: 16,
    paddingHorizontal: 4,
    marginTop: 4,
  },
  infoItem: {
    flex: 1,
    gap: 2,
  },
  infoLabel: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.9,
  },
  infoValue: {
    fontSize: 15,
    fontWeight: "800",
  },
  statGrid: {
    gap: 8,
  },
  gridRow: {
    flexDirection: "row",
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    paddingVertical: 12,
  },
  backButton: {
    marginTop: "auto",
    height: 56,
    borderWidth: 1,
    borderRadius: 0,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    justifyContent: "center",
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
