export type PuzzleOperator = "+" | "-" | "*" | "/" | "=";

export type PuzzleDifficulty = "Easy" | "Medium" | "Hard" | "Expert" | "Insane";

export interface PuzzleCellPosition {
  row: number;
  col: number;
}

export interface PuzzleCage {
  id: string;
  target: number;
  operator: PuzzleOperator;
  cells: PuzzleCellPosition[];
}

export interface PuzzleDefinition {
  id: string;
  dailyDate: string;
  size: number;
  difficulty: PuzzleDifficulty;
  cages: PuzzleCage[];
  solution: number[][];
}

export interface PuzzleAttemptMetrics {
  elapsedSeconds: number;
  hintsUsed: number;
  aidsUsed: number;
  mistakes: number;
  resetsUsed?: number;
}

export interface ScoreBreakdown {
  baseScore: number;
  timeBonus: number;
  timePenalty: number;
  hintPenalty: number;
  aidPenalty: number;
  mistakePenalty: number;
  resetPenalty: number;
  total: number;
}

export interface ScoreReceipt {
  puzzleId: string;
  difficulty: PuzzleDifficulty;
  elapsedSeconds: number;
  hintsUsed: number;
  aidsUsed: number;
  mistakes: number;
  resetsUsed?: number;
  breakdown: ScoreBreakdown;
  totalScore: number;
}
