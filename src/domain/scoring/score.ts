import type {
  PuzzleDifficulty,
  PuzzleAttemptMetrics,
  ScoreBreakdown,
  ScoreReceipt,
} from "../puzzle/types";

const BASE_SCORE_BY_DIFFICULTY: Record<PuzzleDifficulty, number> = {
  Easy: 100,
  Medium: 250,
  Hard: 500,
  Expert: 1000,
  Insane: 1600,
};

const TARGET_SECONDS_BY_DIFFICULTY: Record<PuzzleDifficulty, number> = {
  Easy: 5 * 60,
  Medium: 12 * 60,
  Hard: 25 * 60,
  Expert: 45 * 60,
  Insane: 65 * 60,
};

const SCORE_SIZE_MULTIPLIER_BY_SIZE: Record<number, number> = {
  3: 0.84,
  4: 1,
  5: 1.18,
  6: 1.38,
};

const TIME_SIZE_MULTIPLIER_BY_SIZE: Record<number, number> = {
  3: 0.82,
  4: 1,
  5: 1.24,
  6: 1.52,
};

const MAX_TIME_BONUS_RATIO = 0.45;
const MAX_TIME_PENALTY_RATIO = 0.38;
const CLEAN_RUN_BONUS_RATIO = 0.12;

function getScoreSizeMultiplier(size: number): number {
  if (size in SCORE_SIZE_MULTIPLIER_BY_SIZE) {
    return SCORE_SIZE_MULTIPLIER_BY_SIZE[size];
  }

  if (size < 4) {
    return 0.84;
  }

  return 1 + (size - 4) * 0.2;
}

function getTimeSizeMultiplier(size: number): number {
  if (size in TIME_SIZE_MULTIPLIER_BY_SIZE) {
    return TIME_SIZE_MULTIPLIER_BY_SIZE[size];
  }

  if (size < 4) {
    return 0.82;
  }

  return 1 + (size - 4) * 0.28;
}

export function getTargetSolveSeconds(difficulty: PuzzleDifficulty, size = 4): number {
  return Math.round(TARGET_SECONDS_BY_DIFFICULTY[difficulty] * getTimeSizeMultiplier(size));
}

function getTimeAdjustment(
  elapsedSeconds: number,
  baseScore: number,
  targetSeconds: number,
): { timeBonus: number; timePenalty: number } {
  if (elapsedSeconds <= targetSeconds) {
    const speedFactor = (targetSeconds - elapsedSeconds) / targetSeconds;
    const timeBonus = Math.round(speedFactor * (baseScore * MAX_TIME_BONUS_RATIO));

    return { timeBonus, timePenalty: 0 };
  }

  const overtimeFactor = (elapsedSeconds - targetSeconds) / targetSeconds;
  const timePenalty = Math.round(
    Math.min(
      baseScore * MAX_TIME_PENALTY_RATIO,
      overtimeFactor * (baseScore * MAX_TIME_PENALTY_RATIO),
    ),
  );

  return { timeBonus: 0, timePenalty };
}

export function calculateScore(
  metrics: PuzzleAttemptMetrics,
  difficulty: PuzzleDifficulty,
  size = 4,
): ScoreBreakdown {
  const scoreSizeMultiplier = getScoreSizeMultiplier(size);
  const baseScore = Math.round(BASE_SCORE_BY_DIFFICULTY[difficulty] * scoreSizeMultiplier);
  const targetSeconds = getTargetSolveSeconds(difficulty, size);
  const { timeBonus, timePenalty } = getTimeAdjustment(
    Math.max(metrics.elapsedSeconds, 1),
    baseScore,
    targetSeconds,
  );

  const hintPenalty = Math.round(metrics.hintsUsed * 25 * scoreSizeMultiplier);
  const aidPenalty = Math.round(metrics.aidsUsed * 15 * scoreSizeMultiplier);
  const mistakePenalty = Math.round(metrics.mistakes * 40 * scoreSizeMultiplier);
  const resetPenalty = Math.round((metrics.resetsUsed ?? 0) * 20 * scoreSizeMultiplier);
  const recoveryPenalty = Math.round((metrics.recoveriesUsed ?? 0) * 50 * scoreSizeMultiplier);
  const cleanRunBonus =
    metrics.hintsUsed +
      metrics.aidsUsed +
      metrics.mistakes +
      (metrics.resetsUsed ?? 0) +
      (metrics.recoveriesUsed ?? 0) ===
    0
      ? Math.round(baseScore * CLEAN_RUN_BONUS_RATIO)
      : 0;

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
