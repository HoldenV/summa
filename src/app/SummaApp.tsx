import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { reportError } from "../data/observability/errorReporter";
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
    void startGame(request)
      .then(() => {
        setRoute("game");
      })
      .catch((error) => {
        reportError(error, { stage: "start-requested-game", mode: request.mode });
      });
  };

  const resumeGame = () => {
    setRoute("game");
  };

  const activeRoute = route === "splash" || isBootstrapping ? "splash" : route;

  return (
    <SafeAreaProvider>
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
