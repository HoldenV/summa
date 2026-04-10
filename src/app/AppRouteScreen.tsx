import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppSettingsStore } from "../state/appSettingsStore";
import { useUserStore } from "../state/userStore";
import { useThemePalette } from "../ui/theme/themePalette";
import { AccountScreen } from "../ui/screens/AccountScreen";
import { AccountSetupScreen } from "../ui/screens/AccountSetupScreen";
import { FriendsScreen } from "../ui/screens/FriendsScreen";
import { GameScreen } from "../ui/screens/GameScreen";
import { GameSettingsScreen } from "../ui/screens/GameSettingsScreen";
import { GlobalSettingsScreen } from "../ui/screens/GlobalSettingsScreen";
import { HomeScreen } from "../ui/screens/HomeScreen";
import { LeaderboardScreen } from "../ui/screens/LeaderboardScreen";
import { LoginScreen } from "../ui/screens/LoginScreen";
import { GameReceiptScreen } from "../ui/screens/PostGameScreen";
import { LoadingScreen } from "../ui/screens/LoadingScreen";
import { SplashScreen } from "../ui/screens/SplashScreen";
import type { AppRouteName, GameSettingsReturnRoute, StartGameRequest } from "./types";

interface AppRouteScreenProps {
  route: AppRouteName;
  gameSettingsReturnRoute: GameSettingsReturnRoute;
  setRoute: (route: AppRouteName) => void;
  setGameSettingsReturnRoute: (route: GameSettingsReturnRoute) => void;
  resetPuzzle: () => void;
  startRequestedGame: (request: StartGameRequest) => void;
  resumeGame: () => void;
}

/**
 * Two-layer screen transition engine.
 *
 * Layer A and Layer B alternate roles as "front" and "back" screens.
 * Both layers are ALWAYS mounted — we never conditionally add/remove them,
 * which eliminates the mount-flash that caused the flicker.
 *
 * Each layer has its own Animated.Value for translateX driven with
 * useNativeDriver: true so animations run on the UI thread (no JS jank).
 *
 * On interruption mid-flight, the outgoing layer simply starts animating
 * from wherever it currently is — no snap, no reset. The incoming layer
 * always starts from fully offscreen.
 */
