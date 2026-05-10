import type { AppRouteName } from "./types";

export function resolvePostBootstrapRoute(
  currentUser: { isAnonymous: boolean } | null,
): AppRouteName {
  if (!currentUser) {
    return "login";
  }

  return "home";
}
