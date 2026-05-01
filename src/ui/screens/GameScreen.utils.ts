import type { HintExplanation } from "../../domain/puzzle/types";

export function toCellKey(row: number, col: number): string {
  return `${row}:${col}`;
}

function addHintHighlight(
  highlightedValuesByCell: Map<string, Set<number>>,
  row: number,
  col: number,
  value: number,
): void {
  const key = toCellKey(row, col);
  const current = highlightedValuesByCell.get(key) ?? new Set<number>();
  current.add(value);
  highlightedValuesByCell.set(key, current);
}

function addRelevantCellHintHighlights(
  explanation: HintExplanation,
  grid: number[][],
  addHighlight: (row: number, col: number) => void,
): void {
  for (const cell of explanation.relevantCells) {
    if (grid[cell.row]?.[cell.col] === 0) {
      addHighlight(cell.row, cell.col);
    }
  }

  if (explanation.targetCell) {
    addHighlight(explanation.targetCell.row, explanation.targetCell.col);
  }
}

function isCageTechnique(technique: HintExplanation["technique"]): boolean {
  return technique === "CageConstraint" || technique === "CageHiddenSingle";
}

function addCageBlockerHintHighlights(
  explanation: HintExplanation,
  grid: number[][],
  puzzleSize: number,
  value: number,
  addHighlight: (row: number, col: number) => void,
): void {
  if (!isCageTechnique(explanation.technique)) {
    return;
  }

  for (const cell of explanation.relevantCells) {
    if (grid[cell.row]?.[cell.col] !== 0) {
      continue;
    }

    for (let col = 0; col < puzzleSize; col += 1) {
      if (grid[cell.row]?.[col] === value) {
        addHighlight(cell.row, col);
      }
    }

    for (let row = 0; row < puzzleSize; row += 1) {
      if (grid[row]?.[cell.col] === value) {
        addHighlight(row, cell.col);
      }
    }
  }
}

function serializeHintHighlights(
  highlightedValuesByCell: Map<string, Set<number>>,
): Record<string, number[]> {
  const serialized: Record<string, number[]> = {};
  for (const [key, values] of highlightedValuesByCell.entries()) {
    serialized[key] = [...values];
  }
  return serialized;
}

export function buildHintValueHighlights(
  explanation: HintExplanation | null,
  grid: number[][],
  puzzleSize: number,
): Record<string, number[]> {
  if (!explanation) {
    return {};
  }

  const highlightedValuesByCell = new Map<string, Set<number>>();

  if (explanation.value !== undefined) {
    const hintValue = explanation.value;
    const addHighlight = (row: number, col: number) => {
      addHintHighlight(highlightedValuesByCell, row, col, hintValue);
    };

    addRelevantCellHintHighlights(explanation, grid, addHighlight);
    addCageBlockerHintHighlights(explanation, grid, puzzleSize, hintValue, addHighlight);
  }

  if (explanation.targets) {
    for (const t of explanation.targets) {
      addHintHighlight(highlightedValuesByCell, t.row, t.col, t.value);
    }
  }

  return serializeHintHighlights(highlightedValuesByCell);
}

export function buildHelperText(
  isHydrating: boolean,
  isNoteMode: boolean,
  isStrikeMode: boolean,
  isRecovering: boolean,
): string {
  if (isRecovering) {
    return "Fixing mistakes...";
  }

  if (isHydrating) {
    return "Restoring your last local session...";
  }

  if (isStrikeMode) {
    return "Strike mode active";
  }

  if (isNoteMode) {
    return "Note mode active";
  }

  return "";
}
