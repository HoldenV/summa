import { create } from "zustand";
import { nanoid } from "nanoid/non-secure";

import type { ClientAttempt } from "../domain/attempt/types";
import { samplePuzzle } from "../domain/puzzle/samplePuzzle";
import type {
  PuzzleDifficulty,
  PuzzleDefinition,
  PuzzleAttemptMetrics,
  PuzzleCellPosition,
  ScoreReceipt,
  HintExplanation,
} from "../domain/puzzle/types";
import { isMoveValid, validateCompletedBoard } from "../domain/puzzle/validator";
import { buildScoreReceipt } from "../domain/scoring/score";
import { useGameSettingsStore } from "./gameSettingsStore";
import {
  clearSession,
  loadPendingAttempts,
  loadSession,
  savePendingAttempts,
  saveSession,
} from "../data/cache/sessionCache";
import { loadSyncMeta } from "../data/cache/syncMetaCache";
import { generatePuzzle, getDailyPuzzle } from "../data/repositories/puzzleRepository";
import { syncAttempt, waitForRetryWindow } from "../data/sync/attemptSyncService";
import { attemptDocId } from "../data/firebase/contracts";
import { submitScore } from "../data/firebase/scoreRepository";
import { triggerTapHaptic } from "../ui/feedback/haptics";
import { solveForHint } from "../domain/puzzle/hintEngine";
import { useUserStore } from "./userStore";

type SyncStatus = "synced" | "pending" | "failed";

