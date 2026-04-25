export const firestoreCollections = {
  puzzles: "puzzles",
  users: "users",
  attempts: "attempts",
  scores: "scores",
} as const;

export function attemptDocId(userId: string, puzzleId: string): string {
  return `${userId}__${puzzleId}`;
}

export function scoreDocId(userId: string, puzzleId: string): string {
  return `${userId}__${puzzleId}`;
}
