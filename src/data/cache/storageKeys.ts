export const storageKeys = {
  dailyPuzzle: (date: string) => `summa:puzzle:${date}`,
  currentSession: "summa:session:current",
  gameSettings: "gameSettings",
  pendingAttempts: "summa:sync:pendingAttempts",
  syncMeta: "summa:sync:meta",
  userProfile: "summa:user:profile",
  userSettings: "summa:user:settings",
};
