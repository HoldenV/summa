export const firestoreCollections = {
  puzzles: "puzzles",
  users: "users",
  attempts: "attempts",
  friendships: "friendships",
  scores: "scores",
  leaderboards: "leaderboards",
  friendLeaderboards: "friendLeaderboards",
} as const;

export function attemptDocId(userId: string, puzzleId: string): string {
  return `${userId}__${puzzleId}`;
}

export function scoreDocId(userId: string, puzzleId: string): string {
  return `${userId}__${puzzleId}`;
}

export function friendshipDocId(leftUserId: string, rightUserId: string): string {
  const [first, second] = [leftUserId, rightUserId].sort((left, right) =>
    left.localeCompare(right),
  );
  return `${first}__${second}`;
}

export function friendLeaderboardDocId(userId: string, dailyDate: string): string {
  return `${userId}__${dailyDate}`;
}
