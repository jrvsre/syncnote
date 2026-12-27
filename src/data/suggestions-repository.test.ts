import { describe, expect, it } from "vitest";

import { MemoryFirestoreDriver } from "./MemoryFirestoreDriver";
import { FirestoreSuggestionStore } from "./suggestions-repository";

describe("FirestoreSuggestionStore", () => {
  it("stores a guest suggestion and moves it through trash", async () => {
    const driver = new MemoryFirestoreDriver();
    const store = new FirestoreSuggestionStore(driver);

    await store.submit(
      {
        topic: "Modo oscuro",
        body: "El contraste del editor se ve bajo",
        senderEmail: null,
        senderUid: null,
      },
      "2026-12-26T10:00:00.000Z",
    );

    const listed = await store.list();
    expect(listed).toHaveLength(1);
    expect(listed[0]?.senderUid).toBeNull();

    await store.moveToTrash([listed[0]!.id], "2026-12-26T11:00:00.000Z");
    expect((await store.list())[0]?.deletedAt).toBe("2026-12-26T11:00:00.000Z");

    await store.restore([listed[0]!.id]);
    expect((await store.list())[0]?.deletedAt).toBeUndefined();
  });

  it("purges suggestions that have been in the trash for 30 days", async () => {
    const driver = new MemoryFirestoreDriver();
    const store = new FirestoreSuggestionStore(driver);
    await driver.set("suggestions", "old", {
      topic: "Vieja",
      body: "Ya cumplió el plazo",
      createdAt: "2026-10-01T00:00:00.000Z",
      senderEmail: null,
      senderUid: null,
      deletedAt: "2026-11-20T00:00:00.000Z",
    });

    await store.purgeExpired("2026-12-26T00:00:00.000Z");
    expect(await store.list()).toEqual([]);
  });
});
