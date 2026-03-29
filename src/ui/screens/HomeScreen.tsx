import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { StartGameRequest } from "../../app/types";
import type { PuzzleDifficulty } from "../../domain/puzzle/types";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

type PlayStage = "sizes" | "difficulty";

interface HomeScreenProps {
  onStartGame: (entry: StartGameRequest) => void;
  onResumeGame: () => void;
  onOpenGlobalSettings: () => void;
  onOpenAccount: () => void;
  onOpenFriends: () => void;
  onOpenLeaderboard: () => void;
  onNavigateToLogin: () => void;
}

export function HomeScreen({
  onStartGame,
  onResumeGame,
  onOpenGlobalSettings,
  onOpenAccount,
  onOpenFriends,
  onOpenLeaderboard,
  onNavigateToLogin,
}: Readonly<HomeScreenProps>) {
  const palette = useThemePalette();
  const user = useUserStore((state) => state.user);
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

  const hintTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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

  const [isPlayFlow, setIsPlayFlow] = useState(false);
  const [playStage, setPlayStage] = useState<PlayStage>("sizes");
  const [selectedSize, setSelectedSize] = useState<number>(4);

  const homeOptionsOpacity = useRef(new Animated.Value(1)).current;
  const homeOptionsTranslateX = useRef(new Animated.Value(0)).current;
  const playOpacity = useRef(new Animated.Value(0)).current;
  const playTranslateX = useRef(new Animated.Value(120)).current;

  useEffect(() => {
    if (!isPlayFlow) {
      setShowGuestPlayHint(false);
    }
  }, [isPlayFlow]);

  const beginPlayFlow = () => {
    if (isPlayFlow) {
      return;
    }

    setPlayStage("sizes");
    setSelectedSize(4);
    setIsPlayFlow(true);

    Animated.parallel([
      Animated.timing(homeOptionsOpacity, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(homeOptionsTranslateX, {
        toValue: -460,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(playOpacity, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(playTranslateX, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const exitPlayFlow = () => {
    if (!isPlayFlow) {
      return;
    }

    Animated.parallel([
      Animated.timing(homeOptionsOpacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(homeOptionsTranslateX, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(playOpacity, {
        toValue: 0,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(playTranslateX, {
        toValue: 120,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsPlayFlow(false);
      setPlayStage("sizes");
    });
  };

  const onPlayBack = () => {
    if (playStage === "difficulty") {
      setPlayStage("sizes");
      return;
    }

    exitPlayFlow();
  };

  const startCustomGame = (difficulty: PuzzleDifficulty) => {
    onStartGame({ mode: "custom", size: selectedSize, difficulty });
  };

  const sizeOptions = [3, 4, 5, 6, 7, 8, 9];

  const onPressWithHaptic = (action: () => void) => () => {
    triggerTapHaptic();
    action();
  };

  const showGuestOnlyHint = Boolean(user?.isAnonymous && showGuestPlayHint);
  const canResumeGame = hasInProgressGame && !isComplete;
  const showResumeButton = canResumeGame && !showGuestOnlyHint;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.hero}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>Summa</Text>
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
              <Text style={[styles.actionWord, { color: palette.accentStrong }]}>Daily</Text>
            </Pressable>

            <View style={[styles.divider, { backgroundColor: palette.border }]} />

            <View style={styles.inlineActionRow}>
              <Pressable onPress={onPressWithHaptic(beginPlayFlow)} style={styles.wordPressable}>
                <Text style={[styles.actionWord, { color: palette.textPrimary }]}>Play</Text>
              </Pressable>

              {showResumeButton ? (
                <>
                  <Text style={[styles.actionSlash, { color: palette.textSecondary }]}>/</Text>
                  <Pressable onPress={onPressWithHaptic(onResumeGame)} style={styles.wordPressable}>
                    <Text style={[styles.actionWord, { color: palette.textPrimary }]}>Resume</Text>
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
              <Text style={[styles.actionWord, { color: palette.textPrimary }]}>Friends</Text>
            </Pressable>

            <Pressable onPress={requireAccount(onOpenLeaderboard)} style={styles.wordPressable}>
              <Text style={[styles.actionWord, { color: palette.textPrimary }]}>Leaderboard</Text>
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
            {playStage === "sizes" ? (
              <>
                <Text style={[styles.stageLabel, { color: palette.textSecondary }]}>
                  Choose grid size
                </Text>
                {sizeOptions.map((size) => (
                  <Pressable
                    key={size}
                    onPress={() => {
                      triggerTapHaptic();
                      setSelectedSize(size);
                      setPlayStage("difficulty");
                    }}
                    style={styles.wordPressable}
                  >
                    <Text
                      style={[styles.actionWord, { color: palette.textPrimary }]}
                    >{`${size}x${size}`}</Text>
                  </Pressable>
                ))}
              </>
            ) : (
              <>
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
              </>
            )}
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
          <Pressable
            onPress={onPressWithHaptic(onPlayBack)}
            style={[
              styles.backButton,
              { borderColor: palette.border, backgroundColor: palette.surface },
            ]}
          >
            <Text style={[styles.backIcon, { color: palette.textPrimary }]}>{"<"}</Text>
            <Text style={[styles.backLabel, { color: palette.textPrimary }]}>Back</Text>
          </Pressable>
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
                    { backgroundColor: palette.accent },
                  ]}
                >
                  <Text style={[styles.cornerWidgetText, styles.createWidgetText]}>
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
    </SafeAreaView>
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
    gap: 8,
  },
  title: {
    fontSize: 68,
    fontWeight: "900",
    letterSpacing: 1.1,
    lineHeight: 74,
  },
  subtitle: {
    fontSize: 22,
    fontWeight: "600",
    lineHeight: 28,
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
    fontSize: 41,
    fontWeight: "800",
    letterSpacing: 0.9,
    lineHeight: 46,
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
  createWidgetText: {
    color: "#ffffff",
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
