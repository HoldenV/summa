import { useEffect, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { findUserIdByUsername } from "../../data/firebase/friendRepository";
import { useUserStore } from "../../state/userStore";
import { useFriendStore } from "../../state/friendStore";
import type { FriendRelationship } from "../../domain/friends/types";
import { AppButton, SectionCard } from "../components/AppPrimitives";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface FriendsScreenProps {
  onBack: () => void;
  isActive?: boolean;
}

function isValidUsername(username: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(username);
}

export function FriendsScreen({ onBack }: Readonly<FriendsScreenProps>) {
  const palette = useThemePalette();

  const user = useUserStore((state) => state.user);
  const relationships = useFriendStore((state) => state.relationships);
  const addFriendByUsername = useFriendStore((state) => state.addFriendByUsername);
  const isLoading = useFriendStore((state) => state.isLoading);
  const syncFriends = useFriendStore((state) => state.syncFriends);
  const acceptRequest = useFriendStore((state) => state.acceptFriendRequest);
  const declineRequest = useFriendStore((state) => state.declineFriendRequest);

  const incoming = relationships.filter(
    (r: FriendRelationship) => r.status === "pending" && r.initiatorId !== user?.id,
  );
  const outgoing = relationships.filter(
    (r: FriendRelationship) => r.status === "pending" && r.initiatorId === user?.id,
  );
  const accepted = relationships.filter((r: FriendRelationship) => r.status === "accepted");

  const [friendUsernameInput, setFriendUsernameInput] = useState("");
  const [userFound, setUserFound] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const username = friendUsernameInput.trim().toLowerCase();
    if (username.length < 3) {
      setUserFound(null);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const targetId = await findUserIdByUsername(username);
        // Don't let users add themselves
        setUserFound(targetId && targetId !== user?.id ? targetId : null);
      } catch {
        setUserFound(null);
      } finally {
        setIsSearching(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [friendUsernameInput, user?.id]);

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
    <View style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <Pressable style={{ flex: 1 }} onPress={Keyboard.dismiss} accessible={false}>
          <View style={styles.mainLayout}>
            <View style={styles.fixedHeader}>
              <View style={styles.header}>
                <Text style={[styles.title, { color: palette.accentStrong }]}>Friends</Text>
                {user?.username ? (
                  <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                    Your username:{" "}
                    <Text style={{ color: palette.accentSecondaryStrong }}>@{user.username}</Text>
                  </Text>
                ) : (
                  <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                    Connect with others and play.
                  </Text>
                )}
              </View>

              <SectionCard title="Add by Username" palette={palette}>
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
                    placeholder="enter username"
                    placeholderTextColor={palette.textSecondary}
                    value={friendUsernameInput}
                    onChangeText={(text) => setFriendUsernameInput(text.toLowerCase())}
                    maxLength={20}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={() => Keyboard.dismiss()}
                  />
                  <AppButton
                    label="Add"
                    isLoading={isSearching || isLoading}
                    onPress={handleAddFriend}
                    palette={palette}
                    kind={userFound ? "primary" : "secondary"}
                    disabled={!userFound || isLoading}
                    style={{ flex: 1, height: 48 }}
                  />
                </View>
              </SectionCard>
            </View>

            <ScrollView
              style={styles.scrollArea}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              {incoming.length > 0 && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: palette.accentSecondaryStrong }]}>
                    Incoming Requests
                  </Text>
                  <View
                    style={[
                      styles.panel,
                      {
                        borderColor: palette.border,
                        backgroundColor: palette.surface,
                        borderLeftWidth: 3,
                        borderLeftColor: palette.accentSecondary,
                      },
                    ]}
                  >
                    {incoming.map((req: FriendRelationship) => (
                      <View
                        key={req.id}
                        style={[styles.friendRow, { borderBottomColor: palette.border }]}
                      >
                        <View style={styles.friendTextBlock}>
                          <Text style={[styles.friendName, { color: palette.textPrimary }]}>
                            {req.displayName}
                          </Text>
                          <Text style={[styles.friendMeta, { color: palette.textSecondary }]}>
                            @{req.username}
                          </Text>
                        </View>
                        <View style={styles.actionRowInline}>
                          <Pressable
                            onPress={() => {
                              if (user) void acceptRequest(user.id, req.id);
                            }}
                            style={[styles.miniButton, { backgroundColor: palette.success }]}
                          >
                            <Text style={[styles.miniButtonText, { color: palette.textOnAccent }]}>
                              Accept
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => {
                              if (user) void declineRequest(user.id, req.id);
                            }}
                            style={[
                              styles.miniButton,
                              {
                                backgroundColor: palette.surfaceMuted,
                                borderColor: palette.border,
                                borderWidth: 1,
                              },
                            ]}
                          >
                            <Text style={[styles.miniButtonText, { color: palette.textSecondary }]}>
                              Ignore
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {outgoing.length > 0 && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                    Sent Requests
                  </Text>
                  <View
                    style={[
                      styles.panel,
                      {
                        borderColor: palette.border,
                        backgroundColor: palette.surface,
                        borderLeftWidth: 3,
                        borderLeftColor: palette.accentSecondary,
                      },
                    ]}
                  >
                    {outgoing.map((req: FriendRelationship) => (
                      <View
                        key={req.id}
                        style={[styles.friendRow, { borderBottomColor: palette.border }]}
                      >
                        <View style={styles.friendTextBlock}>
                          <Text style={[styles.friendName, { color: palette.textPrimary }]}>
                            {req.displayName}
                          </Text>
                          <Text style={[styles.friendMeta, { color: palette.textSecondary }]}>
                            @{req.username}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => {
                            if (user) void declineRequest(user.id, req.id);
                          }}
                          style={[
                            styles.miniButton,
                            {
                              backgroundColor: palette.surfaceMuted,
                              borderColor: palette.border,
                              borderWidth: 1,
                            },
                          ]}
                        >
                          <Text style={[styles.miniButtonText, { color: palette.textSecondary }]}>
                            Cancel
                          </Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                  My Friends
                </Text>
                <View
                  style={[
                    styles.panel,
                    {
                      borderColor: palette.border,
                      backgroundColor: palette.surface,
                      borderLeftWidth: 3,
                      borderLeftColor: palette.accent,
                    },
                  ]}
                >
                  {accepted.length > 0 ? (
                    accepted.map((friend: FriendRelationship) => (
                      <View
                        key={friend.id}
                        style={[styles.friendRow, { borderBottomColor: palette.border }]}
                      >
                        <View style={styles.friendTextBlock}>
                          <Text style={[styles.friendName, { color: palette.textPrimary }]}>
                            {friend.displayName}
                          </Text>
                          <Text style={[styles.friendMeta, { color: palette.textSecondary }]}>
                            @{friend.username}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => {
                            Alert.alert(
                              "Remove Friend",
                              `Are you sure you want to remove ${friend.displayName}?`,
                              [
                                { text: "Cancel", style: "cancel" },
                                {
                                  text: "Remove",
                                  style: "destructive",
                                  onPress: () => {
                                    if (user) void declineRequest(user.id, friend.id);
                                  },
                                },
                              ],
                            );
                          }}
                        >
                          <View style={[styles.dot, { backgroundColor: palette.success }]} />
                        </Pressable>
                      </View>
                    ))
                  ) : (
                    <View style={{ paddingVertical: 32, alignItems: "center" }}>
                      <Text
                        style={{
                          color: palette.textSecondary,
                          fontSize: 13,
                          fontWeight: "600",
                          letterSpacing: 1,
                        }}
                      >
                        NO CONNECTIONS YET
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </ScrollView>

            <View style={styles.footer}>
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
        </Pressable>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  mainLayout: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 16,
  },
  scrollContent: {
    paddingBottom: 16,
    gap: 16,
  },
  scrollArea: {
    flex: 1,
  },
  fixedHeader: {
    gap: 14,
    marginBottom: 12,
  },
  footer: {
    paddingTop: 16,
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 68,
    fontWeight: "900",
    letterSpacing: -1,
    lineHeight: 68,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.5,
    lineHeight: 20,
    textTransform: "uppercase",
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
    flex: 3,
    borderWidth: 1,
    borderRadius: 0,
    height: 48,
    paddingHorizontal: 16,
    fontSize: 14,
    fontWeight: "800",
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
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.2,
  },
  friendMeta: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  section: {
    gap: 10,
  },
  actionRowInline: {
    flexDirection: "row",
    gap: 8,
  },
  miniButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 0,
    minWidth: 70,
    alignItems: "center",
    justifyContent: "center",
  },
  miniButtonText: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  backButton: {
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
