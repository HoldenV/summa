export const storageKeys = {
  dailyPuzzle: (date: string) => `summa:puzzle:${date}`,
  currentSession: "summa:session:current",
  gameSettings: "gameSettings",
  pendingAttempts: "summa:sync:pendingAttempts",
  pendingScores: "summa:sync:pendingScores",
  syncMeta: "summa:sync:meta",
  tutorialStatus: "summa:tutorial:status",
  userProfile: "summa:user:profile",
  userSettings: "summa:user:settings",
  userStats: (userId: string) => `summa:user:stats:${userId}`,
};
