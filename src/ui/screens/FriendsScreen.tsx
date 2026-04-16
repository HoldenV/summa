import { useEffect, useRef, useState } from "react";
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
import { Ionicons } from "@expo/vector-icons";

import { findUserIdByUsername } from "../../data/firebase/friendRepository";
import { fetchBestScoresForUsersOnPuzzle } from "../../data/firebase/scoreRepository";
import { getDailyPuzzle } from "../../data/repositories/puzzleRepository";
import { parsePuzzleCode } from "../../domain/puzzle/puzzleCode";
import { useUserStore } from "../../state/userStore";
import { useFriendStore } from "../../state/friendStore";
import type { FriendRelationship } from "../../domain/friends/types";
import { AppBackButton, AppButton, SectionCard } from "../components/AppPrimitives";
import { useThemePalette } from "../theme/themePalette";

interface FriendsScreenProps {
  onBack: () => void;
  onStartPuzzleFromCode: (code: string) => void;
  isActive?: boolean;
}

function isValidUsername(username: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(username);
}

export function FriendsScreen({
  onBack,
  onStartPuzzleFromCode,
  isActive = true,
}: Readonly<FriendsScreenProps>) {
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
  const [puzzleCodeInput, setPuzzleCodeInput] = useState("");
  const [userFound, setUserFound] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [dailyScoresByFriendId, setDailyScoresByFriendId] = useState<Record<string, number>>({});
  const usernameLookupRequestRef = useRef(0);
  const normalizedPuzzleCode = puzzleCodeInput.trim().toUpperCase();
  const parsedPuzzleCode = parsePuzzleCode(normalizedPuzzleCode);
  const puzzleCodeSummary = (() => {
    if (!parsedPuzzleCode) {
      return "Daily codes start with D. Shared codes start with size and difficulty.";
    }

    const modeLabel = parsedPuzzleCode.mode === "daily" ? "Daily" : "Shared";
    return `${modeLabel} ${parsedPuzzleCode.size}x${parsedPuzzleCode.size} ${parsedPuzzleCode.difficulty}`;
  })();
  const acceptedFriendIds = accepted
    .map((friend) => friend.id)
    .sort((left, right) => {
      return left.localeCompare(right);
    });
  const acceptedFriendIdsKey = acceptedFriendIds.join(":");

  const handleAcceptRequest = (targetUserId: string) => {
    if (!user) {
      return;
    }

    acceptRequest(user.id, targetUserId).catch(() => undefined);
  };

  const handleDeclineRequest = (targetUserId: string) => {
    if (!user) {
      return;
    }

    declineRequest(user.id, targetUserId).catch(() => undefined);
  };

  const handleConfirmRemoveFriend = (friend: FriendRelationship) => {
    Alert.alert("Remove Friend", `Are you sure you want to remove ${friend.displayName}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          handleDeclineRequest(friend.id);
        },
      },
    ]);
  };

  useEffect(() => {
    const username = friendUsernameInput.trim().toLowerCase();
    if (username.length < 3) {
      usernameLookupRequestRef.current += 1;
      setUserFound(null);
      setIsSearching(false);
      return;
    }

    const requestId = usernameLookupRequestRef.current + 1;
    usernameLookupRequestRef.current = requestId;
    setUserFound(null);
    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const targetId = await findUserIdByUsername(username);
        if (usernameLookupRequestRef.current !== requestId) {
          return;
        }
        // Don't let users add themselves
        setUserFound(targetId && targetId !== user?.id ? targetId : null);
      } catch {
        if (usernameLookupRequestRef.current === requestId) {
          setUserFound(null);
        }
      } finally {
        if (usernameLookupRequestRef.current === requestId) {
          setIsSearching(false);
        }
      }
    }, 500);

    return () => {
      clearTimeout(timer);
    };
  }, [friendUsernameInput, user?.id]);

  useEffect(() => {
    if (isActive && user && !user.isAnonymous) {
      syncFriends(user.id).catch(() => undefined);
    }
  }, [user, syncFriends, isActive]);

  useEffect(() => {
    let isCancelled = false;
    const friendIds = acceptedFriendIdsKey.length > 0 ? acceptedFriendIdsKey.split(":") : [];

    if (!isActive || friendIds.length === 0) {
      setDailyScoresByFriendId({});
      return () => {
        isCancelled = true;
      };
    }

    const loadDailyScores = async () => {
      try {
        const dailyPuzzle = await getDailyPuzzle();
        const scores = await fetchBestScoresForUsersOnPuzzle(friendIds, dailyPuzzle.id);

        if (!isCancelled) {
          setDailyScoresByFriendId(scores);
        }
      } catch {
        if (!isCancelled) {
          setDailyScoresByFriendId({});
        }
      }
    };

    loadDailyScores().catch(() => undefined);

    return () => {
      isCancelled = true;
    };
  }, [acceptedFriendIdsKey, isActive]);

  const handleAddFriend = async () => {
    if (!user) return;

    const username = friendUsernameInput.trim().toLowerCase();
    if (isValidUsername(username)) {
      const result = await addFriendByUsername(user.id, username);

      if (result.success) {
        setFriendUsernameInput("");
        Alert.alert("Success", result.message);
      } else {
        Alert.alert("Error", result.message);
      }
    }
  };

  const handlePlayPuzzleFromCode = () => {
    if (!parsedPuzzleCode) {
      Alert.alert("Invalid Code", "Enter a valid puzzle code to open that board.");
      return;
    }

    Keyboard.dismiss();
    onStartPuzzleFromCode(normalizedPuzzleCode);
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
                <Text style={[styles.title, { color: palette.accentSecondaryStrong }]}>
                  Friends
                </Text>
                {user?.username ? (
                  <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                    Your username:{" "}
                    <Text style={{ color: palette.accentTertiary }}>@{user.username}</Text>
                  </Text>
                ) : (
                  <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                    Connect with others and play.
                  </Text>
                )}
              </View>

              <SectionCard
                title="Play A Friend's Puzzle"
                subtitle="Enter a shared puzzle code"
                palette={palette}
              >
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
                    placeholder="4M7X9Q"
                    placeholderTextColor={palette.textSecondary}
                    value={puzzleCodeInput}
                    onChangeText={setPuzzleCodeInput}
                    maxLength={16}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={handlePlayPuzzleFromCode}
                  />
                  <AppButton
                    label="Play"
                    onPress={handlePlayPuzzleFromCode}
                    palette={palette}
                    kind={parsedPuzzleCode ? "primary" : "secondary"}
                    disabled={!parsedPuzzleCode}
                    style={{ flex: 1, height: 48 }}
                  />
                </View>
                <Text style={[styles.helperText, { color: palette.textSecondary }]}>
                  {puzzleCodeSummary}
                </Text>
              </SectionCard>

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
                    disabled={!userFound || isLoading || isSearching}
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
                <SectionCard
                  title="Incoming Requests"
                  subtitle="People who want to connect"
                  palette={palette}
                >
                  <View style={styles.requestList}>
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
                            onPress={() => handleAcceptRequest(req.id)}
                            style={[styles.miniButton, { backgroundColor: palette.success }]}
                          >
                            <Text style={[styles.miniButtonText, { color: palette.textOnAccent }]}>
                              Accept
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => handleDeclineRequest(req.id)}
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
                </SectionCard>
              )}

              {outgoing.length > 0 && (
                <SectionCard title="Sent Requests" subtitle="Awaiting response" palette={palette}>
                  <View style={styles.requestList}>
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
                          onPress={() => handleDeclineRequest(req.id)}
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
                </SectionCard>
              )}

              <SectionCard title="My Friends" subtitle="Accepted connections" palette={palette}>
                <View style={styles.requestList}>
                  {accepted.length > 0 ? (
                    accepted.map((friend: FriendRelationship) => {
                      const friendDailyScore = dailyScoresByFriendId[friend.id];
                      const hasFriendDailyScore = typeof friendDailyScore === "number";

                      return (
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
                          <View style={styles.friendActions}>
                            <View style={styles.scoreBlock}>
                              <Text style={[styles.scoreLabel, { color: palette.textSecondary }]}>
                                Daily
                              </Text>
                              <Text
                                style={[
                                  styles.scoreValue,
                                  {
                                    color: hasFriendDailyScore
                                      ? palette.accentTertiary
                                      : palette.textSecondary,
                                  },
                                ]}
                              >
                                {hasFriendDailyScore ? friendDailyScore.toLocaleString() : "---"}
                              </Text>
                            </View>
                            <Pressable
                              onPress={() => handleConfirmRemoveFriend(friend)}
                              style={[
                                styles.removeButton,
                                {
                                  backgroundColor: palette.danger,
                                  borderColor: palette.danger,
                                },
                              ]}
                              accessibilityLabel={`Remove ${friend.displayName}`}
                            >
                              <Ionicons name="close" size={18} color={palette.textOnDanger} />
                            </Pressable>
                          </View>
                        </View>
                      );
                    })
                  ) : (
                    <View style={styles.emptyState}>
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
              </SectionCard>
            </ScrollView>

            <View style={styles.footer}>
              <AppBackButton onPress={onBack} palette={palette} style={styles.backButton} />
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
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
  },
  scrollContent: {
    paddingBottom: 16,
    gap: 10,
  },
  scrollArea: {
    flex: 1,
  },
  fixedHeader: {
    gap: 10,
    marginBottom: 10,
  },
  footer: {
    paddingTop: 12,
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: 0.8,
    lineHeight: 46,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.7,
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
  helperText: {
    fontSize: 12,
    fontWeight: "600",
    minHeight: 18,
  },
  requestList: {
    gap: 0,
  },
  friendRow: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    paddingVertical: 4,
  },
  friendTextBlock: {
    gap: 2,
    flex: 1,
  },
  friendName: {
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  friendMeta: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.9,
  },
  friendActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  scoreBlock: {
    alignItems: "flex-end",
    gap: 2,
    minWidth: 64,
  },
  scoreLabel: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  scoreValue: {
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: -0.3,
  },
  removeButton: {
    width: 36,
    height: 36,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  actionRowInline: {
    flexDirection: "row",
    gap: 6,
  },
  miniButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 0,
    minWidth: 64,
    alignItems: "center",
    justifyContent: "center",
  },
  miniButtonText: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  emptyState: {
    paddingVertical: 24,
    alignItems: "center",
  },
  backButton: {
    height: 56,
  },
});
