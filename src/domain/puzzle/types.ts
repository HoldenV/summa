export type PuzzleOperator = "+" | "-" | "*" | "/" | "=";

export type PuzzleDifficulty = "Easy" | "Medium" | "Hard" | "Expert" | "Insane";

export interface PuzzleCellPosition {
  row: number;
  col: number;
}

export interface PuzzleCellTarget {
  row: number;
  col: number;
  value: number;
}

export interface PuzzleCage {
  id: string;
  target: number;
  operator: PuzzleOperator;
  cells: PuzzleCellPosition[];
}

export type HintTechnique =
  | "RecoverBoard"
  | "NakedSingle"
  | "HiddenSingle"
  | "CageConstraint"
  | "CageHiddenSingle"
  | "LogicReview"
  | "Fallback";

export interface HintExplanation {
  technique: HintTechnique;
  title?: string;
  description: string;
  targetCell?: PuzzleCellPosition;
  relevantCells: PuzzleCellPosition[];
  value?: number;
  targets?: PuzzleCellTarget[];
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
  recoveriesUsed?: number;
}

export interface ScoreBreakdown {
  baseScore: number;
  timeBonus: number;
  cleanRunBonus: number;
  timePenalty: number;
  hintPenalty: number;
  aidPenalty: number;
  mistakePenalty: number;
  resetPenalty: number;
  recoveryPenalty: number;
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
  recoveriesUsed?: number;
  breakdown: ScoreBreakdown;
  totalScore: number;
}
