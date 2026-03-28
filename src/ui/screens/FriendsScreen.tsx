import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { AuthProvider } from "../../data/firebase/authRepository";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { AppButton } from "../components/AppPrimitives";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface FriendsScreenProps {
  onBack: () => void;
}

const mockFriends = [
  { name: "River", streak: 12, status: "online" },
  { name: "Kai", streak: 8, status: "offline" },
  { name: "Noa", streak: 15, status: "online" },
  { name: "Mina", streak: 4, status: "away" },
] as const;

export function FriendsScreen({ onBack }: Readonly<FriendsScreenProps>) {
  const palette = useThemePalette();

  const user = useUserStore((state) => state.user);
  const signIn = useUserStore((state) => state.signIn);
  const isSwitchingProvider = useUserStore((state) => state.isSwitchingProvider);
  const setCurrentUserId = usePuzzleStore((state) => state.setCurrentUserId);

  const handleSignIn = (provider: AuthProvider) => {
    void (async () => {
      const nextUser = await signIn(provider);
      if (nextUser) {
        setCurrentUserId(nextUser.id);
      }
    })();
  };

  const providerLabel = user?.provider ? user.provider.toUpperCase() : "GUEST";

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>Friends</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Social + identity hub
          </Text>
        </View>

        <View
          style={[
            styles.authPanel,
            { borderColor: palette.border, backgroundColor: palette.surface },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
            Account Provider
          </Text>
          <Text style={[styles.accountMeta, { color: palette.textSecondary }]}>
            {user?.displayName ?? "Anonymous Solver"} | {providerLabel}
          </Text>
          <View style={styles.providerRow}>
            <AppButton
              label="Apple"
              onPress={() => handleSignIn("apple")}
              palette={palette}
              disabled={isSwitchingProvider}
            />
            <AppButton
              label="Google"
              onPress={() => handleSignIn("google")}
              palette={palette}
              disabled={isSwitchingProvider}
            />
            <AppButton
              label="Guest"
              onPress={() => handleSignIn("guest")}
              palette={palette}
              disabled={isSwitchingProvider}
            />
          </View>
          <Text style={[styles.syncHint, { color: palette.textSecondary }]}>
            Settings and game attempts save locally first, then sync when available.
          </Text>
        </View>

        <View
          style={[styles.panel, { borderColor: palette.border, backgroundColor: palette.surface }]}
        >
          {mockFriends.map((friend) => (
            <View
              key={friend.name}
              style={[styles.friendRow, { borderBottomColor: palette.border }]}
            >
              <View style={styles.friendTextBlock}>
                <Text style={[styles.friendName, { color: palette.textPrimary }]}>
                  {friend.name}
                </Text>
                <Text style={[styles.friendMeta, { color: palette.textSecondary }]}>
                  {friend.status.toUpperCase()} | STREAK {friend.streak}
                </Text>
              </View>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor:
                      friend.status === "online" ? palette.success : palette.textSecondary,
                  },
                ]}
              />
            </View>
          ))}
        </View>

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
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 16,
    gap: 14,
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
  authPanel: {
    borderWidth: 1,
    borderRadius: 0,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1,
  },
  accountMeta: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  providerRow: {
    flexDirection: "row",
    gap: 8,
  },
  syncHint: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },
  panel: {
    borderWidth: 1,
    borderRadius: 0,
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 0,
  },
  friendRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
  },
  friendTextBlock: {
    gap: 4,
  },
  friendName: {
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  friendMeta: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 0,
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
