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

function getTimeAdjustment(
  elapsedSeconds: number,
  baseScore: number,
  targetSeconds: number,
): { timeBonus: number; timePenalty: number } {
  if (elapsedSeconds <= targetSeconds) {
    const speedFactor = (targetSeconds - elapsedSeconds) / targetSeconds;
    const timeBonus = Math.round(speedFactor * (baseScore * 0.4));

    return { timeBonus, timePenalty: 0 };
  }

  const overtimeFactor = (elapsedSeconds - targetSeconds) / targetSeconds;
  const timePenalty = Math.round(Math.min(baseScore * 0.35, overtimeFactor * (baseScore * 0.35)));

  return { timeBonus: 0, timePenalty };
}

export function calculateScore(
  metrics: PuzzleAttemptMetrics,
  difficulty: PuzzleDifficulty,
): ScoreBreakdown {
  const baseScore = BASE_SCORE_BY_DIFFICULTY[difficulty];
  const targetSeconds = TARGET_SECONDS_BY_DIFFICULTY[difficulty];
  const { timeBonus, timePenalty } = getTimeAdjustment(
    Math.max(metrics.elapsedSeconds, 1),
    baseScore,
    targetSeconds,
  );

  const hintPenalty = metrics.hintsUsed * 25;
  const aidPenalty = metrics.aidsUsed * 15;
  const mistakePenalty = metrics.mistakes * 40;
  const resetPenalty = (metrics.resetsUsed ?? 0) * 20;
  const recoveryPenalty = (metrics.recoveriesUsed ?? 0) * 50;

  const total = Math.max(
    0,
    baseScore +
      timeBonus -
      timePenalty -
      hintPenalty -
      aidPenalty -
      mistakePenalty -
      resetPenalty -
      recoveryPenalty,
  );

  return {
    baseScore,
    timeBonus,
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
  metrics: PuzzleAttemptMetrics,
): ScoreReceipt {
  const breakdown = calculateScore(metrics, difficulty);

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
