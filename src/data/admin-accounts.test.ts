import { describe, expect, it } from "vitest";

import { FirestoreAccountActivity } from "./account-activity";
import { FirestoreAdminAccounts } from "./admin-accounts";
import { MemoryFirestoreDriver } from "./MemoryFirestoreDriver";

describe("FirestoreAdminAccounts", () => {
  it("lists only accounts inactive for 12 months", async () => {
    const driver = new MemoryFirestoreDriver();
    const activity = new FirestoreAccountActivity(driver);
    const admin = new FirestoreAdminAccounts(driver, activity);

    await driver.set("admins", "admin-1", { role: "admin" });
    await driver.set("accountProfiles", "idle", {
      email: "idle@gmail.com",
      createdAt: "2024-01-01T00:00:00.000Z",
      lastActiveAt: "2025-12-01T00:00:00.000Z",
    });
    await driver.set("accountProfiles", "recent", {
      email: "recent@gmail.com",
      createdAt: "2026-01-01T00:00:00.000Z",
      lastActiveAt: "2026-12-01T00:00:00.000Z",
    });

    expect(await admin.isAdmin("admin-1")).toBe(true);
    expect(await admin.isAdmin("other")).toBe(false);

    const inactive = await admin.listInactive("2026-12-26T00:00:00.000Z");
    expect(inactive.map((item) => item.email)).toEqual(["idle@gmail.com"]);
  });
});
