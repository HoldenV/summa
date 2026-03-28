import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";

import type { KenKenDifficulty } from "./src/domain/kenken/types";
import { useAppSettingsStore } from "./src/state/appSettingsStore";
import { useGameSettingsStore } from "./src/state/gameSettingsStore";
import { useFriendStore } from "./src/state/friendStore";
import { reportError } from "./src/data/observability/errorReporter";
import { usePuzzleStore } from "./src/state/puzzleStore";
import { useUserStore } from "./src/state/userStore";
import { AccountSetupScreen } from "./src/ui/screens/AccountSetupScreen";
import { FriendsScreen } from "./src/ui/screens/FriendsScreen";
import { GameScreen } from "./src/ui/screens/GameScreen";
import { GameSettingsScreen } from "./src/ui/screens/GameSettingsScreen";
import { GlobalSettingsScreen } from "./src/ui/screens/GlobalSettingsScreen";
import { HomeScreen } from "./src/ui/screens/HomeScreen";
import { LeaderboardScreen } from "./src/ui/screens/LeaderboardScreen";
import { GameReceiptScreen } from "./src/ui/screens/PostGameScreen";
import { SplashScreen } from "./src/ui/screens/SplashScreen";
import { AccountScreen } from "./src/ui/screens/AccountScreen";
import { LoginScreen } from "./src/ui/screens/LoginScreen";
import { useThemePalette } from "./src/ui/theme/themePalette";

type StartGameRequest =
  | { mode: "daily" }
  | { mode: "custom"; size: number; difficulty: KenKenDifficulty };

type RouteName =
  | "splash"
  | "home"
  | "login"
  | "account-setup"
  | "global-settings"
  | "account"
  | "game"
  | "game-settings"
  | "game-receipt"
  | "friends"
  | "leaderboard";

interface RouteScreenProps {
  route: RouteName;
  gameSettingsReturnRoute: "home" | "game";
  setRoute: (route: RouteName) => void;
  setGameSettingsReturnRoute: (route: "home" | "game") => void;
  resetPuzzle: () => void;
  startRequestedGame: (request: StartGameRequest) => void;
  resumeGame: () => void;
}

function RouteScreen({
  route,
  gameSettingsReturnRoute,
  setRoute,
  setGameSettingsReturnRoute,
  resetPuzzle,
  startRequestedGame,
  resumeGame,
}: Readonly<RouteScreenProps>) {
  switch (route) {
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
      return <AccountSetupScreen onComplete={() => setRoute("home")} />;
    case "global-settings":
      return <GlobalSettingsScreen onBack={() => setRoute("home")} />;
    case "account":
      return <AccountScreen onBack={() => setRoute("home")} onSignOut={() => setRoute("login")} />;
    case "friends":
      return <FriendsScreen onBack={() => setRoute("home")} />;
    case "leaderboard":
      return <LeaderboardScreen onBack={() => setRoute("home")} />;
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
          onCompleted={() => setRoute("game-receipt")}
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
  const hydrateGameSettings = useGameSettingsStore((state) => state.hydrate);
  const setCurrentUserId = usePuzzleStore((state) => state.setCurrentUserId);
  const hydrate = usePuzzleStore((state) => state.hydrate);
  const startGame = usePuzzleStore((state) => state.startGame);
  const syncFriends = useFriendStore((state) => state.syncFriends);
  const resetPuzzle = usePuzzleStore((state) => state.reset);

  const palette = useThemePalette();

  useEffect(() => {
    let isActive = true;

    const bootstrap = async () => {
      const bootStartedAt = Date.now();
      const minSplashDurationMs = 1200;

      try {
        await hydrateAppSettings();
        await hydrateGameSettings();
        await initializeUser();
        const user = useUserStore.getState().user;
        if (user) {
          setCurrentUserId(user.id);
          if (!user.isAnonymous && syncFriends) {
            await syncFriends(user.id);
          }
        }

        await hydrate();
      } catch (error) {
        if (error && (error as Error).stack)
          console.error("BOOTSTRAP ERROR FULL STACK:", (error as Error).stack);
        else console.error("BOOTSTRAP ERROR:", error);
        reportError(error, { stage: "app-bootstrap" });
      } finally {
        const elapsedMs = Date.now() - bootStartedAt;
        if (elapsedMs < minSplashDurationMs) {
          await new Promise((resolve) => setTimeout(resolve, minSplashDurationMs - elapsedMs));
        }

        if (isActive) {
          setIsBootstrapping(false);
          const user = useUserStore.getState().user;
          const needsUsername = useUserStore.getState().needsUsername;

          if (!user) {
            setRoute("login");
          } else if (needsUsername) {
            setRoute("account-setup");
          } else {
            setRoute("home");
          }
        }
      }
    };

    void bootstrap();

    return () => {
      isActive = false;
    };
  }, [
    hydrate,
    hydrateAppSettings,
    hydrateGameSettings,
    initializeUser,
    syncFriends,
    setCurrentUserId,
  ]);

  const startRequestedGame = (request: StartGameRequest) => {
    void (async () => {
      await startGame(request);
      setRoute("game");
    })();
  };

  const resumeGame = () => {
    setRoute("game");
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
        resumeGame={resumeGame}
      />
      <StatusBar style={palette.isDark ? "light" : "dark"} />
    </>
  );
}
