import type {
  PuzzleDifficulty,
  PuzzleAttemptMetrics,
  ScoreBreakdown,
  ScoreReceipt,
} from "../puzzle/types";

const BASE_SCORE_BY_DIFFICULTY: Record<PuzzleDifficulty, number> = {
  Easy: 500,
  Medium: 1500,
  Hard: 3000,
  Expert: 5000,
  Insane: 7500,
};

const SCORE_SIZE_MULTIPLIER_BY_SIZE: Record<number, number> = {
  3: 0.8,
  4: 1,
  5: 1.25,
  6: 1.5,
};
const THROUGHPUT_BONUS_CURVE = 0.24;
const MAX_THROUGHPUT_BONUS_RATIO = 0.8;

function getScoreSizeMultiplier(size: number): number {
  if (size in SCORE_SIZE_MULTIPLIER_BY_SIZE) {
    return SCORE_SIZE_MULTIPLIER_BY_SIZE[size];
  }

  if (size < 4) {
    return 0.8;
  }

  return 1 + (size - 4) * 0.25;
}

function getThroughputTimeBonus(elapsedSeconds: number, baseScore: number, size: number): number {
  const solvedCells = size * size;
  const safeElapsedSeconds = Math.max(elapsedSeconds, 1);
  const cellsPerSecond = solvedCells / safeElapsedSeconds;
  const throughputBonusRatio = Math.min(
    MAX_THROUGHPUT_BONUS_RATIO,
    Math.sqrt(cellsPerSecond) * THROUGHPUT_BONUS_CURVE,
  );

  return Math.round(baseScore * throughputBonusRatio);
}

function calculateScore(
  metrics: PuzzleAttemptMetrics,
  difficulty: PuzzleDifficulty,
  size = 4,
): ScoreBreakdown {
  const scoreSizeMultiplier = getScoreSizeMultiplier(size);
  const baseScore = Math.round(BASE_SCORE_BY_DIFFICULTY[difficulty] * scoreSizeMultiplier);
  const timeBonus = getThroughputTimeBonus(metrics.elapsedSeconds, baseScore, size);
  const timePenalty = 0;

  const hintPenalty = Math.round(baseScore * 0.1 * metrics.hintsUsed);
  const aidPenalty = 0;
  const mistakePenalty = 0;
  const resetPenalty = 0;
  const recoveryPenalty = Math.round(baseScore * 0.3 * (metrics.recoveriesUsed ?? 0));
  const cleanRunBonus = 0;

  const total = Math.max(
    0,
    baseScore +
      timeBonus -
      timePenalty -
      cleanRunBonus +
      cleanRunBonus -
      hintPenalty -
      aidPenalty -
      mistakePenalty -
      resetPenalty -
      recoveryPenalty,
  );

  return {
    baseScore,
    timeBonus,
    cleanRunBonus,
    timePenalty,
    hintPenalty,
    aidPenalty,
    mistakePenalty,
    resetPenalty,
    recoveryPenalty,
    total,
  };
}

export function buildScoreReceipt(
  puzzleId: string,
  difficulty: PuzzleDifficulty,
  size: number,
  metrics: PuzzleAttemptMetrics,
): ScoreReceipt {
  const breakdown = calculateScore(metrics, difficulty, size);

  return {
    puzzleId,
    difficulty,
    elapsedSeconds: metrics.elapsedSeconds,
    hintsUsed: metrics.hintsUsed,
    aidsUsed: metrics.aidsUsed,
    mistakes: metrics.mistakes,
    resetsUsed: metrics.resetsUsed ?? 0,
    recoveriesUsed: metrics.recoveriesUsed ?? 0,
    breakdown,
    totalScore: breakdown.total,
  };
}
