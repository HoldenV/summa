import { describe, expect, it } from "vitest";

import { resolvePostBootstrapRoute } from "../../src/app/appRouteResolver";

describe("resolvePostBootstrapRoute", () => {
  it("routes logged-out users to login", () => {
    expect(resolvePostBootstrapRoute(null)).toBe("login");
  });

  it("restores anonymous guests to home", () => {
    expect(resolvePostBootstrapRoute({ isAnonymous: true })).toBe("home");
  });

  it("routes signed-in users to home", () => {
    expect(resolvePostBootstrapRoute({ isAnonymous: false })).toBe("home");
  });
});
