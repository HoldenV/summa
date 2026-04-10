import { useEffect, useState } from "react";

import { reportError } from "../data/observability/errorReporter";
import { useAppSettingsStore } from "../state/appSettingsStore";
import { useFriendStore } from "../state/friendStore";
import { useGameSettingsStore } from "../state/gameSettingsStore";
import { usePuzzleStore } from "../state/puzzleStore";
import { useUserStore } from "../state/userStore";
import { useUserStatsStore } from "../state/userStatsStore";
import type { AppRouteName } from "./types";

interface AppBootstrapState {
  route: AppRouteName;
  isBootstrapping: boolean;
  setRoute: (route: AppRouteName) => void;
}

const MIN_SPLASH_DURATION_MS = 500;
const DEV_SPLASH_DURATION_MS = 1000;

export function useAppBootstrap(): AppBootstrapState {
  const [route, setRoute] = useState<AppRouteName>("splash");
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const hydrateAppSettings = useAppSettingsStore((state) => state.hydrate);
  const refreshSettingsFromCloud = useAppSettingsStore((state) => state.refreshFromCloud);
  const hydrateGameSettings = useGameSettingsStore((state) => state.hydrate);
  const syncFriends = useFriendStore((state) => state.syncFriends);
  const setCurrentUserId = usePuzzleStore((state) => state.setCurrentUserId);
  const hydratePuzzle = usePuzzleStore((state) => state.hydrate);
  const initializeUser = useUserStore((state) => state.initializeUser);
  const hydrateUserStats = useUserStatsStore((state) => state.hydrate);
  const refreshUserStatsFromCloud = useUserStatsStore((state) => state.refreshFromCloud);

  useEffect(() => {
    let isActive = true;

    const bootstrap = async () => {
      const bootStartedAt = Date.now();

      try {
        await hydrateAppSettings();
        await hydrateGameSettings();
        await initializeUser();

        const user = useUserStore.getState().user;
        if (user) {
          setCurrentUserId(user.id);
          await hydrateUserStats(user.id);
        } else {
          await hydrateUserStats(null);
        }

        await hydratePuzzle();

        const activeUser = useUserStore.getState().user;
        if (activeUser && !activeUser.isAnonymous) {
          const pendingScores = usePuzzleStore
            .getState()
            .pendingScores.filter((score) => score.userId === activeUser.id);
          await Promise.allSettled([
            syncFriends(activeUser.id),
            refreshSettingsFromCloud(activeUser.id),
            refreshUserStatsFromCloud(activeUser.id, pendingScores),
          ]);
        }
      } catch (error) {
        if (error && (error as Error).stack) {
          console.error("BOOTSTRAP ERROR FULL STACK:", (error as Error).stack);
        } else {
          console.error("BOOTSTRAP ERROR:", error);
        }

        reportError(error, { stage: "app-bootstrap" });
      } finally {
        const isDeveloper = useAppSettingsStore.getState().isDeveloper;
        const minSplashDurationMs = isDeveloper ? DEV_SPLASH_DURATION_MS : MIN_SPLASH_DURATION_MS;
        const elapsedMs = Date.now() - bootStartedAt;
        if (elapsedMs < minSplashDurationMs) {
          await new Promise((resolve) => setTimeout(resolve, minSplashDurationMs - elapsedMs));
        }
      }

      if (!isActive) {
        return;
      }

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
    };

    void bootstrap();

    return () => {
      isActive = false;
    };
  }, [
    hydrateAppSettings,
    hydrateGameSettings,
    hydratePuzzle,
    initializeUser,
    hydrateUserStats,
    refreshSettingsFromCloud,
    refreshUserStatsFromCloud,
    setCurrentUserId,
    syncFriends,
  ]);

  return { route, isBootstrapping, setRoute };
}
