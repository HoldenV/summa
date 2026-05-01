import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import { markTutorialComplete } from "../../data/cache/tutorialGate";
import type { HintExplanation } from "../../domain/puzzle/types";
import { tutorialPuzzle } from "../../domain/puzzle/tutorialPuzzle";
import { usePuzzleStore } from "../../state/puzzleStore";
import { GameScreen } from "./GameScreen";

interface TutorialScreenProps {
  onComplete: () => void;
  onOpenGameSettings: () => void;
  isActive?: boolean;
}

interface TutorialStep {
  explanation: HintExplanation;
  lockInput: boolean;
  prefill?: Array<{ row: number; col: number; value: number }>;
}

function buildTutorialSteps(size: number): TutorialStep[] {
  const topRowCells = Array.from({ length: size }, (_, col) => ({ row: 0, col }));
  const eightMultiplyCageCells = [
    { row: 1, col: 1 },
    { row: 2, col: 1 },
  ];
  const subtractionCageCells = [
    { row: 0, col: 3 },
    { row: 1, col: 3 },
  ];

  return [
    {
      lockInput: true,
      prefill: [{ row: 0, col: 1, value: 3 }],
      explanation: {
        technique: "LogicReview",
        title: "Rows & Columns",
        description: `Like Sudoku, each row and column uses each number exactly once. Here in this 4x4 puzzle, this row is just missing a 3, so we'll fill this one in!`,
        relevantCells: topRowCells,
        targetCell: { row: 0, col: 1 },
        value: 3,
      },
    },
    {
      lockInput: true,
      prefill: [
        { row: 2, col: 1, value: 4 },
        { row: 1, col: 3, value: 3 },
      ],
      explanation: {
        technique: "LogicReview",
        title: "Cages",
        description:
          "In each cage you'll see a target number and an operator. All the numbers in a cage must combine to make the target number when using the operator. We'll fill these ones in for you!",
        relevantCells: [...eightMultiplyCageCells, ...subtractionCageCells],
        targets: [
          { row: 2, col: 1, value: 4 },
          { row: 1, col: 3, value: 3 },
        ],
      },
    },
    {
      lockInput: false,
      explanation: {
        technique: "LogicReview",
        title: "Your Turn",
        description: "Finish the puzzle. Try using hints and notes if you get stuck!",
        relevantCells: [],
      },
    },
  ];
}

export function TutorialScreen({
  onComplete,
  onOpenGameSettings,
  isActive = true,
}: Readonly<TutorialScreenProps>) {
  const startGame = usePuzzleStore((state) => state.startGame);
  const isTutorial = usePuzzleStore((state) => state.isTutorial);
  const puzzle = usePuzzleStore((state) => state.puzzle);
  const isComplete = usePuzzleStore((state) => state.isComplete);
  const gameSessionId = usePuzzleStore((state) => state.gameSessionId);
  const activeExplanation = usePuzzleStore((state) => state.activeExplanation);
  const showExplanation = usePuzzleStore((state) => state.showExplanation);
  const dismissExplanation = usePuzzleStore((state) => state.dismissExplanation);
  const setCellValue = usePuzzleStore((state) => state.setCellValue);

  const steps = useMemo(() => buildTutorialSteps(tutorialPuzzle.size), []);
  const [stepIndex, setStepIndex] = useState(0);
  const shownStepRef = useRef<number | null>(null);
  const explanationSeenRef = useRef<number | null>(null);
  const completionHandledRef = useRef(false);

  useEffect(() => {
    if (activeExplanation && shownStepRef.current === stepIndex) {
      explanationSeenRef.current = stepIndex;
    }
  }, [activeExplanation, stepIndex]);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    if (!isTutorial || puzzle.id !== tutorialPuzzle.id) {
      startGame({ mode: "tutorial" }).catch(() => undefined);
    }
  }, [isActive, isTutorial, puzzle.id, startGame]);

  useEffect(() => {
    if (!isTutorial || puzzle.id !== tutorialPuzzle.id) {
      return;
    }

    setStepIndex(0);
    shownStepRef.current = null;
    explanationSeenRef.current = null;
    completionHandledRef.current = false;
    dismissExplanation();
  }, [dismissExplanation, isTutorial, puzzle.id, gameSessionId]);

  useEffect(() => {
    if (!isActive || !isTutorial || puzzle.id !== tutorialPuzzle.id) {
      return;
    }

    if (stepIndex >= steps.length) {
      return;
    }

    const step = steps[stepIndex];

    if (shownStepRef.current !== stepIndex) {
      step.prefill?.forEach(({ row, col, value }) => {
        setCellValue(row, col, value);
      });
    }

    showExplanation(step.explanation);
    shownStepRef.current = stepIndex;
  }, [isActive, isTutorial, puzzle.id, stepIndex, steps, showExplanation, setCellValue]);

  useEffect(() => {
    if (!isActive || !isTutorial || puzzle.id !== tutorialPuzzle.id) {
      return;
    }

    if (stepIndex >= steps.length) {
      return;
    }

    if (!activeExplanation && explanationSeenRef.current === stepIndex) {
      setStepIndex((prev) => prev + 1);
    }
  }, [activeExplanation, isActive, isTutorial, puzzle.id, stepIndex, steps]);

  useEffect(() => {
    if (!isActive || !isComplete || completionHandledRef.current) {
      return;
    }

    completionHandledRef.current = true;

    const handleCompletion = () => {
      const noop = () => {};
      markTutorialComplete().catch(noop).finally(noop);
    };

    handleCompletion();
  }, [isActive, isComplete, onComplete]);

  const isInputLocked = stepIndex < steps.length ? steps[stepIndex].lockInput : false;

  return (
    <View style={styles.container}>
      <GameScreen
        onOpenGameSettings={onOpenGameSettings}
        onBackHome={onComplete}
        isActive={isActive}
        interactionLocked={isInputLocked}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
