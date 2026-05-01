import { useEffect, useState } from "react";

import { loadTutorialStatus, type TutorialStatus } from "../data/cache/tutorialGate";
import { reportError } from "../data/observability/errorReporter";
import { useAppSettingsStore } from "../state/appSettingsStore";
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
const BACKGROUND_SYNC_INTERVAL_MS = 30_000;

export function resolvePostBootstrapRoute(
  currentUser: { isAnonymous: boolean } | null,
  tutorialStatus: TutorialStatus,
): AppRouteName {
  if (tutorialStatus === "pending" && currentUser) {
    return "tutorial";
  }

  if (!currentUser || currentUser.isAnonymous) {
    return "login";
  }

  return "home";
}

export function useAppBootstrap(): AppBootstrapState {
  const [route, setRoute] = useState<AppRouteName>("splash");
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const hydrateAppSettings = useAppSettingsStore((state) => state.hydrate);
  const hasPendingSettingsSync = useAppSettingsStore((state) => state.hasPendingSettingsSync);
  const refreshSettingsFromCloud = useAppSettingsStore((state) => state.refreshFromCloud);
  const syncSettingsToCloud = useAppSettingsStore((state) => state.syncSettingsToCloud);
  const hydrateGameSettings = useGameSettingsStore((state) => state.hydrate);
  const setCurrentUserId = usePuzzleStore((state) => state.setCurrentUserId);
  const hydratePuzzle = usePuzzleStore((state) => state.hydrate);
  const pendingAttemptsCount = usePuzzleStore((state) => state.pendingAttempts.length);
  const pendingScoresCount = usePuzzleStore((state) => state.pendingScores.length);
  const syncPendingGameData = usePuzzleStore((state) => state.syncPendingGameData);
  const initializeUser = useUserStore((state) => state.initializeUser);
  const user = useUserStore((state) => state.user);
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

        const currentUser = useUserStore.getState().user;
        if (currentUser) {
          setCurrentUserId(currentUser.id);
          await hydrateUserStats(currentUser.id);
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

      const currentUser = useUserStore.getState().user;
      const tutorialStatus = await loadTutorialStatus();

      setRoute(resolvePostBootstrapRoute(currentUser, tutorialStatus));
    };

    void bootstrap();

    return () => {
      isActive = false;
    };
  }, [
    hydrateAppSettings,
    hydrateGameSettings,
    hydratePuzzle,
    hydrateUserStats,
    initializeUser,
    refreshSettingsFromCloud,
    refreshUserStatsFromCloud,
    setCurrentUserId,
  ]);

  useEffect(() => {
    const hasPendingGameData = pendingAttemptsCount > 0 || pendingScoresCount > 0;
    const hasSignedInSettingsToSync = Boolean(user && !user.isAnonymous && hasPendingSettingsSync);

    if (!hasPendingGameData && !hasSignedInSettingsToSync) {
      return undefined;
    }

    const runBackgroundSync = () => {
      if (hasPendingGameData && !usePuzzleStore.getState().isSyncingGameData) {
        syncPendingGameData().catch(() => undefined);
      }

      if (hasSignedInSettingsToSync && !useAppSettingsStore.getState().isSyncingSettings) {
        syncSettingsToCloud().catch(() => undefined);
      }
    };

    runBackgroundSync();
    const interval = setInterval(runBackgroundSync, BACKGROUND_SYNC_INTERVAL_MS);

    return () => {
      clearInterval(interval);
    };
  }, [
    hasPendingSettingsSync,
    pendingAttemptsCount,
    pendingScoresCount,
    syncPendingGameData,
    syncSettingsToCloud,
    user,
  ]);

  return { route, isBootstrapping, setRoute };
}
