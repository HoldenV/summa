import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useUserStore } from "../../state/userStore";
import { useFriendStore } from "../../state/friendStore";
import type { FriendRelationship } from "../../domain/friends/types";
import { AppButton } from "../components/AppPrimitives";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface FriendsScreenProps {
  onBack: () => void;
}

export function FriendsScreen({ onBack }: Readonly<FriendsScreenProps>) {
  const palette = useThemePalette();

  const user = useUserStore((state) => state.user);
  const relationships = useFriendStore((state) => state.relationships);
  const addFriendByCode = useFriendStore((state) => state.addFriendByCode);
  const isLoading = useFriendStore((state) => state.isLoading);

  const [friendCodeInput, setFriendCodeInput] = useState("");

  const handleAddFriend = async () => {
    if (!user) return;

    const code = friendCodeInput.trim().toUpperCase();
    if (code.length === 6) {
      triggerTapHaptic();
      const result = await addFriendByCode(user.id, code);

      if (result.success) {
        setFriendCodeInput("");
        Alert.alert("Success", result.message);
      } else {
        Alert.alert("Error", result.message);
      }
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>Friends</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            CODE <Text style={{ color: palette.accentStrong }}>{user?.friendCode ?? "..."}</Text>
          </Text>
        </View>

        <View
          style={[
            styles.authPanel,
            { borderColor: palette.border, backgroundColor: palette.surface },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>Add a Friend</Text>
          <View style={styles.providerRow}>
            <TextInput
              style={[
                styles.codeInput,
                {
                  borderColor: palette.border,
                  backgroundColor: palette.background,
                  color: palette.textPrimary,
                },
              ]}
              placeholder="ENTER 6 DIGIT CODE"
              placeholderTextColor={palette.textSecondary}
              value={friendCodeInput}
              onChangeText={(text) => setFriendCodeInput(text.toUpperCase())}
              maxLength={6}
              autoCapitalize="characters"
              autoCorrect={false}
            />
            <AppButton
              label={isLoading ? "..." : "Add"}
              onPress={handleAddFriend}
              palette={palette}
              disabled={friendCodeInput.trim().length !== 6 || isLoading}
            />
          </View>
        </View>

        <View
          style={[styles.panel, { borderColor: palette.border, backgroundColor: palette.surface }]}
        >
          {relationships.length > 0 ? (
            relationships.map((friend: FriendRelationship) => (
              <View
                key={friend.id}
                style={[styles.friendRow, { borderBottomColor: palette.border }]}
              >
                <View style={styles.friendTextBlock}>
                  <Text style={[styles.friendName, { color: palette.textPrimary }]}>
                    {friend.displayName}
                  </Text>
                  <Text style={[styles.friendMeta, { color: palette.textSecondary }]}>
                    {friend.status.toUpperCase()}
                  </Text>
                </View>
                <View
                  style={[
                    styles.dot,
                    {
                      backgroundColor:
                        friend.status === "accepted" ? palette.success : palette.textSecondary,
                    },
                  ]}
                />
              </View>
            ))
          ) : (
            <View style={{ paddingVertical: 20, alignItems: "center" }}>
              <Text style={{ color: palette.textSecondary, fontSize: 13, fontWeight: "600" }}>
                NO FRIENDS YET
              </Text>
            </View>
          )}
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
  codeInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 0,
    height: 48,
    paddingHorizontal: 16,
    fontSize: 14,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1,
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
