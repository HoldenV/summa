import type { KenKenDifficulty } from "../domain/kenken/types";

export type StartGameRequest =
  | { mode: "daily" }
  | { mode: "custom"; size: number; difficulty: KenKenDifficulty };

export type AppRouteName =
  | "splash"
  | "home"
  | "login"
  | "account-setup"
  | "global-settings"
  | "account"
  | "game"
  | "game-settings"
  | "game-receipt"
  | "friends"
  | "leaderboard";

export type GameSettingsReturnRoute = "home" | "game";
