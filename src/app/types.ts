import type { PuzzleDifficulty } from "../domain/puzzle/types";

export type StartGameRequest =
  | { mode: "daily" }
  | { mode: "custom"; size: number; difficulty: PuzzleDifficulty }
  | { mode: "code"; code: string };

export type AppRouteName =
  | "splash"
  | "home"
  | "login"
  | "account-setup"
  | "global-settings"
  | "account"
  | "loading"
  | "game"
  | "game-settings"
  | "game-receipt"
  | "friends"
  | "leaderboard";

export type GameSettingsReturnRoute = "home" | "game";
