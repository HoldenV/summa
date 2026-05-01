import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { appSettingsDefaults, useAppSettingsStore } from "../../state/appSettingsStore";
import { gameSettingsDefaults, useGameSettingsStore } from "../../state/gameSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { themeDefaults, type AccentName, useThemeStore } from "../../state/themeStore";
import {
  AppCheckbox,
  AppBackButton,
  AppButton,
  AppChip,
  ScreenLayout,
} from "../components/AppPrimitives";
import { useThemePalette } from "../theme/themePalette";

interface GlobalSettingsScreenProps {
  onBack: () => void;
  onRestartTutorial: () => void;
  isActive?: boolean;
}

const accentOptions: ReadonlyArray<{ value: AccentName; label: string }> = [
  { value: "slate", label: "Cobalt" },
  { value: "bone", label: "Bone" },
  { value: "ember", label: "Ember" },
  { value: "verdant", label: "Verdant" },
];

const DEV_TAP_THRESHOLD = 10;
const DEV_TAP_WINDOW_MS = 5000;
const DEV_TAP_HINT_START = 5;

function formatLastSync(lastSyncedAt: number | null): string {
  if (!lastSyncedAt) {
    return "No successful sync yet";
  }

  const syncedAt = new Date(lastSyncedAt);
  const isToday = syncedAt.toDateString() === new Date().toDateString();

  return syncedAt.toLocaleString([], {
    month: isToday ? undefined : "short",
    day: isToday ? undefined : "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function GlobalSettingsScreen({
  onBack,
  onRestartTutorial,
}: Readonly<GlobalSettingsScreenProps>) {
  const palette = useThemePalette();
  const [showResetConfirmation, setShowResetConfirmation] = useState(false);
  const [showRestartConfirmation, setShowRestartConfirmation] = useState(false);

  const accent = useThemeStore((state) => state.accent);
  const setAccent = useThemeStore((state) => state.setAccent);
  const isDark = useThemeStore((state) => state.isDark);
  const setIsDark = useThemeStore((state) => state.setIsDark);

  const hapticsEnabled = useAppSettingsStore((state) => state.hapticsEnabled);
  const hasPendingSettingsSync = useAppSettingsStore((state) => state.hasPendingSettingsSync);
  const lastSettingsSyncedAt = useAppSettingsStore((state) => state.lastSettingsSyncedAt);
  const setHapticsEnabled = useAppSettingsStore((state) => state.setHapticsEnabled);
  const animationsDisabled = useAppSettingsStore((state) => state.animationsDisabled);
  const setAnimationsDisabled = useAppSettingsStore((state) => state.setAnimationsDisabled);
  const persistCurrentSettings = useAppSettingsStore((state) => state.persistCurrentSettings);
  const resetToDefaults = useAppSettingsStore((state) => state.resetToDefaults);
  const isDeveloper = useAppSettingsStore((state) => state.isDeveloper);
  const setDeveloper = useAppSettingsStore((state) => state.setDeveloper);
  const resetGameSettingsToDefaults = useGameSettingsStore((state) => state.resetToDefaults);
  const autoNoteBehavior = useGameSettingsStore((state) => state.autoNoteBehavior);
  const autoSolveBehavior = useGameSettingsStore((state) => state.autoSolveBehavior);
  const disableHighlighting = useGameSettingsStore((state) => state.disableHighlighting);
  const zenMode = useGameSettingsStore((state) => state.zenMode);
  const pendingAttemptsCount = usePuzzleStore((state) => state.pendingAttempts.length);
  const pendingScoresCount = usePuzzleStore((state) => state.pendingScores.length);
  const lastGameDataSyncedAt = usePuzzleStore((state) => state.lastSyncedAt);

  // Developer mode tap tracking
  const darkTapTimestamps = useRef<number[]>([]);
  const [devHintRemaining, setDevHintRemaining] = useState<number | null>(null);
  const devResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearDevProgress = useCallback(() => {
    darkTapTimestamps.current = [];
    setDevHintRemaining(null);
    if (devResetTimer.current) {
      clearTimeout(devResetTimer.current);
      devResetTimer.current = null;
    }
  }, []);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (devResetTimer.current) {
        clearTimeout(devResetTimer.current);
      }
    };
  }, []);

  const hasNonDefaultSettings =
    accent !== themeDefaults.accent ||
    isDark !== themeDefaults.isDark ||
    hapticsEnabled !== appSettingsDefaults.hapticsEnabled ||
    animationsDisabled !== appSettingsDefaults.animationsDisabled ||
    autoNoteBehavior !== gameSettingsDefaults.autoNoteBehavior ||
    autoSolveBehavior !== gameSettingsDefaults.autoSolveBehavior ||
    disableHighlighting !== gameSettingsDefaults.disableHighlighting ||
    zenMode !== gameSettingsDefaults.zenMode ||
    isDeveloper;

  const onTitlePress = () => {
    if (isDeveloper) return;

    const now = Date.now();
    const cutoff = now - DEV_TAP_WINDOW_MS;
    // Keep only taps within the window
    darkTapTimestamps.current = darkTapTimestamps.current.filter((t) => t > cutoff);
    darkTapTimestamps.current.push(now);

    const count = darkTapTimestamps.current.length;

    // Reset the 5-second inactivity timer on every tap
    if (devResetTimer.current) {
      clearTimeout(devResetTimer.current);
    }
    devResetTimer.current = setTimeout(() => {
      clearDevProgress();
    }, DEV_TAP_WINDOW_MS);

    if (count >= DEV_TAP_THRESHOLD) {
      setDeveloper(true);
      clearDevProgress();
    } else if (count >= DEV_TAP_HINT_START) {
      setDevHintRemaining(DEV_TAP_THRESHOLD - count);
    } else {
      setDevHintRemaining(null);
    }
  };

  const onAccentChange = (nextAccent: AccentName) => {
    setShowResetConfirmation(false);
    setShowRestartConfirmation(false);
    setAccent(nextAccent);
    persistCurrentSettings().catch(() => undefined);
  };

  const onDarkModeChange = (dark: boolean) => {
    setShowResetConfirmation(false);
    setShowRestartConfirmation(false);
    setIsDark(dark);
    persistCurrentSettings().catch(() => undefined);
  };

  const handleResetPress = () => {
    if (!showResetConfirmation) {
      setShowResetConfirmation(true);
      setShowRestartConfirmation(false);
      return;
    }

    setShowResetConfirmation(false);
    (async () => {
      await resetToDefaults();
      // `resetGameSettingsToDefaults` is synchronous; do not await a non-Promise
      resetGameSettingsToDefaults();
    })().catch(() => undefined);
  };

  const handleRestartPress = () => {
    if (!showRestartConfirmation) {
      setShowRestartConfirmation(true);
      setShowResetConfirmation(false);
      return;
    }

    setShowRestartConfirmation(false);
    onRestartTutorial();
  };

  const handleBack = () => {
    clearDevProgress();
    onBack();
  };

  const showDeveloperHint = typeof devHintRemaining === "number";
  const latestSyncedAt =
    Math.max(lastGameDataSyncedAt ?? 0, lastSettingsSyncedAt ?? 0) > 0
      ? Math.max(lastGameDataSyncedAt ?? 0, lastSettingsSyncedAt ?? 0)
      : null;
  const hasPendingSyncWork =
    hasPendingSettingsSync || pendingAttemptsCount > 0 || pendingScoresCount > 0;

  return (
    <ScreenLayout palette={palette} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={onTitlePress}>
          <Text style={[styles.title, { color: palette.accentSecondaryStrong }]}>Settings</Text>
        </Pressable>
        {showDeveloperHint ? (
          <Text style={[styles.devHint, { color: palette.textSecondary, marginTop: 8 }]}>
            {devHintRemaining} more {devHintRemaining === 1 ? "press" : "presses"} to become a
            developer
          </Text>
        ) : null}
        {isDeveloper ? (
          <Text style={[styles.syncHint, { color: palette.textSecondary }]}>
            Last successful sync {formatLastSync(latestSyncedAt)}
            {hasPendingSyncWork ? " • local changes still waiting" : ""}
          </Text>
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>Theme</Text>
        <View style={styles.optionRow}>
          {accentOptions.map((option) => (
            <AppChip
              key={option.value}
              label={option.label}
              palette={palette}
              active={accent === option.value}
              onPress={() => onAccentChange(option.value)}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>Behavior</Text>
        <View style={styles.settingRow}>
          <AppCheckbox
            label="Enable Night Mode"
            checked={isDark}
            onToggle={() => onDarkModeChange(!isDark)}
            palette={palette}
          />
        </View>

        <View style={styles.settingRow}>
          <AppCheckbox
            label="Enable Haptics"
            checked={hapticsEnabled}
            onToggle={() => {
              setShowResetConfirmation(false);
              setShowRestartConfirmation(false);
              setHapticsEnabled(!hapticsEnabled).catch(() => undefined);
            }}
            palette={palette}
          />
        </View>

        <View style={styles.settingRow}>
          <AppCheckbox
            label="Enable Animations"
            checked={!animationsDisabled}
            onToggle={() => {
              setShowResetConfirmation(false);
              setShowRestartConfirmation(false);
              setAnimationsDisabled(!animationsDisabled).catch(() => undefined);
            }}
            palette={palette}
          />
        </View>
      </View>

      {hasNonDefaultSettings || isDeveloper ? (
        <View style={styles.actionRow}>
          {hasNonDefaultSettings ? (
            <AppButton
              label={showResetConfirmation ? "Confirm" : "Reset All Settings"}
              onPress={handleResetPress}
              palette={palette}
              kind={showResetConfirmation ? "danger" : "secondary"}
            />
          ) : null}
          {isDeveloper ? (
            <AppButton
              label={showRestartConfirmation ? "Confirm" : "Restart Tutorial"}
              onPress={handleRestartPress}
              palette={palette}
              kind={showRestartConfirmation ? "danger" : "secondary"}
            />
          ) : null}
        </View>
      ) : null}

      <AppBackButton onPress={handleBack} palette={palette} style={styles.backButton} />
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 14,
    gap: 16,
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  section: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  settingRow: {
    gap: 8,
  },
  devHint: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  syncHint: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  actionRow: {
    minHeight: 56,
    gap: 12,
  },
  backButton: {
    marginTop: "auto",
  },
});
