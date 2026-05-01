import { create } from "zustand";
import { nanoid } from "nanoid/non-secure";

import { inferPuzzleModeFromId } from "../domain/account/stats";
import type { PendingScoreEntry } from "../domain/account/types";
import type { ClientAttempt } from "../domain/attempt/types";
import {
  buildAutoNotes as buildSystemAutoNotes,
  findValidNakedSingles,
} from "../domain/puzzle/logicalSolver";
import { parsePuzzleCode } from "../domain/puzzle/puzzleCode";
import { samplePuzzle } from "../domain/puzzle/samplePuzzle";
import { tutorialPrefillGrid, tutorialPuzzle } from "../domain/puzzle/tutorialPuzzle";
import type {
  PuzzleDifficulty,
  PuzzleDefinition,
  PuzzleAttemptMetrics,
  PuzzleCellPosition,
  ScoreReceipt,
  HintExplanation,
} from "../domain/puzzle/types";
import { getCageForCell, isMoveValid, validateCompletedBoard } from "../domain/puzzle/validator";
import { buildScoreReceipt } from "../domain/scoring/score";
import { useGameSettingsStore } from "./gameSettingsStore";
import {
  clearSession,
  loadPendingAttempts,
  loadPendingScores,
  loadSession,
  savePendingAttempts,
  savePendingScores,
  saveSession,
} from "../data/cache/sessionCache";
import { loadSyncMeta } from "../data/cache/syncMetaCache";
import { generatePuzzle, getDailyPuzzle } from "../data/repositories/puzzleRepository";
import { syncAttempt, waitForRetryWindow } from "../data/sync/attemptSyncService";
import { syncScore } from "../data/sync/scoreSyncService";
import { attemptDocId, scoreDocId } from "../data/firebase/contracts";
import { solveForHint } from "../domain/puzzle/hintEngine";
import { reportError } from "../data/observability/errorReporter";
import { useUserStore } from "./userStore";
import { useUserStatsStore } from "./userStatsStore";

type SyncStatus = "synced" | "pending" | "failed";

type StartGameConfig =
  | { mode: "daily" }
  | { mode: "custom"; size: number; difficulty: PuzzleDifficulty }
  | { mode: "code"; code: string }
  | { mode: "tutorial" };

const AUTO_SOLVE_START_DELAY_MS = 90;
const AUTO_SOLVE_HIGHLIGHT_DELAY_MS = 280;
const AUTO_SOLVE_STEP_DELAY_MS = 180;

interface UndoSnapshot {
  grid: number[][];
  notes: number[][][];
  excludedNotes: number[][][];
  struckNotes: number[][][];
  aidsUsed: number;
  mistakes: number;
  resetsUsed: number;
}

function createEmptyNotes(size: number): number[][][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => [] as number[]));
}

function cloneNotesGrid(notes: number[][][]): number[][][] {
  return notes.map((row) => row.map((cellNotes) => [...cellNotes]));
}

function toUniqueSorted(values: number[]): number[] {
  return [...new Set(values)].sort((left, right) => left - right);
}

function buildAutoNotes(puzzle: PuzzleDefinition, grid: number[][]): number[][][] {
  return buildSystemAutoNotes(puzzle, grid);
}

