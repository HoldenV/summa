import AsyncStorage from "@react-native-async-storage/async-storage";

import { reportError } from "../observability/errorReporter";
import { storageKeys } from "./storageKeys";

interface TutorialGateState {
  seenUserIds: string[];
}

type LegacyTutorialStatus = "none" | "pending" | "complete";

const LEGACY_TUTORIAL_STATUSES = new Set<LegacyTutorialStatus>(["none", "pending", "complete"]);

function createEmptyTutorialGateState(): TutorialGateState {
  return { seenUserIds: [] };
}

function normalizeSeenUserIds(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return [
    ...new Set(
      value.filter((entry): entry is string => typeof entry === "string" && entry.length > 0),
    ),
  ];
}

function parseLegacyTutorialStatus(raw: string | null): LegacyTutorialStatus | null {
  if (raw && LEGACY_TUTORIAL_STATUSES.has(raw as LegacyTutorialStatus)) {
    return raw as LegacyTutorialStatus;
  }

  return null;
}

function parseTutorialGateState(raw: string | null): TutorialGateState {
  if (!raw) {
    return createEmptyTutorialGateState();
  }

  if (parseLegacyTutorialStatus(raw)) {
    return createEmptyTutorialGateState();
  }

  try {
    const parsed = JSON.parse(raw) as { seenUserIds?: unknown };
    return {
      seenUserIds: normalizeSeenUserIds(parsed.seenUserIds),
    };
  } catch (error) {
    reportError(error, { stage: "parse-tutorial-gate-state" });
    return createEmptyTutorialGateState();
  }
}

async function loadRawTutorialGate(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(storageKeys.tutorialStatus);
  } catch (error) {
    reportError(error, { stage: "load-tutorial-gate" });
    return null;
  }
}

async function saveTutorialGateState(state: TutorialGateState): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKeys.tutorialStatus, JSON.stringify(state));
  } catch (error) {
    reportError(error, { stage: "save-tutorial-gate" });
  }
}

function addSeenUserId(state: TutorialGateState, userId: string): TutorialGateState {
  if (state.seenUserIds.includes(userId)) {
    return state;
  }

  return {
    seenUserIds: [...state.seenUserIds, userId],
  };
}

export async function hasSeenTutorial(userId: string): Promise<boolean> {
  if (!userId) {
    return false;
  }

  const raw = await loadRawTutorialGate();
  const state = parseTutorialGateState(raw);
  return state.seenUserIds.includes(userId);
}

export async function markTutorialSeen(userId: string): Promise<void> {
  if (!userId) {
    return;
  }

  const raw = await loadRawTutorialGate();
  const currentState = parseTutorialGateState(raw);
  const nextState = addSeenUserId(currentState, userId);

  if (nextState === currentState && !parseLegacyTutorialStatus(raw)) {
    return;
  }

  await saveTutorialGateState(nextState);
}

export async function migrateLegacyTutorialStatus(userId: string): Promise<void> {
  if (!userId) {
    return;
  }

  const raw = await loadRawTutorialGate();
  const legacyStatus = parseLegacyTutorialStatus(raw);

  if (legacyStatus === null || legacyStatus === "none") {
    return;
  }

  const currentState = parseTutorialGateState(raw);
  const nextState = addSeenUserId(currentState, userId);
  await saveTutorialGateState(nextState);
}
