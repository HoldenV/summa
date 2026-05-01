import type { PuzzleDifficulty } from "../domain/puzzle/types";

export type StartGameRequest =
  | { mode: "daily" }
  | { mode: "custom"; size: number; difficulty: PuzzleDifficulty }
  | { mode: "code"; code: string }
  | { mode: "tutorial" };

export type AppRouteName =
  | "splash"
  | "home"
  | "login"
  | "global-settings"
  | "account"
  | "loading"
  | "game"
  | "game-settings"
  | "tutorial";

export type GameSettingsReturnRoute = "home" | "game" | "tutorial";
