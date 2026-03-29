import AsyncStorage from "@react-native-async-storage/async-storage";

import type { PuzzleDefinition } from "../../domain/puzzle/types";
import { reportError } from "../observability/errorReporter";
import { storageKeys } from "./storageKeys";

export async function saveDailyPuzzle(puzzle: PuzzleDefinition): Promise<void> {
  await AsyncStorage.setItem(storageKeys.dailyPuzzle(puzzle.dailyDate), JSON.stringify(puzzle));
}

export async function loadDailyPuzzle(dailyDate: string): Promise<PuzzleDefinition | null> {
  const raw = await AsyncStorage.getItem(storageKeys.dailyPuzzle(dailyDate));
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as PuzzleDefinition;
  } catch (error) {
    reportError(error, { stage: "load-daily-puzzle", dailyDate });
    await AsyncStorage.removeItem(storageKeys.dailyPuzzle(dailyDate));
    return null;
  }
}
