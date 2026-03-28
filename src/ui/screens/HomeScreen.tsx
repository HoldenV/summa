import { useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { KenKenDifficulty } from "../../domain/kenken/types";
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
  onOpenStatistics: () => void;
  onOpenFriends: () => void;
}

export function HomeScreen({
  onStartGame,
  onOpenGlobalSettings,
  onOpenStatistics,
  onOpenFriends,
}: Readonly<HomeScreenProps>) {
  const palette = useThemePalette();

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

        <View style={styles.menuDock}>
          <Animated.View
            pointerEvents={isPlayFlow ? "none" : "auto"}
            style={[
              styles.menuStack,
              { opacity: homeOptionsOpacity, transform: [{ translateX: homeOptionsTranslateX }] },
            ]}
          >
            <Pressable
              onPress={onPressWithHaptic(() => onStartGame({ mode: "daily" }))}
              style={styles.wordPressable}
            >
              <Text style={[styles.actionWord, { color: palette.accentStrong }]}>Daily</Text>
            </Pressable>

            <View style={[styles.divider, { backgroundColor: palette.border }]} />

            <Pressable onPress={onPressWithHaptic(beginPlayFlow)} style={styles.wordPressable}>
              <Text style={[styles.actionWord, { color: palette.textPrimary }]}>Play</Text>
            </Pressable>

            <Pressable onPress={onPressWithHaptic(onOpenFriends)} style={styles.wordPressable}>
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
        </View>

        <Animated.View
          pointerEvents={isPlayFlow ? "none" : "auto"}
          style={[
            styles.cornerWidgetRow,
            { opacity: homeOptionsOpacity, transform: [{ translateX: homeOptionsTranslateX }] },
          ]}
        >
          <Pressable onPress={onPressWithHaptic(onOpenGlobalSettings)} style={styles.cornerWidget}>
            <Text style={[styles.cornerWidgetText, { color: palette.textSecondary }]}>
              Settings
            </Text>
          </Pressable>
          <Pressable onPress={onPressWithHaptic(onOpenStatistics)} style={styles.cornerWidget}>
            <Text style={[styles.cornerWidgetText, { color: palette.textSecondary }]}>
              Statistics
            </Text>
          </Pressable>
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
  playFlow: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: "100%",
    gap: 14,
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
  cornerWidgetRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 8,
  },
  cornerWidget: {
    borderWidth: 1,
    borderColor: "transparent",
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  cornerWidgetText: {
    fontSize: 14,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.1,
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
