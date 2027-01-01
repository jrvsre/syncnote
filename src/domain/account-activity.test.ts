import { describe, expect, it } from "vitest";

import {
  accountActivityStatus,
  activityDay,
  isAccountApproachingInactivity,
  isAccountInactive,
} from "./account-activity";

describe("account inactivity", () => {
  it("uses the UTC calendar day", () => {
    expect(activityDay("2026-12-26T23:10:00.000Z")).toBe("2026-12-26");
  });

  it("treats a missing last visit as active", () => {
    expect(isAccountInactive(null, "2026-12-26T00:00:00.000Z")).toBe(false);
    expect(accountActivityStatus(null, "2026-12-26T00:00:00.000Z")).toBe(
      "active",
    );
  });

  it("warns after 10 months and expires after 12 months", () => {
    expect(
      isAccountInactive("2025-12-26T00:00:00.000Z", "2026-12-26T00:00:00.000Z"),
    ).toBe(true);
    expect(
      isAccountInactive("2026-01-01T00:00:00.000Z", "2026-12-26T00:00:00.000Z"),
    ).toBe(false);
    expect(
      isAccountApproachingInactivity(
        "2026-02-01T00:00:00.000Z",
        "2026-12-26T00:00:00.000Z",
      ),
    ).toBe(true);
    expect(
      accountActivityStatus("2026-11-01T00:00:00.000Z", "2026-12-26T00:00:00.000Z"),
    ).toBe("active");
  });
});
