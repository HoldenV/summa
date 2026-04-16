import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";

import type { PuzzleDifficulty } from "../../domain/puzzle/types";
import { useAppSettingsStore } from "../../state/appSettingsStore";
import { useFriendStore } from "../../state/friendStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { AppBackButton } from "../components/AppPrimitives";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

type PlayStage = "sizes" | "difficulty";

type StartGameRequest =
  | { mode: "daily" }
  | { mode: "custom"; size: number; difficulty: PuzzleDifficulty }
  | { mode: "code"; code: string };

const FLOW_TRANSITION_DURATION_MS = 400;

interface HomeScreenProps {
  onStartGame: (entry: StartGameRequest) => void;
  onResumeGame: () => void;
  onOpenGlobalSettings: () => void;
  onOpenAccount: () => void;
  onOpenFriends: () => void;
  onOpenLeaderboard: () => void;
  onNavigateToLogin: () => void;
  isActive?: boolean;
}

export function HomeScreen({
  onStartGame,
  onResumeGame,
  onOpenGlobalSettings,
  onOpenAccount,
  onOpenFriends,
  onOpenLeaderboard,
  onNavigateToLogin,
  isActive = true,
}: Readonly<HomeScreenProps>) {
  const palette = useThemePalette();
  const user = useUserStore((state) => state.user);
  const relationships = useFriendStore((state) => state.relationships);
  const hasInProgressGame = usePuzzleStore((state) => state.hasInProgressGame);
  const isComplete = usePuzzleStore((state) => state.isComplete);

  const [showGuestPlayHint, setShowGuestPlayHint] = useState(false);
  const createFlashOpacity = useRef(new Animated.Value(1)).current;
  const createFlashScale = useRef(new Animated.Value(1)).current;
  const createFlashAnimationRef = useRef<Animated.CompositeAnimation | null>(null);

  const flashCreateButton = () => {
    createFlashAnimationRef.current?.stop();
    createFlashOpacity.setValue(1);
    createFlashScale.setValue(1);

    const animation = Animated.sequence([
      Animated.parallel([
        Animated.timing(createFlashOpacity, {
          toValue: 0.38,
          duration: 90,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(createFlashScale, {
          toValue: 0.96,
          duration: 90,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(createFlashOpacity, {
          toValue: 1,
          duration: 90,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(createFlashScale, {
          toValue: 1,
          duration: 90,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(createFlashOpacity, {
          toValue: 0.55,
          duration: 90,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(createFlashScale, {
          toValue: 0.98,
          duration: 90,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(createFlashOpacity, {
          toValue: 1,
          duration: 100,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(createFlashScale, {
          toValue: 1,
          duration: 100,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]);

    createFlashAnimationRef.current = animation;
    animation.start(() => {
      createFlashAnimationRef.current = null;
    });
  };

  useEffect(() => {
    return () => {
      createFlashAnimationRef.current?.stop();
    };
  }, []);

  const hintTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (hintTimeoutRef.current) {
        clearTimeout(hintTimeoutRef.current);
      }
    };
  }, []);

  const requireAccount = (action: () => void) => () => {
    triggerTapHaptic();
    if (user?.isAnonymous) {
      flashCreateButton();
      setShowGuestPlayHint(true);

      if (hintTimeoutRef.current) {
        clearTimeout(hintTimeoutRef.current);
      }
      hintTimeoutRef.current = setTimeout(() => {
        setShowGuestPlayHint(false);
        hintTimeoutRef.current = null;
      }, 2500);

      return;
    }
    action();
  };

  const animationsDisabled = useAppSettingsStore((state) => state.animationsDisabled);

  const [isPlayFlow, setIsPlayFlow] = useState(false);
  const [playStage, setPlayStage] = useState<PlayStage>("sizes");
  const [selectedSize, setSelectedSize] = useState<number>(4);

  const homeOptionsOpacity = useRef(new Animated.Value(1)).current;
  const homeOptionsTranslateX = useRef(new Animated.Value(0)).current;
  const playOpacity = useRef(new Animated.Value(0)).current;
  const playTranslateX = useRef(new Animated.Value(120)).current;

  const sizeOpacity = useRef(new Animated.Value(1)).current;
  const sizeTranslateX = useRef(new Animated.Value(0)).current;
  const diffOpacity = useRef(new Animated.Value(0)).current;
  const diffTranslateX = useRef(new Animated.Value(120)).current;

  // Track running animations so we can stop them on interruption
  const playFlowAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const stageAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (!isPlayFlow) {
      setShowGuestPlayHint(false);
    }
  }, [isPlayFlow]);

  const stopPlayFlowAnim = () => {
    if (playFlowAnimRef.current) {
      playFlowAnimRef.current.stop();
      playFlowAnimRef.current = null;
    }
  };

  const stopStageAnim = () => {
    if (stageAnimRef.current) {
      stageAnimRef.current.stop();
      stageAnimRef.current = null;
    }
  };

  useEffect(() => {
    if (isActive) {
      return;
    }

    stopPlayFlowAnim();
    stopStageAnim();

    if (hintTimeoutRef.current) {
      clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
    }

    setShowGuestPlayHint(false);
    setIsPlayFlow(false);
    setPlayStage("sizes");
    setSelectedSize(4);

    homeOptionsOpacity.setValue(1);
    homeOptionsTranslateX.setValue(0);
    playOpacity.setValue(0);
    playTranslateX.setValue(120);
    sizeOpacity.setValue(1);
    sizeTranslateX.setValue(0);
    diffOpacity.setValue(0);
    diffTranslateX.setValue(120);
  }, [
    diffOpacity,
    diffTranslateX,
    homeOptionsOpacity,
    homeOptionsTranslateX,
    isActive,
    playOpacity,
    playTranslateX,
    sizeOpacity,
    sizeTranslateX,
  ]);

  const beginPlayFlow = () => {
    if (isPlayFlow) {
      return;
    }

    stopPlayFlowAnim();
    stopStageAnim();

    setPlayStage("sizes");
    setSelectedSize(4);
    setIsPlayFlow(true);
    sizeOpacity.setValue(1);
    sizeTranslateX.setValue(0);
    diffOpacity.setValue(0);
    diffTranslateX.setValue(120);

    if (animationsDisabled) {
      homeOptionsOpacity.setValue(0);
      homeOptionsTranslateX.setValue(-460);
      playOpacity.setValue(1);
      playTranslateX.setValue(0);
      return;
    }

    const anim = Animated.parallel([
      Animated.timing(homeOptionsOpacity, {
        toValue: 0,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(homeOptionsTranslateX, {
        toValue: -460,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(playOpacity, {
        toValue: 1,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(playTranslateX, {
        toValue: 0,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    playFlowAnimRef.current = anim;
    anim.start(() => {
      playFlowAnimRef.current = null;
    });
  };

  const enterDifficultyFlow = () => {
    stopStageAnim();
    setPlayStage("difficulty");

    if (animationsDisabled) {
      sizeOpacity.setValue(0);
      sizeTranslateX.setValue(-120);
      diffOpacity.setValue(1);
      diffTranslateX.setValue(0);
      return;
    }

    const anim = Animated.parallel([
      Animated.timing(sizeOpacity, {
        toValue: 0,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(sizeTranslateX, {
        toValue: -120,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(diffOpacity, {
        toValue: 1,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(diffTranslateX, {
        toValue: 0,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    stageAnimRef.current = anim;
    anim.start(() => {
      stageAnimRef.current = null;
    });
  };

  const exitDifficultyFlow = () => {
    stopStageAnim();
    setPlayStage("sizes");

    if (animationsDisabled) {
      sizeOpacity.setValue(1);
      sizeTranslateX.setValue(0);
      diffOpacity.setValue(0);
      diffTranslateX.setValue(120);
      return;
    }

    const anim = Animated.parallel([
      Animated.timing(sizeOpacity, {
        toValue: 1,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(sizeTranslateX, {
        toValue: 0,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(diffOpacity, {
        toValue: 0,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(diffTranslateX, {
        toValue: 120,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    stageAnimRef.current = anim;
    anim.start(() => {
      stageAnimRef.current = null;
    });
  };

  const exitPlayFlow = () => {
    if (!isPlayFlow) {
      return;
    }

    stopPlayFlowAnim();
    stopStageAnim();

    setIsPlayFlow(false);
    setPlayStage("sizes");

    if (animationsDisabled) {
      homeOptionsOpacity.setValue(1);
      homeOptionsTranslateX.setValue(0);
      playOpacity.setValue(0);
      playTranslateX.setValue(120);
      return;
    }

    const anim = Animated.parallel([
      Animated.timing(homeOptionsOpacity, {
        toValue: 1,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(homeOptionsTranslateX, {
        toValue: 0,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(playOpacity, {
        toValue: 0,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(playTranslateX, {
        toValue: 120,
        duration: FLOW_TRANSITION_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    playFlowAnimRef.current = anim;
    anim.start(() => {
      playFlowAnimRef.current = null;
    });
  };

  const onPlayBack = () => {
    if (playStage === "difficulty") {
      exitDifficultyFlow();
      return;
    }

    exitPlayFlow();
  };

  const startCustomGame = (difficulty: PuzzleDifficulty) => {
    onStartGame({ mode: "custom", size: selectedSize, difficulty });
  };

  const sizeOptions = [3, 4, 5, 6];

  const onPressWithHaptic = (action: () => void) => () => {
    triggerTapHaptic();
    action();
  };

  const showGuestOnlyHint = Boolean(user?.isAnonymous && showGuestPlayHint);
  const canResumeGame = hasInProgressGame && !isComplete;
  const showResumeButton = canResumeGame && !showGuestOnlyHint;
  const pendingIncomingCount = relationships.filter(
    (relationship) => relationship.status === "pending" && relationship.initiatorId !== user?.id,
  ).length;

  return (
    <View style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.hero}>
          <Text style={[styles.title, { color: palette.accentSecondaryStrong }]}>Summa</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            A math sudoku game
          </Text>
        </View>
        <View style={styles.menuDock}>
          <Animated.View
            pointerEvents={isPlayFlow ? "none" : "auto"}
            style={[
              styles.menuStack,
              { opacity: homeOptionsOpacity, transform: [{ translateX: homeOptionsTranslateX }] },
            ]}
          >
            <Pressable
              onPress={requireAccount(() => onStartGame({ mode: "daily" }))}
              style={styles.wordPressable}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.actionWord, { color: palette.accentTertiary }]}
              >
                Daily
              </Text>
            </Pressable>

            <View style={[styles.divider, { backgroundColor: palette.accentTertiary }]} />

            <View style={styles.inlineActionRow}>
              <Pressable onPress={onPressWithHaptic(beginPlayFlow)} style={styles.wordPressable}>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.actionWord, { color: palette.textPrimary }]}
                >
                  Play
                </Text>
              </Pressable>

              {showResumeButton ? (
                <>
                  <Text style={[styles.actionSlash, { color: palette.textSecondary }]}>/</Text>
                  <Pressable onPress={onPressWithHaptic(onResumeGame)} style={styles.wordPressable}>
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={[styles.actionWord, { color: palette.textPrimary }]}
                    >
                      Resume
                    </Text>
                  </Pressable>
                </>
              ) : null}

              {showGuestOnlyHint ? (
                <Text numberOfLines={1} style={[styles.playHint, { color: palette.textSecondary }]}>
                  Guests may only play
                </Text>
              ) : null}
            </View>

            <Pressable onPress={requireAccount(onOpenFriends)} style={styles.wordPressable}>
              <View style={styles.badgedWordRow}>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.actionWord, { color: palette.textPrimary }]}
                >
                  Friends
                </Text>
                {pendingIncomingCount > 0 ? (
                  <View
                    style={[
                      styles.pendingBadge,
                      {
                        backgroundColor: palette.accentQuaternary,
                        borderColor: palette.background,
                      },
                    ]}
                  >
                    <Text style={[styles.pendingBadgeText, { color: palette.textOnAccent }]}>
                      {pendingIncomingCount > 9 ? "9+" : pendingIncomingCount}
                    </Text>
                  </View>
                ) : null}
              </View>
            </Pressable>

            <Pressable onPress={requireAccount(onOpenLeaderboard)} style={styles.wordPressable}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.actionWord, { color: palette.textPrimary }]}
              >
                Leaderboard
              </Text>
            </Pressable>
          </Animated.View>

          <Animated.View
            pointerEvents={isPlayFlow ? "auto" : "none"}
            style={[
              styles.playFlow,
              {
                opacity: playOpacity,
                transform: [{ translateX: playTranslateX }],
              },
            ]}
          >
            <Animated.View
              pointerEvents={playStage === "sizes" ? "auto" : "none"}
              style={[
                StyleSheet.absoluteFill,
                { gap: 14 },
                { opacity: sizeOpacity, transform: [{ translateX: sizeTranslateX }] },
              ]}
            >
              <Text style={[styles.stageLabel, { color: palette.textSecondary }]}>
                Choose grid size
              </Text>
              {sizeOptions.map((size) => (
                <Pressable
                  key={size}
                  onPress={() => {
                    triggerTapHaptic();
                    setSelectedSize(size);
                    enterDifficultyFlow();
                  }}
                  style={styles.wordPressable}
                >
                  <Text
                    style={[styles.actionWord, { color: palette.textPrimary }]}
                  >{`${size}x${size}`}</Text>
                </Pressable>
              ))}
            </Animated.View>

            <Animated.View
              pointerEvents={playStage === "difficulty" ? "auto" : "none"}
              style={[
                StyleSheet.absoluteFill,
                { gap: 14 },
                { opacity: diffOpacity, transform: [{ translateX: diffTranslateX }] },
              ]}
            >
              <Text style={[styles.stageLabel, { color: palette.textSecondary }]}>
                Size {selectedSize}x{selectedSize}
              </Text>
              <Pressable
                onPress={onPressWithHaptic(() => startCustomGame("Easy"))}
                style={styles.wordPressable}
              >
                <Text style={[styles.actionWord, { color: palette.textPrimary }]}>Easy</Text>
              </Pressable>
              <Pressable
                onPress={onPressWithHaptic(() => startCustomGame("Medium"))}
                style={styles.wordPressable}
              >
                <Text style={[styles.actionWord, { color: palette.textPrimary }]}>Medium</Text>
              </Pressable>
              <Pressable
                onPress={onPressWithHaptic(() => startCustomGame("Hard"))}
                style={styles.wordPressable}
              >
                <Text style={[styles.actionWord, { color: palette.textPrimary }]}>Hard</Text>
              </Pressable>
              <Pressable
                onPress={onPressWithHaptic(() => startCustomGame("Expert"))}
                style={styles.wordPressable}
              >
                <Text style={[styles.actionWord, { color: palette.textPrimary }]}>Expert</Text>
              </Pressable>
              <Pressable
                onPress={onPressWithHaptic(() => startCustomGame("Insane"))}
                style={styles.wordPressable}
              >
                <Text style={[styles.actionWord, { color: palette.textPrimary }]}>Insane</Text>
              </Pressable>
            </Animated.View>
          </Animated.View>
        </View>
        <Animated.View
          pointerEvents={isPlayFlow ? "auto" : "none"}
          style={[
            styles.playFlowFooter,
            {
              opacity: playOpacity,
              transform: [{ translateX: playTranslateX }],
            },
          ]}
        >
          <AppBackButton
            onPress={onPlayBack}
            palette={palette}
            style={[styles.backButton, { borderColor: palette.accentSecondary }]}
          />
        </Animated.View>
        <Animated.View
          pointerEvents={isPlayFlow ? "none" : "auto"}
          style={[
            styles.footer,
            { opacity: homeOptionsOpacity, transform: [{ translateX: homeOptionsTranslateX }] },
          ]}
        >
          <Pressable onPress={onPressWithHaptic(onOpenGlobalSettings)} style={styles.cornerWidget}>
            <Text style={[styles.cornerWidgetText, { color: palette.textSecondary }]}>
              Settings
            </Text>
          </Pressable>
          <View style={styles.footerRight}>
            {user?.isAnonymous ? (
              <Animated.View
                style={{
                  opacity: createFlashOpacity,
                  transform: [{ scale: createFlashScale }],
                }}
              >
                <Pressable
                  onPress={onPressWithHaptic(onNavigateToLogin)}
                  style={[
                    styles.cornerWidget,
                    styles.createWidget,
                    { backgroundColor: palette.accentSecondary },
                  ]}
                >
                  <Text style={[styles.cornerWidgetText, { color: palette.textOnAccent }]}>
                    Create Account
                  </Text>
                </Pressable>
              </Animated.View>
            ) : (
              <Pressable onPress={onPressWithHaptic(onOpenAccount)} style={styles.cornerWidget}>
                <Text style={[styles.cornerWidgetText, { color: palette.textSecondary }]}>
                  Account
                </Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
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
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 14,
  },
  hero: {
    gap: 12,
    marginBottom: 10,
  },
  title: {
    fontSize: 72,
    fontWeight: "900",
    letterSpacing: -1,
    lineHeight: 72,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: 0.5,
    lineHeight: 24,
    textTransform: "uppercase",
  },
  menuDock: {
    flex: 1,
    justifyContent: "center",
    position: "relative",
    minHeight: 340,
  },
  menuStack: {
    gap: 18,
  },
  inlineActionRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    alignSelf: "flex-start",
  },
  badgedWordRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  playFlow: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: "100%",
    gap: 14,
  },
  playFlowFooter: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 70,
    paddingHorizontal: 24,
    justifyContent: "center",
  },
  stageLabel: {
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 2,
    fontWeight: "700",
  },
  wordPressable: {
    alignSelf: "flex-start",
  },
  actionWord: {
    fontSize: 36,
    fontWeight: "900",
    letterSpacing: 1.2,
    lineHeight: 40,
    textTransform: "uppercase",
  },
  pendingBadge: {
    minWidth: 24,
    height: 24,
    marginTop: 2,
    paddingHorizontal: 6,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  pendingBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  divider: {
    width: 120,
    height: 1,
  },
  actionSlash: {
    fontSize: 41,
    fontWeight: "800",
    letterSpacing: 0.9,
    lineHeight: 46,
  },
  playHint: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    lineHeight: 12,
    marginLeft: 6,
    marginBottom: 8,
    flexShrink: 1,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 8,
  },
  footerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  cornerWidget: {
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  cornerWidgetText: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  createWidget: {
    paddingHorizontal: 10,
    borderRadius: 2,
  },
  backButton: {
    marginTop: "auto",
  },
});
