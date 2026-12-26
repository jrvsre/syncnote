import { describe, expect, it, vi } from "vitest";

import { isMobilePhone } from "./device";

describe("isMobilePhone", () => {
  it("detects a phone user agent", () => {
    vi.stubGlobal("navigator", {
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
    });
    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: false }),
    });
    expect(isMobilePhone()).toBe(true);
  });

  it("does not treat a desktop browser as a phone", () => {
    vi.stubGlobal("navigator", {
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0",
    });
    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: false }),
    });
    expect(isMobilePhone()).toBe(false);
  });
});
