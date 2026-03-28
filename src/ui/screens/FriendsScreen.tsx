import { useEffect, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useUserStore } from "../../state/userStore";
import { useFriendStore } from "../../state/friendStore";
import type { FriendRelationship } from "../../domain/friends/types";
import { AppButton } from "../components/AppPrimitives";
import { KeyboardDoneAccessory } from "../components/KeyboardDoneAccessory";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface FriendsScreenProps {
  onBack: () => void;
}

const keyboardAccessoryId = "friend-username-done";

function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9_]{3,20}$/.test(username);
}

export function FriendsScreen({ onBack }: Readonly<FriendsScreenProps>) {
  const palette = useThemePalette();

  const user = useUserStore((state) => state.user);
  const relationships = useFriendStore((state) => state.relationships);
  const addFriendByUsername = useFriendStore((state) => state.addFriendByUsername);
  const isLoading = useFriendStore((state) => state.isLoading);
  const syncFriends = useFriendStore((state) => state.syncFriends);

  const [friendUsernameInput, setFriendUsernameInput] = useState("");

  useEffect(() => {
    if (user && !user.isAnonymous) {
      void syncFriends(user.id);
    }
  }, [user, syncFriends]);

  const handleAddFriend = async () => {
    if (!user) return;

    const username = friendUsernameInput.trim().toLowerCase();
    if (isValidUsername(username)) {
      triggerTapHaptic();
      const result = await addFriendByUsername(user.id, username);

      if (result.success) {
        setFriendUsernameInput("");
        Alert.alert("Success", result.message);
      } else {
        Alert.alert("Error", result.message);
      }
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.keyboardView}
      >
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: palette.textPrimary }]}>Friends</Text>
            {user?.username ? (
              <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                Add friends by username. Share{" "}
                <Text style={{ color: palette.accentStrong }}>@{user.username}</Text>
              </Text>
            ) : null}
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
                  styles.usernameInput,
                  {
                    borderColor: palette.border,
                    backgroundColor: palette.background,
                    color: palette.textPrimary,
                  },
                ]}
                placeholder="ENTER USERNAME"
                placeholderTextColor={palette.textSecondary}
                value={friendUsernameInput}
                onChangeText={(text) => setFriendUsernameInput(text.toLowerCase())}
                maxLength={20}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                blurOnSubmit
                onSubmitEditing={() => Keyboard.dismiss()}
                inputAccessoryViewID={Platform.OS === "ios" ? keyboardAccessoryId : undefined}
              />
              <AppButton
                label={isLoading ? "..." : "Add"}
                onPress={handleAddFriend}
                palette={palette}
                disabled={!isValidUsername(friendUsernameInput.trim()) || isLoading}
              />
            </View>
          </View>

          <View
            style={[
              styles.panel,
              { borderColor: palette.border, backgroundColor: palette.surface },
            ]}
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
                      @{friend.username || "unknown"}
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
      </KeyboardAvoidingView>
      <KeyboardDoneAccessory nativeId={keyboardAccessoryId} palette={palette} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardView: {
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
  usernameInput: {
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
