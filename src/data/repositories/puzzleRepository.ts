import type { PuzzleDefinition } from "../../domain/puzzle/types";
import { generatePuzzle, utcDateKey } from "../../domain/puzzle/puzzleGenerator";
import { loadDailyPuzzle, saveDailyPuzzle } from "../cache/puzzleCache";

export { generatePuzzle } from "../../domain/puzzle/puzzleGenerator";

function puzzlesMatch(left: PuzzleDefinition, right: PuzzleDefinition): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export async function getDailyPuzzle(date = new Date()): Promise<PuzzleDefinition> {
  const dailyDate = utcDateKey(date);
  const generatedDailyPuzzle = generatePuzzle(4, "Medium", dailyDate);
  const cached = await loadDailyPuzzle(dailyDate);

  if (cached && puzzlesMatch(cached, generatedDailyPuzzle)) {
    return cached;
  }

  await saveDailyPuzzle(generatedDailyPuzzle);
  return generatedDailyPuzzle;
}
