export const storageKeys = {
  dailyPuzzle: (date: string) => `summa:puzzle:${date}`,
  currentSession: "summa:session:current",
  pendingAttempts: "summa:sync:pendingAttempts",
  syncMeta: "summa:sync:meta",
  userProfile: "summa:user:profile",
  userSettings: "summa:user:settings",
};
