import AsyncStorage from "@react-native-async-storage/async-storage";

import { reportError } from "../observability/errorReporter";
import { storageKeys } from "./storageKeys";

export type TutorialStatus = "none" | "pending" | "complete";

const VALID_STATUSES = new Set<TutorialStatus>(["none", "pending", "complete"]);

function normalizeTutorialStatus(raw: string | null): TutorialStatus {
  if (raw && VALID_STATUSES.has(raw as TutorialStatus)) {
    return raw as TutorialStatus;
  }

  return "none";
}

async function saveTutorialStatus(status: TutorialStatus): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKeys.tutorialStatus, status);
  } catch (error) {
    reportError(error, { stage: "save-tutorial-status" });
  }
}

export async function loadTutorialStatus(): Promise<TutorialStatus> {
  try {
    const raw = await AsyncStorage.getItem(storageKeys.tutorialStatus);
    return normalizeTutorialStatus(raw);
  } catch (error) {
    reportError(error, { stage: "load-tutorial-status" });
    return "none";
  }
}

export async function markTutorialPending(): Promise<void> {
  await saveTutorialStatus("pending");
}

export async function markTutorialComplete(): Promise<void> {
  await saveTutorialStatus("complete");
}
