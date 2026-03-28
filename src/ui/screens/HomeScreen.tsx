import { useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { KenKenDifficulty } from "../../domain/kenken/types";
import { useUserStore } from "../../state/userStore";
import { triggerTapHaptic } from "../feedback/haptics";
import { useThemePalette } from "../theme/themePalette";

interface StartDailyGame {
  mode: "daily";
}

interface StartCustomGame {
  mode: "custom";
  size: number;
  difficulty: KenKenDifficulty;
}

type StartGameRequest = StartDailyGame | StartCustomGame;

type PlayStage = "sizes" | "difficulty";

interface HomeScreenProps {
  onStartGame: (entry: StartGameRequest) => void;
  onOpenGlobalSettings: () => void;
  onOpenAccount: () => void;
  onOpenFriends: () => void;
  onNavigateToLogin: () => void;
}

export function HomeScreen({
  onStartGame,
  onOpenGlobalSettings,
  onOpenAccount,
  onOpenFriends,
  onNavigateToLogin,
}: Readonly<HomeScreenProps>) {
  const palette = useThemePalette();
  const user = useUserStore((state) => state.user);

  const [tooltipVisible, setTooltipVisible] = useState(false);
  const tooltipFade = useRef(new Animated.Value(0)).current;

  const showTooltip = () => {
    setTooltipVisible(true);
    Animated.sequence([
      Animated.timing(tooltipFade, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.delay(1800),
      Animated.timing(tooltipFade, {
        toValue: 0,
        duration: 320,
        useNativeDriver: true,
      }),
    ]).start(() => setTooltipVisible(false));
  };

  const requireAccount = (action: () => void) => () => {
    triggerTapHaptic();
    if (user?.isAnonymous) {
      showTooltip();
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

  const startCustomGame = (difficulty: KenKenDifficulty) => {
    onStartGame({ mode: "custom", size: selectedSize, difficulty });
  };

  const sizeOptions = [3, 4, 5, 6, 7, 8, 9];

  const onPressWithHaptic = (action: () => void) => () => {
    triggerTapHaptic();
    action();
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <View style={styles.content}>
        <View style={styles.hero}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>Summa</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Daily KenKen challenge
          </Text>
        </View>
        Index: 183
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

            <Pressable onPress={onPressWithHaptic(beginPlayFlow)} style={styles.wordPressable}>
              <Text style={[styles.actionWord, { color: palette.textPrimary }]}>Play</Text>
            </Pressable>

            <Pressable onPress={requireAccount(onOpenFriends)} style={styles.wordPressable}>
              <Text style={[styles.actionWord, { color: palette.textPrimary }]}>Friends</Text>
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
          pointerEvents={isPlayFlow ? "none" : "auto"}
          style={[
            styles.midSection,
            {
              opacity: homeOptionsOpacity,
              transform: [{ translateX: homeOptionsTranslateX }, { translateY: -40 }],
            },
          ]}
        >
          {user?.isAnonymous && (
            <Pressable
              onPress={onPressWithHaptic(onNavigateToLogin)}
              style={[styles.createAccountBox, { backgroundColor: palette.accent }]}
            >
              <Text style={[styles.createAccountText, { color: palette.background }]}>
                Create Account
              </Text>
            </Pressable>
          )}
        </Animated.View>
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
          <Pressable onPress={requireAccount(onOpenAccount)} style={styles.cornerWidget}>
            <Text style={[styles.cornerWidgetText, { color: palette.textSecondary }]}>Account</Text>
          </Pressable>
        </Animated.View>
        {tooltipVisible && (
          <Animated.View
            pointerEvents="none"
            style={[styles.tooltipOverlay, { backgroundColor: "red", opacity: tooltipFade }]}
          >
            <Text style={[styles.tooltipText, { color: "white" }]}>Create an account first!</Text>
          </Animated.View>
        )}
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
  midSection: {
    height: 80,
    justifyContent: "center",
    alignItems: "center",
  },
  createAccountBox: {
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 0,
    minWidth: 200,
    alignItems: "center",
  },
  createAccountText: {
    fontSize: 14,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 8,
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
  tooltipOverlay: {
    position: "absolute",
    bottom: 154,
    alignSelf: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 4,
  },
  tooltipText: {
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.8,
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
