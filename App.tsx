import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";

import type { KenKenDifficulty } from "./src/domain/kenken/types";
import { useAppSettingsStore } from "./src/state/appSettingsStore";
import { useFriendStore } from "./src/state/friendStore";
import { useLeaderboardStore } from "./src/state/leaderboardStore";
import { reportError } from "./src/data/observability/errorReporter";
import { usePuzzleStore } from "./src/state/puzzleStore";
import { useUserStore } from "./src/state/userStore";
import { FriendsScreen } from "./src/ui/screens/FriendsScreen";
import { GameScreen } from "./src/ui/screens/GameScreen";
import { GameSettingsScreen } from "./src/ui/screens/GameSettingsScreen";
import { GlobalSettingsScreen } from "./src/ui/screens/GlobalSettingsScreen";
import { HomeScreen } from "./src/ui/screens/HomeScreen";
import { PostGameScreen } from "./src/ui/screens/PostGameScreen";
import { SplashScreen } from "./src/ui/screens/SplashScreen";
import { StatisticsScreen } from "./src/ui/screens/StatisticsScreen";
import { useThemePalette } from "./src/ui/theme/themePalette";

type StartGameRequest =
  | { mode: "daily" }
  | { mode: "custom"; size: number; difficulty: KenKenDifficulty };

type RouteName =
  | "splash"
  | "home"
  | "global-settings"
  | "game"
  | "game-settings"
  | "post-game"
  | "statistics"
  | "friends";

interface RouteScreenProps {
  route: RouteName;
  gameSettingsReturnRoute: "home" | "game";
  setRoute: (route: RouteName) => void;
  setGameSettingsReturnRoute: (route: "home" | "game") => void;
  resetPuzzle: () => void;
  startRequestedGame: (request: StartGameRequest) => void;
}

function RouteScreen({
  route,
  gameSettingsReturnRoute,
  setRoute,
  setGameSettingsReturnRoute,
  resetPuzzle,
  startRequestedGame,
}: Readonly<RouteScreenProps>) {
  switch (route) {
    case "splash":
      return <SplashScreen />;
    case "global-settings":
      return <GlobalSettingsScreen onBack={() => setRoute("home")} />;
    case "statistics":
      return <StatisticsScreen onBack={() => setRoute("home")} />;
    case "friends":
      return <FriendsScreen onBack={() => setRoute("home")} />;
    case "game-settings":
      return (
        <GameSettingsScreen
          onBack={() => setRoute(gameSettingsReturnRoute)}
          onLeaveGame={() => setRoute("home")}
        />
      );
    case "game":
      return (
        <GameScreen
          onOpenGameSettings={() => {
            setGameSettingsReturnRoute("game");
            setRoute("game-settings");
          }}
          onCompleted={() => setRoute("post-game")}
        />
      );
    case "post-game":
      return (
        <PostGameScreen
          onPlayAgain={() => {
            resetPuzzle();
            setRoute("game");
          }}
          onBackHome={() => setRoute("home")}
        />
      );
    case "home":
    default:
      return (
        <HomeScreen
          onStartGame={startRequestedGame}
          onOpenGlobalSettings={() => setRoute("global-settings")}
          onOpenStatistics={() => setRoute("statistics")}
          onOpenFriends={() => setRoute("friends")}
        />
      );
  }
}

export default function App() {
  const [route, setRoute] = useState<RouteName>("splash");
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [gameSettingsReturnRoute, setGameSettingsReturnRoute] = useState<"home" | "game">("home");

  const initializeUser = useUserStore((state) => state.initializeUser);
  const hydrateAppSettings = useAppSettingsStore((state) => state.hydrate);
  const setCurrentUserId = usePuzzleStore((state) => state.setCurrentUserId);
  const hydrate = usePuzzleStore((state) => state.hydrate);
  const startGame = usePuzzleStore((state) => state.startGame);
  const seedDemoRelationships = useFriendStore((state) => state.seedDemoRelationships);
  const ensureFreshLeaderboards = useLeaderboardStore((state) => state.ensureFresh);
  const resetPuzzle = usePuzzleStore((state) => state.reset);

  const palette = useThemePalette();

  useEffect(() => {
    let isActive = true;

    const bootstrap = async () => {
      const bootStartedAt = Date.now();
      const minSplashDurationMs = 1200;

      try {
        await hydrateAppSettings();
        await initializeUser();
        const user = useUserStore.getState().user;
        if (user) {
          setCurrentUserId(user.id);
        }

        await hydrate();
        seedDemoRelationships();
        await ensureFreshLeaderboards();
      } catch (error) {
        reportError(error, { stage: "app-bootstrap" });
      } finally {
        const elapsedMs = Date.now() - bootStartedAt;
        if (elapsedMs < minSplashDurationMs) {
          await new Promise((resolve) => setTimeout(resolve, minSplashDurationMs - elapsedMs));
        }

        if (isActive) {
          setIsBootstrapping(false);
          setRoute("home");
        }
      }
    };

    void bootstrap();

    return () => {
      isActive = false;
    };
  }, [
    ensureFreshLeaderboards,
    hydrate,
    hydrateAppSettings,
    initializeUser,
    seedDemoRelationships,
    setCurrentUserId,
  ]);

  const startRequestedGame = (request: StartGameRequest) => {
    void (async () => {
      await startGame(request);
      setRoute("game");
    })();
  };

  const activeRoute = route === "splash" || isBootstrapping ? "splash" : route;

  return (
    <>
      <RouteScreen
        route={activeRoute}
        gameSettingsReturnRoute={gameSettingsReturnRoute}
        setRoute={setRoute}
        setGameSettingsReturnRoute={setGameSettingsReturnRoute}
        resetPuzzle={resetPuzzle}
        startRequestedGame={startRequestedGame}
      />
      <StatusBar style={palette.isDark ? "light" : "dark"} />
    </>
  );
}
