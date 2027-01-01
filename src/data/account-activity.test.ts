import { describe, expect, it } from "vitest";

import { FirestoreAccountActivity } from "./account-activity";
import { MemoryFirestoreDriver } from "./MemoryFirestoreDriver";

describe("FirestoreAccountActivity", () => {
  it("records lastActiveAt on the account profile and does not delete a recent account", async () => {
    const driver = new MemoryFirestoreDriver();
    const activity = new FirestoreAccountActivity(driver);

    expect(
      await activity.inspectAndRecord(
        "user-1",
        "2026-12-26T10:00:00.000Z",
        "ana@gmail.com",
      ),
    ).toBe("active");
    expect(driver.dump("accountProfiles")["user-1"]).toMatchObject({
      email: "ana@gmail.com",
      lastActiveAt: "2026-12-26T10:00:00.000Z",
    });
    expect(driver.dump("users/user-1/activity")).toEqual({});
    expect(driver.dump("users/user-1/meta")).toEqual({});
  });

  it("migrates a legacy meta profile and removes the old activity documents", async () => {
    const driver = new MemoryFirestoreDriver();
    await driver.set("users/user-1/meta", "profile", {
      createdAt: "2026-01-01T00:00:00.000Z",
      lastActiveAt: "2026-12-20T00:00:00.000Z",
    });
    await driver.set("users/user-1/activity", "2026-12-20", {
      day: "2026-12-20",
      updatedAt: "2026-12-20T00:00:00.000Z",
    });
    const activity = new FirestoreAccountActivity(driver);

    await activity.record("user-1", "2026-12-26T10:00:00.000Z", "ana@gmail.com");

    expect(driver.dump("accountProfiles")["user-1"]).toMatchObject({
      createdAt: "2026-01-01T00:00:00.000Z",
      lastActiveAt: "2026-12-26T10:00:00.000Z",
    });
    expect(driver.dump("users/user-1/meta")).toEqual({});
    expect(driver.dump("users/user-1/activity")).toEqual({});
  });

  it("keeps notes after 12 months until the person deletes them", async () => {
    const driver = new MemoryFirestoreDriver();
    await driver.set("accountProfiles", "user-1", {
      email: "ana@gmail.com",
      createdAt: "2025-01-01T00:00:00.000Z",
      lastActiveAt: "2025-12-01T00:00:00.000Z",
    });
    await driver.set("users/user-1/notes", "n1", { content: "Old" });
    const activity = new FirestoreAccountActivity(driver);

    expect(await activity.inspectAndRecord("user-1", "2026-12-26T00:00:00.000Z")).toBe(
      "expired",
    );
    expect(driver.dump("users/user-1/notes")).toEqual({
      n1: { content: "Old" },
    });
    expect(driver.dump("accountProfiles")["user-1"]).toMatchObject({
      lastActiveAt: "2025-12-01T00:00:00.000Z",
    });

    await activity.deleteAccountData("user-1");
    expect(driver.dump("users/user-1/notes")).toEqual({});
    expect(driver.dump("accountProfiles")).toEqual({});
  });
});
