import { describe, expect, it } from "vitest";

import { FirestoreAccountActivity } from "./account-activity";
import { MemoryFirestoreDriver } from "./MemoryFirestoreDriver";

describe("FirestoreAccountActivity", () => {
  it("records one activity day and does not delete a recent account", async () => {
    const driver = new MemoryFirestoreDriver();
    const activity = new FirestoreAccountActivity(driver);

    expect(await activity.enforceAndRecord("user-1", "2026-12-26T10:00:00.000Z")).toBe(
      false,
    );
    expect(driver.dump("users/user-1/meta").profile).toMatchObject({
      lastActiveAt: "2026-12-26T10:00:00.000Z",
    });
    expect(driver.dump("users/user-1/activity")["2026-12-26"]).toMatchObject({
      day: "2026-12-26",
    });
  });

  it("writes the account directory when an email is provided", async () => {
    const driver = new MemoryFirestoreDriver();
    const activity = new FirestoreAccountActivity(driver);
    await activity.record(
      "user-1",
      "2026-12-26T10:00:00.000Z",
      "ana@gmail.com",
    );
    expect(driver.dump("accountProfiles")["user-1"]).toMatchObject({
      email: "ana@gmail.com",
      lastActiveAt: "2026-12-26T10:00:00.000Z",
    });
  });

  it("deletes notes after 12 months without activity", async () => {
    const driver = new MemoryFirestoreDriver();
    await driver.set("users/user-1/meta", "profile", {
      createdAt: "2025-01-01T00:00:00.000Z",
      lastActiveAt: "2025-12-01T00:00:00.000Z",
    });
    await driver.set("users/user-1/notes", "n1", { content: "Vieja" });
    const activity = new FirestoreAccountActivity(driver);

    expect(await activity.enforceAndRecord("user-1", "2026-12-26T00:00:00.000Z")).toBe(
      true,
    );
    expect(driver.dump("users/user-1/notes")).toEqual({});
    expect(driver.dump("users/user-1/meta")).toEqual({});
  });
});
