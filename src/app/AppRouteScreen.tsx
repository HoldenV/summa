import { useUserStore } from "../state/userStore";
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

export function AppRouteScreen({
  route,
  gameSettingsReturnRoute,
  setRoute,
  setGameSettingsReturnRoute,
  resetPuzzle,
  startRequestedGame,
  resumeGame,
}: Readonly<AppRouteScreenProps>) {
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
