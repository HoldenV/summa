import type { PuzzleDefinition } from "./types";

export const tutorialPuzzle: PuzzleDefinition = {
  id: "tutorial-001",
  dailyDate: "2026-04-28",
  size: 4,
  difficulty: "Easy",
  cages: [
    {
      id: "A",
      target: 4,
      operator: "+",
      cells: [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
      ],
    },
    {
      id: "B",
      target: 4,
      operator: "*",
      cells: [
        { row: 0, col: 2 },
        { row: 1, col: 2 },
      ],
    },
    {
      id: "C",
      target: 1,
      operator: "-",
      cells: [
        { row: 0, col: 3 },
        { row: 1, col: 3 },
      ],
    },
    {
      id: "D",
      target: 1,
      operator: "-",
      cells: [
        { row: 1, col: 0 },
        { row: 2, col: 0 },
      ],
    },
    {
      id: "E",
      target: 8,
      operator: "*",
      cells: [
        { row: 1, col: 1 },
        { row: 2, col: 1 },
      ],
    },
    {
      id: "F",
      target: 1,
      operator: "-",
      cells: [
        { row: 2, col: 2 },
        { row: 3, col: 2 },
      ],
    },
    {
      id: "G",
      target: 4,
      operator: "*",
      cells: [
        { row: 2, col: 3 },
        { row: 3, col: 3 },
      ],
    },
    {
      id: "H",
      target: 2,
      operator: "*",
      cells: [
        { row: 3, col: 0 },
        { row: 3, col: 1 },
      ],
    },
  ],
  solution: [
    [1, 3, 4, 2],
    [4, 2, 1, 3],
    [3, 4, 2, 1],
    [2, 1, 3, 4],
  ],
};

export const tutorialPrefillGrid: number[][] = [
  [1, 0, 4, 2],
  [0, 2, 0, 0],
  [0, 0, 0, 0],
  [2, 0, 0, 0],
];
