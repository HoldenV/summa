export type KenKenOperator = "+" | "-" | "*" | "/" | "=";

export type KenKenDifficulty = "Easy" | "Medium" | "Hard" | "Expert" | "Insane";

export interface KenKenCellPosition {
  row: number;
  col: number;
}

export interface KenKenCage {
  id: string;
  target: number;
  operator: KenKenOperator;
  cells: KenKenCellPosition[];
}

export interface KenKenPuzzleDefinition {
  id: string;
  dailyDate: string;
  size: number;
  difficulty: KenKenDifficulty;
  cages: KenKenCage[];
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
  difficulty: KenKenDifficulty;
  elapsedSeconds: number;
  hintsUsed: number;
  aidsUsed: number;
  mistakes: number;
  resetsUsed?: number;
  breakdown: ScoreBreakdown;
  totalScore: number;
}