interface PuzzleStoreState {
  currentUserId: string;
  puzzle: PuzzleDefinition;
  grid: number[][];
  notes: number[][][];
  excludedNotes: number[][][];
  systemNotes: number[][][];
  struckNotes: number[][][];
  elapsedSeconds: number;
  hintsUsed: number;
  aidsUsed: number;
  mistakes: number;
  resetsUsed: number;
  recoveriesUsed: number;
  isTutorial: boolean;
  isRunning: boolean;
  isComplete: boolean;
  hasInProgressGame: boolean;
  gameSessionId: string;
  isHydrating: boolean;
  isNoteMode: boolean;
  isStrikeMode: boolean;
  syncStatus: SyncStatus;
  isSyncingGameData: boolean;
  lastSyncedAt: number | null;
  lastSyncError: string | null;
  pendingAttempts: ClientAttempt[];
  pendingScores: PendingScoreEntry[];
  lastReceipt: ScoreReceipt | null;
  undoStack: UndoSnapshot[];
  isRecovering: boolean;
  recoveringCell: PuzzleCellPosition | null;
  recoveryQueue: PuzzleCellPosition[];
  isAutoSolving: boolean;
  autoSolvingCell: PuzzleCellPosition | null;
  autoSolvingCageId: string | null;
  activeExplanation: HintExplanation | null;
  highlightedCells: Record<string, string>;
  hapticPulse: number;
  setCurrentUserId: (userId: string) => void;
  hydrate: () => Promise<void>;
  startGame: (config: StartGameConfig) => Promise<void>;
  cycleCell: (row: number, col: number) => void;
  setCellValue: (row: number, col: number, value: number) => void;
  clearCell: (row: number, col: number) => void;
  toggleCellNote: (row: number, col: number, value: number) => void;
  toggleCellStruckNote: (row: number, col: number, value: number) => void;
  setNoteMode: (enabled: boolean) => void;
  setStrikeMode: (enabled: boolean) => void;
  toggleNoteMode: () => void;
  toggleStrikeMode: () => void;
  undo: () => void;
  tick: () => void;
  recordHint: () => void;
  showExplanation: (explanation: HintExplanation) => void;
  recordAid: () => void;
  submit: () => boolean;
  syncPendingGameData: () => Promise<void>;
  syncPendingAttempts: () => Promise<void>;
  reset: () => void;
  recoverBoard: () => void;
  processRecovery: () => void;
  processAutoSolve: () => void;
  dismissExplanation: () => void;
  setHighlightedCells: (cells: Record<string, string>) => void;
  flashCells: (cells: PuzzleCellPosition[], color: string, revertColor?: string) => void;
}

function createEmptyGrid(size: number): number[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
}

function cloneGrid(grid: number[][]): number[][] {
  return grid.map((row) => [...row]);
}

function buildMetrics(state: PuzzleStoreState): PuzzleAttemptMetrics {
  return {
    elapsedSeconds: state.elapsedSeconds,
    hintsUsed: state.hintsUsed,
    aidsUsed: state.aidsUsed,
    mistakes: state.mistakes,
    resetsUsed: state.resetsUsed,
    recoveriesUsed: state.recoveriesUsed,
  };
}

function isSquareGrid(grid: number[][] | undefined, size: number): grid is number[][] {
  return Array.isArray(grid) && grid.length === size && grid.every((row) => row.length === size);
}

function isNotesGrid(notes: number[][][] | undefined, size: number): notes is number[][][] {
  return (
    Array.isArray(notes) &&
    notes.length === size &&
    notes.every(
      (row) =>
        Array.isArray(row) && row.length === size && row.every((cell) => Array.isArray(cell)),
    )
  );
}

function persistSessionState(state: PuzzleStoreState): void {
  void saveSession({
    puzzle: state.puzzle,
    grid: state.grid,
    notes: state.notes,
    excludedNotes: state.excludedNotes,
    struckNotes: state.struckNotes,
    elapsedSeconds: state.elapsedSeconds,
    hintsUsed: state.hintsUsed,
    aidsUsed: state.aidsUsed,
    mistakes: state.mistakes,
    resetsUsed: state.resetsUsed,
    recoveriesUsed: state.recoveriesUsed,
  });
}

function buildUndoSnapshot(state: PuzzleStoreState): UndoSnapshot {
  return {
    grid: cloneGrid(state.grid),
    notes: cloneNotesGrid(state.notes),
    excludedNotes: cloneNotesGrid(state.excludedNotes),
    struckNotes: cloneNotesGrid(state.struckNotes),
    aidsUsed: state.aidsUsed,
    mistakes: state.mistakes,
    resetsUsed: state.resetsUsed,
  };
}

function pushUndoSnapshot(state: PuzzleStoreState): UndoSnapshot[] {
  const nextStack = [...state.undoStack, buildUndoSnapshot(state)];
  if (nextStack.length > 120) {
    nextStack.shift();
  }
  return nextStack;
}

interface SyncQueueResult<T> {
  nextPending: T[];
  syncedCount: number;
}

async function syncAttemptQueue(
  attempts: ClientAttempt[],
): Promise<SyncQueueResult<ClientAttempt>> {
  const nextPending: ClientAttempt[] = [];
  let syncedCount = 0;

  for (const attempt of attempts) {
    if (attempt.retryCount > 0) {
      await waitForRetryWindow(attempt.retryCount);
    }

    const result = await syncAttempt(attempt);

    if (result.success) {
      syncedCount += 1;
      continue;
    }

    nextPending.push({
      ...attempt,
      retryCount: result.nextRetryCount,
      syncStatus: "failed",
    });
  }

  return { nextPending, syncedCount };
}