type StartGameConfig =
  | { mode: "daily" }
  | { mode: "custom"; size: number; difficulty: PuzzleDifficulty };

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
  const notes = createEmptyNotes(puzzle.size);

  for (let row = 0; row < puzzle.size; row += 1) {
    for (let col = 0; col < puzzle.size; col += 1) {
      if (grid[row][col] > 0) {
        continue;
      }

      const candidates: number[] = [];
      for (let value = 1; value <= puzzle.size; value += 1) {
        if (isMoveValid(puzzle, grid, row, col, value)) {
          candidates.push(value);
        }
      }

      notes[row][col] = candidates;
    }
  }

  return notes;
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
  isRunning: boolean;
  isComplete: boolean;
  hasInProgressGame: boolean;
  isHydrating: boolean;
  isNoteMode: boolean;
  isStrikeMode: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: number | null;
  lastSyncError: string | null;
  pendingAttempts: ClientAttempt[];
  lastReceipt: ScoreReceipt | null;
  undoStack: UndoSnapshot[];
  isRecovering: boolean;
  recoveringCell: PuzzleCellPosition | null;
  recoveryQueue: PuzzleCellPosition[];
  activeExplanation: HintExplanation | null;
  highlightedCells: Record<string, string>;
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
  recordAid: () => void;
  submit: () => boolean;
  syncPendingAttempts: () => Promise<void>;
  reset: () => void;
  recoverBoard: () => void;
  processRecovery: () => void;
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
  isRunning: true,
  isComplete: false,
  hasInProgressGame: false,
  isHydrating: false,
  isNoteMode: false,
  isStrikeMode: false,
  syncStatus: "synced",
  lastSyncedAt: null,
  lastSyncError: null,
  pendingAttempts: [],
  lastReceipt: null,
  undoStack: [],
  isRecovering: false,
  recoveringCell: null,
  recoveryQueue: [],
  activeExplanation: null,
  highlightedCells: {},

  setCurrentUserId: (userId) => {
    set({ currentUserId: userId });
  },

  hydrate: async () => {
    set({ isHydrating: true });

    const [puzzle, savedSession, pendingAttempts, syncMeta] = await Promise.all([
      getDailyPuzzle(),
      loadSession(),
      loadPendingAttempts(),
      loadSyncMeta(),
    ]);

    const restoredPuzzle = savedSession?.puzzle ?? puzzle;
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
      isNoteMode: false,
      isStrikeMode: false,
      hasInProgressGame: savedSession != null,
      pendingAttempts,
      syncStatus: pendingAttempts.length > 0 ? "pending" : "synced",
      lastSyncedAt: syncMeta?.lastSyncedAt ?? null,
      undoStack: [],
      isHydrating: false,
    });

    if (pendingAttempts.length > 0) {
      void get().syncPendingAttempts();
    }
  },

  startGame: async (config) => {
    const nextPuzzle =
      config.mode === "daily"
        ? await getDailyPuzzle()
        : generatePuzzle(config.size, config.difficulty);

    set({
      puzzle: nextPuzzle,
      grid: createEmptyGrid(nextPuzzle.size),
      notes: createEmptyNotes(nextPuzzle.size),
      excludedNotes: createEmptyNotes(nextPuzzle.size),
      systemNotes: buildAutoNotes(nextPuzzle, createEmptyGrid(nextPuzzle.size)),
      struckNotes: createEmptyNotes(nextPuzzle.size),
      elapsedSeconds: 0,
      hintsUsed: 0,
      aidsUsed: 0,
      mistakes: 0,
      resetsUsed: 0,
      recoveriesUsed: 0,
      isRunning: true,
      isComplete: false,
      hasInProgressGame: true,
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

    if (state.isComplete || state.isRecovering) {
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
    const updatedGrid = cloneGrid(state.grid);
    updatedGrid[row][col] = value;
    const systemNotes = buildAutoNotes(state.puzzle, updatedGrid);
    const notes = cloneNotesGrid(state.notes);
    const excludedNotes = cloneNotesGrid(state.excludedNotes);
    notes[row][col] = [];
    excludedNotes[row][col] = [];

    set({
      grid: updatedGrid,
      notes,
      excludedNotes,
      systemNotes,
      undoStack,
      mistakes: isValid ? state.mistakes : state.mistakes + 1,
    });
    persistSessionState(get());
  },

  clearCell: (row, col) => {
    get().setCellValue(row, col, 0);
  },

  toggleCellNote: (row, col, value) => {
    const state = get();

    if (state.isComplete || value < 1 || value > state.puzzle.size || state.grid[row][col] > 0) {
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

    if (state.isComplete || value < 1 || value > state.puzzle.size || state.grid[row][col] > 0) {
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
    if (explanation.technique !== "RecoverBoard") {
      set({ hintsUsed: state.hintsUsed + 1 });
    }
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

    const receipt = buildScoreReceipt(
      state.puzzle.id,
      state.puzzle.difficulty,
      buildMetrics(state),
    );

    const attempt: ClientAttempt = {
      id: nanoid(10),
      idempotencyKey: attemptDocId(state.currentUserId, state.puzzle.id),
      userId: state.currentUserId,
      puzzleId: state.puzzle.id,
      dailyDate: state.puzzle.dailyDate,
      score: receipt.totalScore,
      finalGrid: state.grid,
      metrics: buildMetrics(state),
      submittedAt: Date.now(),
      syncStatus: "pending",
      retryCount: 0,
    };

    const alreadyQueued = state.pendingAttempts.some(
      (queued) => queued.idempotencyKey === attempt.idempotencyKey,
    );

    if (alreadyQueued) {
      set({
        isComplete: true,
        isRunning: false,
        hasInProgressGame: false,
        lastReceipt: receipt,
      });
      void clearSession();
      return true;
    }

    const updatedPending = [...state.pendingAttempts, attempt];

    set({
      isComplete: true,
      isRunning: false,
      hasInProgressGame: false,
      lastReceipt: receipt,
      pendingAttempts: updatedPending,
      syncStatus: "pending",
      lastSyncError: null,
    });
    void clearSession();

    // Submit score to Firestore leaderboard
    const user = useUserStore.getState().user;
    if (user && !user.isAnonymous) {
      void submitScore({
        userId: user.id,
        displayName: user.username ?? user.displayName,
        puzzleId: state.puzzle.id,
        dailyDate: state.puzzle.dailyDate,
        size: state.puzzle.size,
        difficulty: state.puzzle.difficulty,
        score: receipt.totalScore,
        elapsedSeconds: state.elapsedSeconds,
        mistakes: state.mistakes,
        hintsUsed: state.hintsUsed,
        aidsUsed: state.aidsUsed,
        resetsUsed: state.resetsUsed,
        recoveriesUsed: state.recoveriesUsed,
        completedAt: Date.now(),
      });
    }

    void savePendingAttempts(updatedPending);
    void get().syncPendingAttempts();

    return true;
  },

  syncPendingAttempts: async () => {
    const { pendingAttempts } = get();

    if (pendingAttempts.length === 0) {
      set({ syncStatus: "synced", lastSyncError: null });
      return;
    }

    set({ syncStatus: "pending", lastSyncError: null });

    const nextPending: ClientAttempt[] = [];
    let syncedCount = 0;

    for (const attempt of pendingAttempts) {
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

    const syncedAt = syncedCount > 0 ? Date.now() : get().lastSyncedAt;

    set({
      pendingAttempts: nextPending,
      syncStatus: nextPending.length === 0 ? "synced" : "failed",
      lastSyncedAt: syncedAt,
      lastSyncError:
        nextPending.length === 0 ? null : "Some attempts could not be synced yet. Will retry.",
    });

    await savePendingAttempts(nextPending);
    const { saveSyncMeta: saveMeta } = await import("../data/cache/syncMetaCache");
    await saveMeta({ lastSyncedAt: syncedAt });
  },

  reset: () => {
    const state = get();
    const puzzle = state.puzzle;
    const undoStack = pushUndoSnapshot(state);
    const grid = createEmptyGrid(puzzle.size);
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
      isRunning: true,
      isComplete: false,
      hasInProgressGame: true,
      isNoteMode: false,
      isStrikeMode: false,
      lastReceipt: null,
      undoStack,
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

    // Phase 1: Highlight the cell (triggers faster 250ms zoom-in animation)
    triggerTapHaptic();
    set({ recoveringCell: cell, recoveryQueue: nextQueue });

    // Phase 2: After zoom-in, clear the value
    setTimeout(() => {
      const currentState = get();
      const nextGrid = cloneGrid(currentState.grid);
      nextGrid[cell.row][cell.col] = 0;

      const nextNotes = cloneNotesGrid(currentState.notes);
      nextNotes[cell.row][cell.col] = [];

      const nextExcluded = cloneNotesGrid(currentState.excludedNotes);
      nextExcluded[cell.row][cell.col] = [];

      triggerTapHaptic();
      set({
        grid: nextGrid,
        notes: nextNotes,
        excludedNotes: nextExcluded,
      });

      // Phase 3: Wait a bit more before moving to next cell
      setTimeout(() => get().processRecovery(), 150);
    }, 250);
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
