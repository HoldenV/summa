import { StyleSheet, Text, View } from "react-native";

import { useAppSettingsStore } from "../../state/appSettingsStore";
import { usePuzzleStore } from "../../state/puzzleStore";
import { AppButton, SectionCard } from "./AppPrimitives";
import type { ThemePalette } from "../theme/themePalette";

interface SettingsSyncPanelProps {
  palette: ThemePalette;
}

function formatLastSync(lastSyncedAt: number | null): string {
  if (!lastSyncedAt) {
    return "Never";
  }

  return new Date(lastSyncedAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function SettingsSyncPanel({ palette }: Readonly<SettingsSyncPanelProps>) {
  const syncStatus = usePuzzleStore((state) => state.syncStatus);
  const lastAttemptSyncedAt = usePuzzleStore((state) => state.lastSyncedAt);
  const syncPendingAttempts = usePuzzleStore((state) => state.syncPendingAttempts);

  const lastSettingsSyncedAt = useAppSettingsStore((state) => state.lastSettingsSyncedAt);
  const isSyncingSettings = useAppSettingsStore((state) => state.isSyncingSettings);
  const syncSettingsToCloud = useAppSettingsStore((state) => state.syncSettingsToCloud);

  const latestSyncedAt =
    Math.max(lastAttemptSyncedAt ?? 0, lastSettingsSyncedAt ?? 0) > 0
      ? Math.max(lastAttemptSyncedAt ?? 0, lastSettingsSyncedAt ?? 0)
      : null;

  const isSyncing = isSyncingSettings || syncStatus === "pending";

  const runSync = () => {
    if (isSyncing) {
      return;
    }

    void (async () => {
      await Promise.all([syncPendingAttempts(), syncSettingsToCloud()]);
    })();
  };

  return (
    <SectionCard title="Sync" subtitle="Manual sync for settings and attempts" palette={palette}>
      <View style={styles.infoRow}>
        <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Last Synced</Text>
        <Text style={[styles.infoValue, { color: palette.textPrimary }]}>
          {formatLastSync(latestSyncedAt)}
        </Text>
      </View>

      <View style={styles.buttonRow}>
        <AppButton
          label={isSyncing ? "Syncing..." : "Sync Now"}
          onPress={runSync}
          palette={palette}
          disabled={isSyncing}
        />
      </View>
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.9,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  buttonRow: {
    minHeight: 56,
  },
});