export function AppRouteScreen({
  route,
  gameSettingsReturnRoute,
  setRoute,
  setGameSettingsReturnRoute,
  resetPuzzle,
  startRequestedGame,
  resumeGame,
}: Readonly<AppRouteScreenProps>) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const palette = useThemePalette();
  const animationsDisabled = useAppSettingsStore((state) => state.animationsDisabled);

  // Layer state: each layer holds a route and an Animated.Value for translateX.
  // We alternate which layer is "front" (visible, interactive).
  const [layerARoute, setLayerARoute] = useState<AppRouteName>(route);
  const [layerBRoute, setLayerBRoute] = useState<AppRouteName>(route);
  // Which layer is currently the "front" (destination) layer — used for render
  const [frontLayer, setFrontLayer] = useState<"A" | "B">("A");
  const [isTransitioning, setIsTransitioning] = useState(false);

  const layerATranslateX = useRef(new Animated.Value(0)).current;
  const layerBTranslateX = useRef(new Animated.Value(0)).current;

  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const generationRef = useRef(0);
  const currentRouteRef = useRef<AppRouteName>(route);
  // Ref-mirror of frontLayer so the effect doesn't depend on the state variable
  const frontLayerRef = useRef<"A" | "B">("A");

  const homeForwardRoutes = useMemo<AppRouteName[]>(
    () => ["game-receipt", "game-settings", "splash", "login", "account-setup"],
    [],
  );

  const directionalOverrides = useMemo<Partial<Record<`${AppRouteName}->${AppRouteName}`, number>>>(
    () => ({
      "home->login": -1,
      "game-settings->game": -1,
      "home->loading": 1,
      "loading->game": 1,
      "loading->home": -1,
      "global-settings->home": 1,
    }),
    [],
  );

  const getSlideDirection = useCallback(
    (from: AppRouteName, to: AppRouteName): number => {
      if (from === to) {
        return 1;
      }

      const overrideKey = `${from}->${to}` as const;
      const overrideDirection = directionalOverrides[overrideKey];
      if (overrideDirection != null) {
        return overrideDirection;
      }

      if (to === "global-settings") {
        return -1;
      }

      if (to === "home") {
        return homeForwardRoutes.includes(from) ? 1 : -1;
      }

      return 1;
    },
    [directionalOverrides, homeForwardRoutes],
  );

  useLayoutEffect(() => {
    if (route === currentRouteRef.current) return;

    const gen = ++generationRef.current;
    const prevRoute = currentRouteRef.current;
    currentRouteRef.current = route;

    // Stop any in-flight animation — layers freeze where they are
    if (animRef.current) {
      animRef.current.stop();
      animRef.current = null;
    }

    const direction = getSlideDirection(prevRoute, route);

    // Determine which layer becomes the new front (toggle A↔B)
    const currentFront = frontLayerRef.current;
    const newFrontLayer = currentFront === "A" ? "B" : "A";
    frontLayerRef.current = newFrontLayer;

    const incomingTranslateX = newFrontLayer === "A" ? layerATranslateX : layerBTranslateX;
    const outgoingTranslateX = newFrontLayer === "A" ? layerBTranslateX : layerATranslateX;

    // Set the new route on the incoming layer BEFORE making it visible.
    // The outgoing layer keeps its current route (it's sliding away).
    if (newFrontLayer === "A") {
      setLayerARoute(route);
    } else {
      setLayerBRoute(route);
    }

    if (animationsDisabled) {
      // Instant transition — no animation
      incomingTranslateX.setValue(0);
      outgoingTranslateX.setValue(-width * direction);
      setFrontLayer(newFrontLayer);
      setIsTransitioning(false);

      // Pre-warm the other layer so the next transition is "A -> A -> C" instead of "A -> B -> C"
      // This eliminates the stale-screen flash.
      if (newFrontLayer === "A") {
        setLayerBRoute(route);
      } else {
        setLayerARoute(route);
      }
      return;
    }

    // Position the incoming layer fully offscreen BEFORE React paints.
    // useLayoutEffect runs before paint, so the user never sees it at x=0.
    incomingTranslateX.setValue(width * direction);

    // Flip z-order so incoming is on top and mark transitioning
    setFrontLayer(newFrontLayer);
    setIsTransitioning(true);

    // Animate both layers simultaneously
    const anim = Animated.parallel([
      // Incoming: slide from offscreen to center
      Animated.timing(incomingTranslateX, {
        toValue: 0,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      // Outgoing: slide from current position to offscreen
      // If interrupted mid-flight, it starts from wherever it is — no snap
      Animated.timing(outgoingTranslateX, {
        toValue: -width * direction,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    animRef.current = anim;
    anim.start(() => {
      if (gen === generationRef.current) {
        animRef.current = null;
        setIsTransitioning(false);

        // After the animation finishes, update the back layer to match the front layer.
        // This ensures the next navigation starts from a "clean" slate.
        if (frontLayerRef.current === "A") {
          setLayerBRoute(route);
        } else {
          setLayerARoute(route);
        }
      }
    });
  }, [route, layerATranslateX, layerBTranslateX, width, animationsDisabled, getSlideDirection]);

  const renderScreen = (targetRoute: AppRouteName, isActive: boolean) => {
    switch (targetRoute) {
      case "splash":
        return <SplashScreen />;
      case "login":
        return (
          <LoginScreen
            onLoginSuccess={() => {
              const needsUsername = useUserStore.getState().needsUsername;
              setRoute(needsUsername ? "account-setup" : "home");
            }}
          />
        );
      case "account-setup":
        return <AccountSetupScreen onComplete={() => setRoute("home")} isActive={isActive} />;
      case "global-settings":
        return <GlobalSettingsScreen onBack={() => setRoute("home")} isActive={isActive} />;
      case "account":
        return (
          <AccountScreen
            onBack={() => setRoute("home")}
            onSignOut={() => setRoute("login")}
            isActive={isActive}
          />
        );
      case "friends":
        return (
          <FriendsScreen
            onBack={() => setRoute("home")}
            onStartPuzzleFromCode={(code) => startRequestedGame({ mode: "code", code })}
            isActive={isActive}
          />
        );
      case "leaderboard":
        return <LeaderboardScreen onBack={() => setRoute("home")} isActive={isActive} />;
      case "game-settings":
        return (
          <GameSettingsScreen
            onBack={() => setRoute(gameSettingsReturnRoute)}
            onLeaveGame={() => setRoute("home")}
            isActive={isActive}
          />
        );
      case "loading":
        return <LoadingScreen isActive={isActive} />;
      case "game":
        return (
          <GameScreen
            onOpenGameSettings={() => {
              setGameSettingsReturnRoute("game");
              setRoute("game-settings");
            }}
            onCompleted={() => setRoute("game-receipt")}
            isActive={isActive}
          />
        );
      case "game-receipt":
        return (
          <GameReceiptScreen
            onPlayAgain={() => {
              resetPuzzle();
              setRoute("game");
            }}
            onBackHome={() => setRoute("home")}
            isActive={isActive}
          />
        );
      case "home":
      default:
        return (
          <HomeScreen
            onStartGame={startRequestedGame}
            onResumeGame={resumeGame}
            onOpenGlobalSettings={() => setRoute("global-settings")}
            onOpenAccount={() => setRoute("account")}
            onOpenFriends={() => setRoute("friends")}
            onOpenLeaderboard={() => setRoute("leaderboard")}
            onNavigateToLogin={() => setRoute("login")}
            isActive={isActive}
          />
        );
    }
  };

  const getLayerFrame = (targetRoute: AppRouteName) => ({
    position: "absolute" as const,
    left: 0,
    right: 0,
    top: targetRoute === "splash" ? 0 : insets.top,
    bottom: targetRoute === "splash" ? 0 : insets.bottom,
  });

  // Front layer gets pointer events; back layer is touch-disabled.
  // Buttons on the front layer are always active, even during animations,
  // so the user can tap mid-transition and trigger the next navigation.
  const layerAIsFront = frontLayer === "A";

  // During transition, BOTH layers are active to ensure internal animations/effects
  // don't freeze while a screen is sliding away.
  const layerAActive = layerAIsFront || isTransitioning;
  const layerBActive = !layerAIsFront || isTransitioning;

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Animated.View
        pointerEvents={layerAIsFront ? "auto" : "none"}
        style={[
          getLayerFrame(layerARoute),
          {
            zIndex: layerAIsFront ? 2 : 1,
            transform: [{ translateX: layerATranslateX }],
          },
        ]}
      >
        {renderScreen(layerARoute, layerAActive)}
      </Animated.View>
      <Animated.View
        pointerEvents={layerAIsFront ? "none" : "auto"}
        style={[
          getLayerFrame(layerBRoute),
          {
            zIndex: layerAIsFront ? 1 : 2,
            transform: [{ translateX: layerBTranslateX }],
          },
        ]}
      >
        {renderScreen(layerBRoute, layerBActive)}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
