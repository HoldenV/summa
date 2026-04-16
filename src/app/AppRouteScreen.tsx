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

const ALL_APP_ROUTES: readonly AppRouteName[] = [
  "splash",
  "home",
  "login",
  "account-setup",
  "global-settings",
  "account",
  "loading",
  "game",
  "game-settings",
  "game-receipt",
  "friends",
  "leaderboard",
];

/**
 * Persistent multi-layer transition engine.
 *
 * Every route screen is mounted once and kept alive, so route changes avoid
 * costly mount work and preserve local screen state.
 *
 * Each route has an Animated.Value for translateX. We animate the incoming
 * and outgoing routes while all other routes remain parked offscreen.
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

  const [frontRoute, setFrontRoute] = useState<AppRouteName>(route);
  const [outgoingRoute, setOutgoingRoute] = useState<AppRouteName | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const routeTranslateXByRouteRef = useRef<Record<AppRouteName, Animated.Value>>(
    ALL_APP_ROUTES.reduce(
      (acc, routeName) => {
        acc[routeName] = new Animated.Value(routeName === route ? 0 : width);
        return acc;
      },
      {} as Record<AppRouteName, Animated.Value>,
    ),
  );
  const routeTranslateXByRoute = routeTranslateXByRouteRef.current;

  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const generationRef = useRef(0);
  const currentRouteRef = useRef<AppRouteName>(route);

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
    for (const routeName of ALL_APP_ROUTES) {
      if (routeName === frontRoute) {
        if (!isTransitioning) {
          routeTranslateXByRoute[routeName].setValue(0);
        }
        continue;
      }

      if (isTransitioning && routeName === outgoingRoute) {
        continue;
      }

      routeTranslateXByRoute[routeName].setValue(width);
    }
  }, [width, frontRoute, isTransitioning, outgoingRoute, routeTranslateXByRoute]);

  useLayoutEffect(() => {
    return () => {
      if (animRef.current) {
        animRef.current.stop();
        animRef.current = null;
      }
    };
  }, []);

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
    const incomingTranslateX = routeTranslateXByRoute[route];
    const outgoingTranslateX = routeTranslateXByRoute[prevRoute];

    setFrontRoute(route);
    setOutgoingRoute(prevRoute);

    if (animationsDisabled) {
      // Instant transition — no animation
      incomingTranslateX.setValue(0);
      outgoingTranslateX.setValue(width);

      for (const routeName of ALL_APP_ROUTES) {
        if (routeName !== route) {
          routeTranslateXByRoute[routeName].setValue(width);
        }
      }

      setOutgoingRoute(null);
      setIsTransitioning(false);
      return;
    }

    // Position the incoming layer fully offscreen BEFORE React paints.
    // useLayoutEffect runs before paint, so the user never sees it at x=0.
    incomingTranslateX.setValue(width * direction);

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

        for (const routeName of ALL_APP_ROUTES) {
          if (routeName !== currentRouteRef.current) {
            routeTranslateXByRoute[routeName].setValue(width);
          }
        }

        setOutgoingRoute(null);
        setIsTransitioning(false);
      }
    });
  }, [route, width, animationsDisabled, getSlideDirection, routeTranslateXByRoute]);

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

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      {ALL_APP_ROUTES.map((routeName) => {
        const isRouteFront = routeName === frontRoute;
        const isRouteOutgoing = routeName === outgoingRoute;
        const isRouteActive = isRouteFront || (isTransitioning && isRouteOutgoing);
        let layerZIndex = 0;

        if (isRouteFront) {
          layerZIndex = 2;
        } else if (isRouteOutgoing) {
          layerZIndex = 1;
        }

        return (
          <Animated.View
            key={routeName}
            pointerEvents={isRouteFront ? "auto" : "none"}
            style={[
              getLayerFrame(routeName),
              {
                zIndex: layerZIndex,
                transform: [{ translateX: routeTranslateXByRoute[routeName] }],
              },
            ]}
          >
            {renderScreen(routeName, isRouteActive)}
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
