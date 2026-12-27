import { describe, expect, it } from "vitest";

import { activityDay, isAccountInactive } from "./account-activity";

describe("account inactivity", () => {
  it("uses the UTC calendar day", () => {
    expect(activityDay("2026-12-26T23:10:00.000Z")).toBe("2026-12-26");
  });

  it("treats a missing last visit as active", () => {
    expect(isAccountInactive(null, "2026-12-26T00:00:00.000Z")).toBe(false);
  });

  it("marks an account inactive after 12 months without activity", () => {
    expect(
      isAccountInactive("2025-12-26T00:00:00.000Z", "2026-12-26T00:00:00.000Z"),
    ).toBe(true);
    expect(
      isAccountInactive("2026-01-01T00:00:00.000Z", "2026-12-26T00:00:00.000Z"),
    ).toBe(false);
  });
});
