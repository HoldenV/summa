import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { reportError } from "../data/observability/errorReporter";
import { useAppSettingsStore } from "../state/appSettingsStore";
import { usePuzzleStore } from "../state/puzzleStore";
import { useThemePalette } from "../ui/theme/themePalette";
import { AppRouteScreen } from "./AppRouteScreen";
import type { GameSettingsReturnRoute, StartGameRequest } from "./types";
import { useAppBootstrap } from "./useAppBootstrap";

export default function SummaApp() {
  const [gameSettingsReturnRoute, setGameSettingsReturnRoute] =
    useState<GameSettingsReturnRoute>("home");

  const { route, isBootstrapping, setRoute } = useAppBootstrap();

  const resetPuzzle = usePuzzleStore((state) => state.reset);
  const startGame = usePuzzleStore((state) => state.startGame);

  const palette = useThemePalette();

  const startRequestedGame = (request: StartGameRequest) => {
    setRoute("loading");
    const loadingStartedAt = Date.now();

    startGame(request)
      .then(async () => {
        const isDeveloper = useAppSettingsStore.getState().isDeveloper;
        const minLoadingMs = isDeveloper ? 1000 : 0;
        const elapsed = Date.now() - loadingStartedAt;
        if (elapsed < minLoadingMs) {
          await new Promise((resolve) => setTimeout(resolve, minLoadingMs - elapsed));
        }
        setRoute(request.mode === "tutorial" ? "tutorial" : "game");
      })
      .catch((error) => {
        reportError(error, { stage: "start-requested-game", mode: request.mode });
        setRoute("home");
      });
  };

  const resumeGame = () => {
    const isTutorial = usePuzzleStore.getState().isTutorial;
    setRoute(isTutorial ? "tutorial" : "game");
  };

  const activeRoute = route === "splash" || isBootstrapping ? "splash" : route;

  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: palette.background }}>
      <AppRouteScreen
        route={activeRoute}
        gameSettingsReturnRoute={gameSettingsReturnRoute}
        setRoute={setRoute}
        setGameSettingsReturnRoute={setGameSettingsReturnRoute}
        resetPuzzle={resetPuzzle}
        startRequestedGame={startRequestedGame}
        resumeGame={resumeGame}
      />
      <StatusBar style={palette.isDark ? "light" : "dark"} />
    </SafeAreaProvider>
  );
}
