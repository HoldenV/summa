import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { AppButton } from "../components/AppPrimitives";
import { SettingsSyncPanel } from "../components/SettingsSyncPanel";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface AccountScreenProps {
  onBack: () => void;
  onSignOut: () => void;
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

  const user = useUserStore((state) => state.user);
  const signOut = useUserStore((state) => state.signOut);
  const receipt = usePuzzleStore((state) => state.lastReceipt);
  const elapsedSeconds = usePuzzleStore((state) => state.elapsedSeconds);
  const hintsUsed = usePuzzleStore((state) => state.hintsUsed);
  const aidsUsed = usePuzzleStore((state) => state.aidsUsed);
  const mistakes = usePuzzleStore((state) => state.mistakes);
  const resetsUsed = usePuzzleStore((state) => state.resetsUsed);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>Account</Text>
          {user?.username ? (
            <Text style={[styles.subtitle, { color: palette.textPrimary }]}>@{user.username}</Text>
          ) : null}
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            {user?.displayName ?? "Player"}
          </Text>
          <Text style={[styles.friendCodeText, { color: palette.accentSoft }]}>
            FRIEND CODE:{" "}
            <Text style={{ color: palette.accentStrong }}>{user?.friendCode ?? "..."}</Text>
          </Text>
        </View>

        <View
          style={[styles.panel, { borderColor: palette.border, backgroundColor: palette.surface }]}
        >
          <View style={styles.statsRow}>
            {/* Last Completed Block */}
            <View style={styles.statsCol}>
              <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                Last completed
              </Text>
              {receipt ? (
                <>
                  <View style={styles.infoRow}>
                    <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Score</Text>
                    <Text style={[styles.infoValue, { color: palette.accentStrong }]}>
                      {receipt.totalScore}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>
                      Difficulty
                    </Text>
                    <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
                      {receipt.difficulty}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Time</Text>
                    <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
                      {formatDuration(receipt.elapsedSeconds)}
                    </Text>
                  </View>
                </>
              ) : (
                <Text style={[styles.emptyText, { color: palette.textSecondary }]}>None yet.</Text>
              )}
            </View>

            {/* Vertical Divider */}
            <View style={[styles.verticalDivider, { backgroundColor: palette.border }]} />

            {/* Current Run Block */}
            <View style={styles.statsCol}>
              <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>Current Run</Text>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Elapsed</Text>
                <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
                  {formatDuration(elapsedSeconds)}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Hints</Text>
                <Text style={[styles.infoValue, { color: palette.textPrimary }]}>{hintsUsed}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Mistakes</Text>
                <Text style={[styles.infoValue, { color: palette.textPrimary }]}>{mistakes}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Aids</Text>
                <Text style={[styles.infoValue, { color: palette.textPrimary }]}>{aidsUsed}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Resets</Text>
                <Text style={[styles.infoValue, { color: palette.textPrimary }]}>{resetsUsed}</Text>
              </View>
            </View>
          </View>
        </View>

        <SettingsSyncPanel palette={palette} />

        <View style={{ marginTop: "auto", gap: 12 }}>
          <AppButton
            kind="danger"
            label="Sign Out"
            onPress={async () => {
              triggerTapHaptic();
              await signOut();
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 16,
    gap: 16,
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 52,
    fontWeight: "900",
    letterSpacing: 0.8,
    lineHeight: 56,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: "600",
    lineHeight: 24,
  },
  friendCodeText: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  panel: {
    borderWidth: 1,
    borderRadius: 0,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 180,
  },
  statsRow: {
    flexDirection: "row",
    flex: 1,
  },
  statsCol: {
    flex: 1,
    gap: 8,
    paddingVertical: 4,
  },
  verticalDivider: {
    width: 1,
    marginHorizontal: 14,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.9,
  },
  infoValue: {
    fontSize: 15,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  emptyText: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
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