async function syncScoreQueue(
  scores: PendingScoreEntry[],
): Promise<SyncQueueResult<PendingScoreEntry>> {
  const nextPending: PendingScoreEntry[] = [];
  let syncedCount = 0;

  for (const score of scores) {
    if (score.retryCount > 0) {
      await waitForRetryWindow(score.retryCount);
    }

    const result = await syncScore(score);

    if (result.success) {
      syncedCount += 1;
      continue;
    }

    nextPending.push({
      ...score,
      retryCount: result.nextRetryCount,
      syncStatus: "failed",
    });
  }

  return { nextPending, syncedCount };
}

export const usePuzzleStore = create<PuzzleStoreState>((set, get) => ({
  currentUserId: "local-anonymous",
  puzzle: samplePuzzle,
  grid: createEmptyGrid(samplePuzzle.size),
  notes: createEmptyNotes(samplePuzzle.size),
  excludedNotes: createEmptyNotes(samplePuzzle.size),
  systemNotes: createEmptyNotes(samplePuzzle.size),
  struckNotes: createEmptyNotes(samplePuzzle.size),
  elapsedSeconds: 0,
  hintsUsed: 0,
  aidsUsed: 0,
  mistakes: 0,
  resetsUsed: 0,
  recoveriesUsed: 0,
  isTutorial: false,
  isRunning: true,
  isComplete: false,
  hasInProgressGame: false,
  gameSessionId: nanoid(10),
  isHydrating: false,
  syncStatus: "synced",
  isSyncingGameData: false,
  lastSyncedAt: null,
  lastSyncError: null,
  pendingAttempts: [],
  pendingScores: [],
  lastReceipt: null,

  isNoteMode: false,
  isStrikeMode: false,

  undoStack: [],

  isRecovering: false,
  recoveringCell: null,
  recoveryQueue: [],

  isAutoSolving: false,
  autoSolvingCell: null,
  autoSolvingCageId: null,

  activeExplanation: null,
  highlightedCells: {},
  hapticPulse: 0,

  setCurrentUserId: (userId) => {
    set({ currentUserId: userId });
  },

  hydrate: async () => {
    set({ isHydrating: true });

    const [puzzle, savedSession, pendingAttempts, pendingScores, syncMeta] = await Promise.all([
      getDailyPuzzle(),
      loadSession(),
      loadPendingAttempts(),
      loadPendingScores(),
      loadSyncMeta(),
    ]);

    const restoredPuzzle = savedSession?.puzzle ?? puzzle;
    const isTutorial = restoredPuzzle.id === tutorialPuzzle.id;
    const hydratedGrid = isSquareGrid(savedSession?.grid, restoredPuzzle.size)
      ? savedSession.grid
      : createEmptyGrid(restoredPuzzle.size);
    const restoredNotes = isNotesGrid(savedSession?.notes, restoredPuzzle.size)
      ? cloneNotesGrid(savedSession.notes)
      : createEmptyNotes(restoredPuzzle.size);

    const restoredExcludedNotes = isNotesGrid(savedSession?.excludedNotes, restoredPuzzle.size)
      ? cloneNotesGrid(savedSession.excludedNotes)
      : createEmptyNotes(restoredPuzzle.size);

    const systemNotes = buildAutoNotes(restoredPuzzle, hydratedGrid);

    const restoredStruckNotes = isNotesGrid(savedSession?.struckNotes, restoredPuzzle.size)
      ? cloneNotesGrid(savedSession.struckNotes)
      : createEmptyNotes(restoredPuzzle.size);

    set({
      puzzle: restoredPuzzle,
      grid: hydratedGrid,
      notes: restoredNotes,
      excludedNotes: restoredExcludedNotes,
      systemNotes,
      struckNotes: restoredStruckNotes,
      elapsedSeconds: savedSession?.elapsedSeconds ?? 0,
      hintsUsed: savedSession?.hintsUsed ?? 0,
      aidsUsed: savedSession?.aidsUsed ?? 0,
      mistakes: savedSession?.mistakes ?? 0,
      resetsUsed: savedSession?.resetsUsed ?? 0,
      recoveriesUsed: savedSession?.recoveriesUsed ?? 0,
      isTutorial,
      isNoteMode: false,
      isStrikeMode: false,
      hasInProgressGame: savedSession != null,
      gameSessionId: nanoid(10),
      pendingAttempts,
      pendingScores,
      syncStatus: pendingAttempts.length > 0 || pendingScores.length > 0 ? "pending" : "synced",
      lastSyncedAt: syncMeta?.lastSyncedAt ?? null,
      undoStack: [],
      isHydrating: false,
    });

    if (pendingAttempts.length > 0 || pendingScores.length > 0) {
      void get().syncPendingGameData();
    }
  },

  startGame: async (config) => {
    let nextPuzzle: PuzzleDefinition;

    if (config.mode === "tutorial") {
      nextPuzzle = tutorialPuzzle;
    } else if (config.mode === "daily") {
      nextPuzzle = await getDailyPuzzle();
    } else if (config.mode === "custom") {
      nextPuzzle = generatePuzzle(config.size, config.difficulty);
    } else {
      const parsedCode = parsePuzzleCode(config.code);
      if (!parsedCode) {
        throw new Error("Invalid puzzle code.");
      }

      nextPuzzle =
        parsedCode.mode === "daily"
          ? generatePuzzle(parsedCode.size, parsedCode.difficulty, parsedCode.dailyDate)
          : generatePuzzle(
              parsedCode.size,
              parsedCode.difficulty,
              parsedCode.dailyDate,
              parsedCode.seed,
            );
    }

    const isTutorial = config.mode === "tutorial";
    const baseGrid = isTutorial ? cloneGrid(tutorialPrefillGrid) : createEmptyGrid(nextPuzzle.size);
    const nextSystemNotes = buildAutoNotes(nextPuzzle, baseGrid);

    set({
      puzzle: nextPuzzle,
      grid: baseGrid,
      notes: createEmptyNotes(nextPuzzle.size),
      excludedNotes: createEmptyNotes(nextPuzzle.size),
      systemNotes: nextSystemNotes,
      struckNotes: createEmptyNotes(nextPuzzle.size),
      elapsedSeconds: 0,
      hintsUsed: 0,
      aidsUsed: 0,
      mistakes: 0,
      resetsUsed: 0,
      recoveriesUsed: 0,
      isTutorial,
      isRunning: true,
      isComplete: false,
      hasInProgressGame: true,
      gameSessionId: nanoid(10),
      isNoteMode: false,
      isStrikeMode: false,
      lastReceipt: null,
      undoStack: [],
    });

    persistSessionState(get());
  },

  cycleCell: (row, col) => {
    const state = get();

    if (state.isComplete) {
      return;
    }

    const currentValue = state.grid[row][col];
    const nextValue = currentValue >= state.puzzle.size ? 0 : currentValue + 1;
    get().setCellValue(row, col, nextValue);
  },

  setCellValue: (row, col, value) => {
    const state = get();

    if (state.isComplete || state.isRecovering || state.isAutoSolving) {
      return;
    }

    if (value === 0) {
      const undoStack = pushUndoSnapshot(state);
      const updatedGrid = cloneGrid(state.grid);
      updatedGrid[row][col] = 0;
      const systemNotes = buildAutoNotes(state.puzzle, updatedGrid);
      const notes = cloneNotesGrid(state.notes);
      const excludedNotes = cloneNotesGrid(state.excludedNotes);
      notes[row][col] = [];
      excludedNotes[row][col] = [];
      set({ grid: updatedGrid, notes, excludedNotes, systemNotes, undoStack });
      persistSessionState(get());
      return;
    }

    if (value < 1 || value > state.puzzle.size) {
      return;
    }

    // Always allow mistake, but increment count if invalid
    const isValid = isMoveValid(state.puzzle, state.grid, row, col, value);
    const undoStack = pushUndoSnapshot(state);

    // Check if the user is manually filling a correct value
    const isCorrectPlacement = value === state.puzzle.solution[row][col];
    let wasNakedSingle = false;
    const autoSolveEnabled = useGameSettingsStore.getState().autoSolveBehavior;
    if (autoSolveEnabled && isCorrectPlacement) {
      // Simulate it being empty so replacing a bad guess still triggers a naked single match!
      const tempGrid = cloneGrid(state.grid);
      tempGrid[row][col] = 0;
      const priorSingles = findValidNakedSingles(state.puzzle, tempGrid);
      wasNakedSingle = priorSingles.some(
        (ns) => ns.row === row && ns.col === col && ns.value === value,
      );
    }

    const updatedGrid = cloneGrid(state.grid);
    updatedGrid[row][col] = value;
    const notes = cloneNotesGrid(state.notes);
    const excludedNotes = cloneNotesGrid(state.excludedNotes);
    notes[row][col] = [];
    excludedNotes[row][col] = [];

    const systemNotes = buildAutoNotes(state.puzzle, updatedGrid);

    set({
      grid: updatedGrid,
      notes,
      excludedNotes,
      systemNotes,
      undoStack,
      mistakes: isValid ? state.mistakes : state.mistakes + 1,
    });
    persistSessionState(get());

    if (autoSolveEnabled && wasNakedSingle) {
      const cage = getCageForCell(state.puzzle, row, col);
      if (cage) {
        set({ isAutoSolving: true, autoSolvingCageId: cage.id });
        setTimeout(() => get().processAutoSolve(), AUTO_SOLVE_START_DELAY_MS);
      }
    }
  },

  clearCell: (row, col) => {
    get().setCellValue(row, col, 0);
  },

  toggleCellNote: (row, col, value) => {
    const state = get();

    if (
      state.isComplete ||
      state.isRecovering ||
      state.isAutoSolving ||
      value < 1 ||
      value > state.puzzle.size ||
      state.grid[row][col] > 0
    ) {
      return;
    }

    const undoStack = pushUndoSnapshot(state);
    const notes = cloneNotesGrid(state.notes);
    const excludedNotes = cloneNotesGrid(state.excludedNotes);
    const struckNotes = cloneNotesGrid(state.struckNotes);

    const autoNotesEnabled = useGameSettingsStore.getState().autoNoteBehavior;
    const hasManual = notes[row][col].includes(value);
    const isSystem = state.systemNotes[row][col].includes(value);
    const isExcluded = excludedNotes[row][col].includes(value);
    const isVisuallyPresent = autoNotesEnabled ? hasManual || (isSystem && !isExcluded) : hasManual;

    if (isVisuallyPresent) {
      if (hasManual) {
        notes[row][col] = notes[row][col].filter((note) => note !== value);
      }
      if (isSystem && autoNotesEnabled) {
        excludedNotes[row][col] = toUniqueSorted([...excludedNotes[row][col], value]);
      }
      struckNotes[row][col] = struckNotes[row][col].filter((note) => note !== value);
    } else {
      notes[row][col] = toUniqueSorted([...notes[row][col], value]);
      if (isExcluded) {
        excludedNotes[row][col] = excludedNotes[row][col].filter((note) => note !== value);
      }
    }

    set({ notes, excludedNotes, struckNotes, undoStack });
    persistSessionState(get());
  },

  toggleCellStruckNote: (row, col, value) => {
    const state = get();

    if (
      state.isComplete ||
      state.isRecovering ||
      state.isAutoSolving ||
      value < 1 ||
      value > state.puzzle.size ||
      state.grid[row][col] > 0
    ) {
      return;
    }

    const undoStack = pushUndoSnapshot(state);
    const notes = cloneNotesGrid(state.notes);
    const excludedNotes = cloneNotesGrid(state.excludedNotes);
    const struckNotes = cloneNotesGrid(state.struckNotes);

    const autoNotesEnabled = useGameSettingsStore.getState().autoNoteBehavior;
    const hasManual = notes[row][col].includes(value);
    const isSystem = state.systemNotes[row][col].includes(value);
    const isExcluded = excludedNotes[row][col].includes(value);
    const isVisuallyPresent = autoNotesEnabled ? hasManual || (isSystem && !isExcluded) : hasManual;

    if (!isVisuallyPresent) {
      notes[row][col] = toUniqueSorted([...notes[row][col], value]);
      if (isExcluded) {
        excludedNotes[row][col] = excludedNotes[row][col].filter((note) => note !== value);
      }
    }

    if (struckNotes[row][col].includes(value)) {
      struckNotes[row][col] = struckNotes[row][col].filter((note) => note !== value);
    } else {
      struckNotes[row][col] = toUniqueSorted([...struckNotes[row][col], value]);
    }

    set({ notes, excludedNotes, struckNotes, undoStack });
    persistSessionState(get());
  },

  setNoteMode: (enabled) => {
    set({ isNoteMode: enabled });
  },

  setStrikeMode: (enabled) => {
    set({ isStrikeMode: enabled });
  },

  toggleNoteMode: () => {
    const state = get();
    set({ isNoteMode: !state.isNoteMode });
  },

  toggleStrikeMode: () => {
    const state = get();
    set({ isStrikeMode: !state.isStrikeMode });
  },

  undo: () => {
    const state = get();
    const previous = state.undoStack.at(-1);

    if (!previous) {
      return;
    }

    const undoStack = state.undoStack.slice(0, -1);

    set({
      grid: previous.grid,
      notes: previous.notes,
      excludedNotes: previous.excludedNotes,
      systemNotes: buildAutoNotes(state.puzzle, previous.grid),
      struckNotes: previous.struckNotes,
      aidsUsed: previous.aidsUsed,
      mistakes: previous.mistakes,
      resetsUsed: previous.resetsUsed,
      undoStack,
    });

    persistSessionState(get());
  },

  tick: () => {
    const state = get();

    if (!state.isRunning || state.isComplete) {
      return;
    }

    set({ elapsedSeconds: state.elapsedSeconds + 1 });
    if ((state.elapsedSeconds + 1) % 30 === 0) {
      persistSessionState(get());
    }
  },

  recordHint: () => {
    const state = get();
    if (state.isComplete || state.isRecovering || state.activeExplanation) {
      return;
    }

    const explanation = solveForHint(state.puzzle, state.grid);
    set({ activeExplanation: explanation });

    // Increment hints used if it's a real hint (not recovery suggestion)
    if (explanation.value !== undefined) {
      set({ hintsUsed: state.hintsUsed + 1 });
    }
  },

  showExplanation: (explanation) => {
    const state = get();
    if (state.isComplete || state.isRecovering) {
      return;
    }
    set({ activeExplanation: explanation });
  },

  recordAid: () => {
    const state = get();

    if (state.isComplete) {
      return;
    }

    const undoStack = pushUndoSnapshot(state);
    set({ aidsUsed: state.aidsUsed + 1, undoStack });
    persistSessionState(get());
  },

  submit: () => {
    const state = get();

    if (state.isComplete) {
      return true;
    }

    const solved = validateCompletedBoard(state.puzzle, state.grid);

    if (!solved) {
      set({ mistakes: state.mistakes + 1 });
      persistSessionState(get());
      return false;
    }

    if (state.isTutorial) {
      set({
        isComplete: true,
        isRunning: false,
        hasInProgressGame: false,
        lastReceipt: null,
      });
      void clearSession();
      return true;
    }

    const receipt = buildScoreReceipt(
      state.puzzle.id,
      state.puzzle.difficulty,
      state.puzzle.size,
      buildMetrics(state),
    );
    const completedAt = Date.now();
    const mode = inferPuzzleModeFromId(state.puzzle.id);

    const attempt: ClientAttempt = {
      id: nanoid(10),
      idempotencyKey: attemptDocId(state.currentUserId, state.puzzle.id),
      userId: state.currentUserId,
      puzzleId: state.puzzle.id,
      dailyDate: state.puzzle.dailyDate,
      score: receipt.totalScore,
      finalGrid: state.grid,
      metrics: buildMetrics(state),
      submittedAt: completedAt,
      syncStatus: "pending",
      retryCount: 0,
    };
    const user = useUserStore.getState().user;
    const scoreDisplayName =
      user?.username?.trim() || user?.displayName?.trim() || "Anonymous Solver";
    const scoreEntry: PendingScoreEntry | null =
      user && !user.isAnonymous
        ? {
            id: nanoid(10),
            idempotencyKey: scoreDocId(user.id, state.puzzle.id),
            userId: user.id,
            displayName: scoreDisplayName,
            puzzleId: state.puzzle.id,
            dailyDate: state.puzzle.dailyDate,
            size: state.puzzle.size,
            difficulty: state.puzzle.difficulty,
            mode,
            score: receipt.totalScore,
            elapsedSeconds: state.elapsedSeconds,
            mistakes: state.mistakes,
            hintsUsed: state.hintsUsed,
            aidsUsed: state.aidsUsed,
            resetsUsed: state.resetsUsed,
            recoveriesUsed: state.recoveriesUsed,
            completedAt,
            syncStatus: "pending",
            retryCount: 0,
          }
        : null;

    const alreadyQueued = state.pendingAttempts.some(
      (queued) => queued.idempotencyKey === attempt.idempotencyKey,
    );
    const nextPendingAttempts = alreadyQueued
      ? state.pendingAttempts
      : [...state.pendingAttempts, attempt];
    const nextPendingScores = scoreEntry
      ? [
          ...state.pendingScores.filter(
            (queuedScore) => queuedScore.idempotencyKey !== scoreEntry.idempotencyKey,
          ),
          scoreEntry,
        ]
      : state.pendingScores;

    set({
      isComplete: true,
      isRunning: false,
      hasInProgressGame: false,
      lastReceipt: receipt,
      pendingAttempts: nextPendingAttempts,
      pendingScores: nextPendingScores,
      syncStatus:
        nextPendingAttempts.length > 0 || nextPendingScores.length > 0 ? "pending" : "synced",
      lastSyncError: null,
    });
    void clearSession();

    void useUserStatsStore.getState().recordCompletedResult(state.currentUserId, {
      puzzleId: state.puzzle.id,
      dailyDate: state.puzzle.dailyDate,
      size: state.puzzle.size,
      difficulty: state.puzzle.difficulty,
      mode,
      score: receipt.totalScore,
      elapsedSeconds: state.elapsedSeconds,
      mistakes: state.mistakes,
      hintsUsed: state.hintsUsed,
      aidsUsed: state.aidsUsed,
      resetsUsed: state.resetsUsed,
      recoveriesUsed: state.recoveriesUsed,
      completedAt,
    });

    void Promise.all([
      savePendingAttempts(nextPendingAttempts),
      savePendingScores(nextPendingScores),
    ]);
    void get().syncPendingGameData();

    return true;
  },

  syncPendingGameData: async () => {
    const { pendingAttempts, pendingScores, isSyncingGameData } = get();

    if (isSyncingGameData) {
      return;
    }

    if (pendingAttempts.length === 0 && pendingScores.length === 0) {
      set({ syncStatus: "synced", isSyncingGameData: false, lastSyncError: null });
      return;
    }

    set({ syncStatus: "pending", isSyncingGameData: true, lastSyncError: null });

    try {
      const attemptResult = await syncAttemptQueue(pendingAttempts);
      const scoreResult = await syncScoreQueue(pendingScores);
      const nextPendingAttempts = attemptResult.nextPending;
      const nextPendingScores = scoreResult.nextPending;
      const syncedCount = attemptResult.syncedCount + scoreResult.syncedCount;

      const syncedAt = syncedCount > 0 ? Date.now() : get().lastSyncedAt;
      const hasPendingFailures = nextPendingAttempts.length > 0 || nextPendingScores.length > 0;

      set({
        pendingAttempts: nextPendingAttempts,
        pendingScores: nextPendingScores,
        syncStatus: hasPendingFailures ? "failed" : "synced",
        isSyncingGameData: false,
        lastSyncedAt: syncedAt,
        lastSyncError: hasPendingFailures
          ? "Some scores or attempts could not be synced yet. Will retry."
          : null,
      });

      await Promise.all([
        savePendingAttempts(nextPendingAttempts),
        savePendingScores(nextPendingScores),
      ]);
      const { saveSyncMeta: saveMeta } = await import("../data/cache/syncMetaCache");
      await saveMeta({ lastSyncedAt: syncedAt });
    } catch (error) {
      reportError(error, { stage: "sync-pending-game-data" });
      set({
        isSyncingGameData: false,
        syncStatus: "failed",
        lastSyncError: "Background sync paused for now. Local progress is still saved.",
      });
    }
  },

  syncPendingAttempts: async () => {
    await get().syncPendingGameData();
  },

  reset: () => {
    const state = get();
    const puzzle = state.puzzle;
    const undoStack = pushUndoSnapshot(state);
    const grid = state.isTutorial ? cloneGrid(tutorialPrefillGrid) : createEmptyGrid(puzzle.size);
    const systemNotes = buildAutoNotes(puzzle, grid);

    set({
      grid,
      notes: createEmptyNotes(puzzle.size),
      excludedNotes: createEmptyNotes(puzzle.size),
      systemNotes,
      struckNotes: createEmptyNotes(puzzle.size),
      elapsedSeconds: 0,
      hintsUsed: 0,
      aidsUsed: 0,
      mistakes: 0,
      resetsUsed: state.resetsUsed + 1,
      recoveriesUsed: 0,
      activeExplanation: null,
      highlightedCells: {},
      isRunning: true,
      isComplete: false,
      hasInProgressGame: true,
      isNoteMode: false,
      isStrikeMode: false,
      lastReceipt: null,
      undoStack,
      isAutoSolving: false,
      autoSolvingCell: null,
    });
    persistSessionState(get());
  },

  recoverBoard: () => {
    const state = get();
    if (state.isComplete || state.isRecovering) return;

    const { puzzle, grid } = state;
    const queue: PuzzleCellPosition[] = [];

    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        if (grid[r][c] !== 0 && grid[r][c] !== puzzle.solution[r][c]) {
          queue.push({ row: r, col: c });
        }
      }
    }

    if (queue.length === 0) {
      set({ systemNotes: buildAutoNotes(puzzle, grid) });
      return;
    }

    const undoStack = pushUndoSnapshot(state);

    set({
      isRecovering: true,
      recoveryQueue: queue,
      recoveriesUsed: state.recoveriesUsed + 1,
      undoStack,
    });
    setTimeout(() => get().processRecovery(), 150);
  },

  processRecovery: () => {
    const state = get();
    if (!state.isRecovering) return;

    const nextQueue = [...state.recoveryQueue];
    const cell = nextQueue.shift();

    if (!cell) {
      const puzzle = state.puzzle;
      set({
        isRecovering: false,
        recoveringCell: null,
        recoveryQueue: [],
        notes: createEmptyNotes(puzzle.size),
        excludedNotes: createEmptyNotes(puzzle.size),
        struckNotes: createEmptyNotes(puzzle.size),
        systemNotes: buildAutoNotes(puzzle, state.grid),
      });
      persistSessionState(get());
      return;
    }

    // Phase 1: Highlight the cell (triggers faster zoom-in animation)
    set({
      recoveringCell: cell,
      recoveryQueue: nextQueue,
      hapticPulse: state.hapticPulse + 1,
    });

    // Phase 2: After zoom-in, clear the value
    setTimeout(() => {
      const currentState = get();
      const nextGrid = cloneGrid(currentState.grid);
      nextGrid[cell.row][cell.col] = 0;

      const nextNotes = cloneNotesGrid(currentState.notes);
      nextNotes[cell.row][cell.col] = [];

      const nextExcluded = cloneNotesGrid(currentState.excludedNotes);
      nextExcluded[cell.row][cell.col] = [];

      set({
        grid: nextGrid,
        notes: nextNotes,
        excludedNotes: nextExcluded,
        hapticPulse: currentState.hapticPulse + 1,
      });

      // Phase 3: Wait a bit more before moving to next cell
      setTimeout(() => get().processRecovery(), 300);
    }, 400);
  },

  processAutoSolve: () => {
    const state = get();
    if (!state.isAutoSolving) return;

    let currentSingles = findValidNakedSingles(state.puzzle, state.grid);

    if (state.autoSolvingCageId) {
      const targetCage = state.puzzle.cages.find((c) => c.id === state.autoSolvingCageId);
      if (targetCage) {
        const allowedCells = new Set(targetCage.cells.map((c) => `${c.row}:${c.col}`));
        currentSingles = currentSingles.filter((s) => allowedCells.has(`${s.row}:${s.col}`));
      }
    }

    if (currentSingles.length === 0) {
      set({ isAutoSolving: false, autoSolvingCell: null, autoSolvingCageId: null });
      persistSessionState(get());
      return;
    }

    const cell = currentSingles[0];

    // Phase 1: Highlight the cell (triggers zoom-in animation using recoveringCell style)
    set({ autoSolvingCell: cell, hapticPulse: state.hapticPulse + 1 });

    // Phase 2: After zoom-in, set the value
    setTimeout(() => {
      const currentState = get();
      if (!currentState.isAutoSolving) return;

      const nextGrid = cloneGrid(currentState.grid);
      nextGrid[cell.row][cell.col] = cell.value;

      const nextNotes = cloneNotesGrid(currentState.notes);
      nextNotes[cell.row][cell.col] = [];

      const nextExcluded = cloneNotesGrid(currentState.excludedNotes);
      nextExcluded[cell.row][cell.col] = [];

      set({
        grid: nextGrid,
        notes: nextNotes,
        excludedNotes: nextExcluded,
        systemNotes: buildAutoNotes(currentState.puzzle, nextGrid),
        hapticPulse: currentState.hapticPulse + 1,
      });

      // Phase 3: Wait a bit more before finding the next single
      setTimeout(() => get().processAutoSolve(), AUTO_SOLVE_STEP_DELAY_MS);
    }, AUTO_SOLVE_HIGHLIGHT_DELAY_MS);
  },

  dismissExplanation: () => {
    set({ activeExplanation: null, highlightedCells: {} });
  },

  setHighlightedCells: (cells) => {
    set({ highlightedCells: cells });
  },

  flashCells: (cells, color, revertColor) => {
    const nextHighlighted = { ...get().highlightedCells };
    for (const cell of cells) {
      nextHighlighted[`${cell.row}:${cell.col}`] = color;
    }
    set({ highlightedCells: nextHighlighted });

    setTimeout(() => {
      const current = { ...get().highlightedCells };
      for (const cell of cells) {
        const key = `${cell.row}:${cell.col}`;
        if (revertColor) {
          current[key] = revertColor;
        } else {
          delete current[key];
        }
      }
      set({ highlightedCells: current });
    }, 1000);
  },
}));
