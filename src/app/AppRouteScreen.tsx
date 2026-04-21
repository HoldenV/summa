import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppSettingsStore } from "../state/appSettingsStore";
import { useUserStore } from "../state/userStore";
import { AppBrandHeader } from "../ui/components/AppPrimitives";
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

type LayerRouteName = Exclude<AppRouteName, "login">;
type LandingView = "home" | "login";
const ALL_LANDING_VIEWS: readonly LandingView[] = ["home", "login"];

const ALL_LAYER_ROUTES: readonly LayerRouteName[] = [
  "splash",
  "home",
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

function toLayerRoute(route: AppRouteName): LayerRouteName {
  return route === "login" ? "home" : route;
}

function toLandingView(route: AppRouteName): LandingView {
  return route === "login" ? "login" : "home";
}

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
  const initialLandingView = toLandingView(route);

  const [frontRoute, setFrontRoute] = useState<LayerRouteName>(toLayerRoute(route));
  const [outgoingRoute, setOutgoingRoute] = useState<LayerRouteName | null>(null);
  const [landingFrontView, setLandingFrontView] = useState<LandingView>(initialLandingView);
  const [landingOutgoingView, setLandingOutgoingView] = useState<LandingView | null>(null);
  const [isLandingTransitioning, setIsLandingTransitioning] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const routeTranslateXByRouteRef = useRef<Record<LayerRouteName, Animated.Value>>(
    ALL_LAYER_ROUTES.reduce(
      (acc, routeName) => {
        acc[routeName] = new Animated.Value(routeName === toLayerRoute(route) ? 0 : width);
        return acc;
      },
      {} as Record<LayerRouteName, Animated.Value>,
    ),
  );
  const routeTranslateXByRoute = routeTranslateXByRouteRef.current;
  const landingTranslateXByViewRef = useRef<Record<LandingView, Animated.Value>>({
    home: new Animated.Value(initialLandingView === "home" ? 0 : width),
    login: new Animated.Value(initialLandingView === "login" ? 0 : width),
  });
  const landingTranslateXByView = landingTranslateXByViewRef.current;

  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const generationRef = useRef(0);
  const landingAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const landingGenerationRef = useRef(0);
  const currentLayerRouteRef = useRef<LayerRouteName>(toLayerRoute(route));
  const currentLandingViewRef = useRef<LandingView>(initialLandingView);

  const homeForwardRoutes = useMemo<LayerRouteName[]>(
    () => ["game-receipt", "game-settings", "splash", "account-setup"],
    [],
  );

  const directionalOverrides = useMemo<
    Partial<Record<`${LayerRouteName}->${LayerRouteName}`, number>>
  >(
    () => ({
      "game-settings->game": -1,
      "home->loading": 1,
      "loading->game": 1,
      "loading->home": -1,
      "global-settings->home": 1,
    }),
    [],
  );

  const getSlideDirection = useCallback(
    (from: LayerRouteName, to: LayerRouteName): number => {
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

  const getLandingSlideDirection = useCallback((from: LandingView, to: LandingView): number => {
    if (from === to) {
      return 1;
    }

    return from === "login" && to === "home" ? 1 : -1;
  }, []);

  const parkInactiveLandingViews = useCallback(
    (activeView: LandingView) => {
      for (const viewName of ALL_LANDING_VIEWS) {
        if (viewName !== activeView) {
          landingTranslateXByView[viewName].setValue(width);
        }
      }
    },
    [landingTranslateXByView, width],
  );

  useLayoutEffect(() => {
    for (const routeName of ALL_LAYER_ROUTES) {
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
    for (const viewName of ALL_LANDING_VIEWS) {
      if (viewName === landingFrontView) {
        if (!isLandingTransitioning) {
          landingTranslateXByView[viewName].setValue(0);
        }
        continue;
      }

      if (isLandingTransitioning && viewName === landingOutgoingView) {
        continue;
      }

      landingTranslateXByView[viewName].setValue(width);
    }
  }, [
    width,
    landingFrontView,
    isLandingTransitioning,
    landingOutgoingView,
    landingTranslateXByView,
  ]);

  useLayoutEffect(() => {
    return () => {
      if (animRef.current) {
        animRef.current.stop();
        animRef.current = null;
      }

      if (landingAnimRef.current) {
        landingAnimRef.current.stop();
        landingAnimRef.current = null;
      }
    };
  }, []);

  useLayoutEffect(() => {
    const nextLayerRoute = toLayerRoute(route);
    const previousLayerRoute = currentLayerRouteRef.current;
    if (nextLayerRoute === previousLayerRoute) {
      return;
    }

    const nextLandingView = toLandingView(route);
    const gen = ++generationRef.current;
    currentLayerRouteRef.current = nextLayerRoute;
    currentLandingViewRef.current = nextLandingView;

    if (landingAnimRef.current) {
      landingAnimRef.current.stop();
      landingAnimRef.current = null;
    }
    setLandingOutgoingView(null);
    setIsLandingTransitioning(false);

    if (nextLayerRoute === "home") {
      setLandingFrontView(nextLandingView);
      landingTranslateXByView[nextLandingView].setValue(0);
      parkInactiveLandingViews(nextLandingView);
    }

    if (animRef.current) {
      animRef.current.stop();
      animRef.current = null;
    }

    const direction = getSlideDirection(previousLayerRoute, nextLayerRoute);
    const incomingTranslateX = routeTranslateXByRoute[nextLayerRoute];
    const outgoingTranslateX = routeTranslateXByRoute[previousLayerRoute];

    setFrontRoute(nextLayerRoute);
    setOutgoingRoute(previousLayerRoute);

    if (animationsDisabled) {
      incomingTranslateX.setValue(0);
      outgoingTranslateX.setValue(width);

      for (const routeName of ALL_LAYER_ROUTES) {
        if (routeName !== nextLayerRoute) {
          routeTranslateXByRoute[routeName].setValue(width);
        }
      }

      setOutgoingRoute(null);
      setIsTransitioning(false);
      return;
    }

    incomingTranslateX.setValue(width * direction);
    setIsTransitioning(true);

    const anim = Animated.parallel([
      Animated.timing(incomingTranslateX, {
        toValue: 0,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(outgoingTranslateX, {
        toValue: -width * direction,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    animRef.current = anim;
    anim.start(() => {
      if (gen !== generationRef.current) {
        return;
      }

      animRef.current = null;
      for (const routeName of ALL_LAYER_ROUTES) {
        if (routeName !== currentLayerRouteRef.current) {
          routeTranslateXByRoute[routeName].setValue(width);
        }
      }

      setOutgoingRoute(null);
      setIsTransitioning(false);
    });
  }, [
    route,
    width,
    animationsDisabled,
    getSlideDirection,
    routeTranslateXByRoute,
    landingTranslateXByView,
    parkInactiveLandingViews,
  ]);

  useLayoutEffect(() => {
    const nextLayerRoute = toLayerRoute(route);
    if (nextLayerRoute !== "home" || nextLayerRoute !== currentLayerRouteRef.current) {
      return;
    }

    const nextLandingView = toLandingView(route);
    const previousLandingView = currentLandingViewRef.current;
    if (nextLandingView === previousLandingView) {
      return;
    }

    const landingGen = ++landingGenerationRef.current;
    currentLandingViewRef.current = nextLandingView;

    if (landingAnimRef.current) {
      landingAnimRef.current.stop();
      landingAnimRef.current = null;
    }

    const landingDirection = getLandingSlideDirection(previousLandingView, nextLandingView);
    const incomingTranslateX = landingTranslateXByView[nextLandingView];
    const outgoingTranslateX = landingTranslateXByView[previousLandingView];

    setLandingFrontView(nextLandingView);
    setLandingOutgoingView(previousLandingView);

    if (animationsDisabled) {
      incomingTranslateX.setValue(0);
      outgoingTranslateX.setValue(width);
      parkInactiveLandingViews(nextLandingView);
      setLandingOutgoingView(null);
      setIsLandingTransitioning(false);
      return;
    }

    incomingTranslateX.setValue(width * landingDirection);
    setIsLandingTransitioning(true);

    const landingAnim = Animated.parallel([
      Animated.timing(incomingTranslateX, {
        toValue: 0,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(outgoingTranslateX, {
        toValue: -width * landingDirection,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    landingAnimRef.current = landingAnim;
    landingAnim.start(() => {
      if (landingGen !== landingGenerationRef.current) {
        return;
      }

      landingAnimRef.current = null;
      parkInactiveLandingViews(currentLandingViewRef.current);
      setLandingOutgoingView(null);
      setIsLandingTransitioning(false);
    });
  }, [
    route,
    width,
    animationsDisabled,
    getLandingSlideDirection,
    landingTranslateXByView,
    parkInactiveLandingViews,
  ]);

  const renderScreen = (targetRoute: LayerRouteName, isActive: boolean) => {
    const renderLandingView = (view: LandingView) => {
      if (view === "login") {
        return (
          <LoginScreen
            onLoginSuccess={() => {
              const needsUsername = useUserStore.getState().needsUsername;
              setRoute(needsUsername ? "account-setup" : "home");
            }}
            showBrandHeader={false}
          />
        );
      }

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
          showBrandHeader={false}
        />
      );
    };

    switch (targetRoute) {
      case "splash":
        return <SplashScreen />;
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
          <View style={styles.landingContainer}>
            <View pointerEvents="none" style={styles.landingSharedBrandHeader}>
              <AppBrandHeader palette={palette} />
            </View>

            {isLandingTransitioning && landingOutgoingView ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.landingLayer,
                  {
                    zIndex: 1,
                    transform: [{ translateX: landingTranslateXByView[landingOutgoingView] }],
                  },
                ]}
              >
                {renderLandingView(landingOutgoingView)}
              </Animated.View>
            ) : null}

            <Animated.View
              pointerEvents="auto"
              style={[
                styles.landingLayer,
                {
                  zIndex: 2,
                  transform: [{ translateX: landingTranslateXByView[landingFrontView] }],
                },
              ]}
            >
              {renderLandingView(landingFrontView)}
            </Animated.View>
          </View>
        );
    }
  };

  const getLayerFrame = (targetRoute: LayerRouteName) => ({
    position: "absolute" as const,
    left: 0,
    right: 0,
    top: targetRoute === "splash" ? 0 : insets.top,
    bottom: targetRoute === "splash" ? 0 : insets.bottom,
  });

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      {ALL_LAYER_ROUTES.map((routeName) => {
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
  landingContainer: {
    flex: 1,
  },
  landingLayer: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  landingSharedBrandHeader: {
    position: "absolute",
    top: 24,
    left: 24,
    right: 24,
    zIndex: 3,
  },
});
