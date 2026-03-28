import * as Haptics from "expo-haptics";

import { useAppSettingsStore } from "../../state/appSettingsStore";

function isEnabled(): boolean {
  return useAppSettingsStore.getState().hapticsEnabled;
}

export function triggerTapHaptic(): void {
  if (!isEnabled()) {
    return;
  }

  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
}

export function triggerSuccessHaptic(): void {
  if (!isEnabled()) {
    return;
  }

  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

export function triggerWarningHaptic(): void {
  if (!isEnabled()) {
    return;
  }

  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
}
