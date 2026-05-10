import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

import type { PuzzleDifficulty } from "../../domain/puzzle/types";
import { useAppSettingsStore } from "../../state/appSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { useUserStore } from "../../state/userStore";
import { AppBackButton, AppBrandHeader, ScreenLayout } from "../components/AppPrimitives";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

type PlayStage = "sizes" | "difficulty";

type StartGameRequest =
  | { mode: "daily" }
  | { mode: "custom"; size: number; difficulty: PuzzleDifficulty }
  | { mode: "code"; code: string };

const FLOW_TRANSITION_DURATION_MS = 400;
const SIZE_OPTIONS = [3, 4, 5, 6] as const;
const DIFFICULTY_OPTIONS: readonly PuzzleDifficulty[] = [
  "Easy",
  "Medium",
  "Hard",
  "Expert",
  "Insane",
];

interface HomeScreenProps {
  onStartGame: (entry: StartGameRequest) => void;
  onResumeGame: () => void;
  onOpenGlobalSettings: () => void;
  onOpenAccount: () => void;
  onNavigateToLogin: () => void;
  isActive?: boolean;
}

export function HomeScreen({
  onStartGame,
  onResumeGame,
  onOpenGlobalSettings,
  onOpenAccount,
  onNavigateToLogin,
  isActive = true,
}: Readonly<HomeScreenProps>) {
  const { height } = useWindowDimensions();
  const compactLayout = height < 780;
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

  const onPressWithHaptic = (action: () => void) => () => {
    triggerTapHaptic();
    action();
  };

  const showGuestOnlyHint = Boolean(user?.isAnonymous && showGuestPlayHint);
  const canResumeGame = hasInProgressGame && !isComplete;
  const showResumeButton = canResumeGame && !showGuestOnlyHint;
  const openAccountAction = user?.isAnonymous ? onNavigateToLogin : onOpenAccount;

  return (
    <ScreenLayout
      palette={palette}
      contentContainerStyle={compactLayout ? styles.contentCompact : styles.content}
    >
      <AppBrandHeader
        palette={palette}
        style={compactLayout ? styles.brandHeaderCompact : undefined}
        titleStyle={compactLayout ? styles.brandHeaderTitleCompact : undefined}
      />
      <View style={[styles.menuDock, compactLayout ? styles.menuDockCompact : undefined]}>
        <View style={[styles.actionZone, compactLayout ? styles.actionZoneCompact : undefined]}>
          <Animated.View
            pointerEvents={isPlayFlow ? "none" : "auto"}
            style={[
              styles.menuStack,
              compactLayout ? styles.menuStackCompact : undefined,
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
                style={[
                  styles.actionWord,
                  compactLayout ? styles.actionWordCompact : undefined,
                  { color: palette.accentTertiary },
                ]}
              >
                Daily
              </Text>
            </Pressable>

            <View
              style={[
                styles.divider,
                compactLayout ? styles.dividerCompact : undefined,
                { backgroundColor: palette.accentTertiary },
              ]}
            />

            <View
              style={[
                styles.inlineActionRow,
                compactLayout ? styles.inlineActionRowCompact : undefined,
              ]}
            >
              <Pressable onPress={onPressWithHaptic(beginPlayFlow)} style={styles.wordPressable}>
                <Text
                  style={[
                    styles.actionWord,
                    compactLayout ? styles.actionWordCompact : undefined,
                    { color: palette.textPrimary },
                  ]}
                >
                  Play
                </Text>
              </Pressable>

              {showResumeButton ? (
                <>
                  <Text
                    style={[
                      styles.actionSlash,
                      compactLayout ? styles.actionSlashCompact : undefined,
                      { color: palette.textSecondary },
                    ]}
                  >
                    /
                  </Text>
                  <Pressable onPress={onPressWithHaptic(onResumeGame)} style={styles.wordPressable}>
                    <Text
                      style={[
                        styles.actionWord,
                        compactLayout ? styles.actionWordCompact : undefined,
                        { color: palette.textPrimary },
                      ]}
                    >
                      Resume
                    </Text>
                  </Pressable>
                </>
              ) : null}

              {showGuestOnlyHint ? (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.playHint,
                    compactLayout ? styles.playHintCompact : undefined,
                    { color: palette.textSecondary },
                  ]}
                >
                  Guests may only play
                </Text>
              ) : null}
            </View>

            <Animated.View
              style={{
                opacity: createFlashOpacity,
                transform: [{ scale: createFlashScale }],
              }}
            >
              <Pressable
                onPress={onPressWithHaptic(openAccountAction)}
                style={styles.wordPressable}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.actionWord,
                    compactLayout ? styles.actionWordCompact : undefined,
                    { color: palette.textPrimary },
                  ]}
                >
                  Account
                </Text>
              </Pressable>
            </Animated.View>

            <Pressable
              onPress={onPressWithHaptic(onOpenGlobalSettings)}
              style={styles.wordPressable}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.actionWord,
                  compactLayout ? styles.actionWordCompact : undefined,
                  { color: palette.textPrimary },
                ]}
              >
                Settings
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
                styles.playStage,
                compactLayout ? styles.playStageCompact : undefined,
                { opacity: sizeOpacity, transform: [{ translateX: sizeTranslateX }] },
              ]}
            >
              <Text
                style={[
                  styles.stageLabel,
                  compactLayout ? styles.stageLabelCompact : undefined,
                  { color: palette.textSecondary },
                ]}
              >
                Choose grid size
              </Text>
              {SIZE_OPTIONS.map((size) => (
                <Pressable
                  key={size}
                  onPress={onPressWithHaptic(() => {
                    setSelectedSize(size);
                    enterDifficultyFlow();
                  })}
                  style={styles.wordPressable}
                >
                  <Text
                    style={[
                      styles.actionWord,
                      compactLayout ? styles.actionWordCompact : undefined,
                      { color: palette.textPrimary },
                    ]}
                  >{`${size}x${size}`}</Text>
                </Pressable>
              ))}
            </Animated.View>

            <Animated.View
              pointerEvents={playStage === "difficulty" ? "auto" : "none"}
              style={[
                StyleSheet.absoluteFill,
                styles.playStage,
                compactLayout ? styles.playStageCompact : undefined,
                { opacity: diffOpacity, transform: [{ translateX: diffTranslateX }] },
              ]}
            >
              <Text
                style={[
                  styles.stageLabel,
                  compactLayout ? styles.stageLabelCompact : undefined,
                  { color: palette.textSecondary },
                ]}
              >
                Size {selectedSize}x{selectedSize}
              </Text>
              {DIFFICULTY_OPTIONS.map((difficulty) => (
                <Pressable
                  key={difficulty}
                  onPress={onPressWithHaptic(() => startCustomGame(difficulty))}
                  style={styles.wordPressable}
                >
                  <Text
                    style={[
                      styles.actionWord,
                      compactLayout ? styles.actionWordCompact : undefined,
                      { color: palette.textPrimary },
                    ]}
                  >
                    {difficulty}
                  </Text>
                </Pressable>
              ))}
            </Animated.View>
          </Animated.View>
        </View>
      </View>
      <Animated.View
        pointerEvents={isPlayFlow ? "auto" : "none"}
        style={[
          styles.playFlowFooter,
          compactLayout ? styles.playFlowFooterCompact : undefined,
          {
            opacity: playOpacity,
            transform: [{ translateX: playTranslateX }],
          },
        ]}
      >
        <AppBackButton onPress={onPlayBack} palette={palette} style={styles.backButton} />
      </Animated.View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 14,
  },
  contentCompact: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  brandHeaderCompact: {
    marginBottom: 4,
  },
  brandHeaderTitleCompact: {
    fontSize: 56,
    lineHeight: 58,
  },
  menuDock: {
    flex: 1,
    justifyContent: "flex-end",
    position: "relative",
    minHeight: 340,
  },
  menuDockCompact: {
    justifyContent: "center",
    minHeight: 0,
  },
  actionZone: {
    position: "relative",
    minHeight: 300,
    justifyContent: "flex-end",
    marginBottom: 72,
  },
  actionZoneCompact: {
    minHeight: 0,
    marginBottom: 60,
  },
  menuStack: {
    gap: 18,
    justifyContent: "flex-end",
  },
  menuStackCompact: {
    gap: 14,
  },
  inlineActionRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    alignSelf: "flex-start",
  },
  inlineActionRowCompact: {
    gap: 8,
    flexWrap: "wrap",
  },
  playFlow: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    width: "100%",
  },
  playStage: {
    gap: 14,
    justifyContent: "flex-end",
    paddingBottom: 20,
  },
  playStageCompact: {
    gap: 10,
    paddingBottom: 12,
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
  playFlowFooterCompact: {
    height: 60,
    paddingHorizontal: 20,
  },
  stageLabel: {
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 2,
    fontWeight: "700",
  },
  stageLabelCompact: {
    fontSize: 12,
    letterSpacing: 1.5,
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
  actionWordCompact: {
    fontSize: 30,
    lineHeight: 34,
  },
  divider: {
    width: 120,
    height: 1,
  },
  dividerCompact: {
    width: 96,
  },
  actionSlash: {
    fontSize: 41,
    fontWeight: "800",
    letterSpacing: 0.9,
    lineHeight: 46,
  },
  actionSlashCompact: {
    fontSize: 34,
    lineHeight: 38,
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
  playHintCompact: {
    marginBottom: 6,
  },
  backButton: {
    marginTop: "auto",
  },
});
