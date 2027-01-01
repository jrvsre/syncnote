import { describe, expect, it } from "vitest";

import { SHARE_TTL_MS } from "@/domain/share-link";

import { MemoryFirestoreDriver } from "./MemoryFirestoreDriver";
import { FirestoreShareStore } from "./share-repository";

describe("FirestoreShareStore", () => {
  it("stores ciphertext and opens the note with the share key", async () => {
    const driver = new MemoryFirestoreDriver();
    const store = new FirestoreShareStore(driver);
    const created = await store.createShare(
      "user-1",
      { content: "Shared idea", marks: [] },
      "2026-01-01T00:00:00.000Z",
      () => "share-1",
    );

    const stored = driver.dump("shares")["share-1"];
    expect(stored).toMatchObject({
      ownerId: "user-1",
      enc: 1,
      expiresAtMs: Date.parse("2026-01-01T00:00:00.000Z") + SHARE_TTL_MS,
    });
    expect(JSON.stringify(stored)).not.toContain("Shared idea");

    await expect(
      store.readShare(
        "share-1",
        created.key,
        Date.parse("2026-01-03T23:59:59.000Z"),
      ),
    ).resolves.toEqual({
      content: "Shared idea",
      marks: [],
    });
  });

  it("deletes a copy after three days and leaves a later copy alone", async () => {
    const driver = new MemoryFirestoreDriver();
    const store = new FirestoreShareStore(driver);
    const first = await store.createShare(
      "user-1",
      { content: "First snapshot", marks: [] },
      "2026-01-01T00:00:00.000Z",
      () => "share-1",
    );
    const second = await store.createShare(
      "user-1",
      { content: "Second snapshot", marks: [] },
      "2026-01-02T00:00:00.000Z",
      () => "share-2",
    );

    await expect(
      store.readShare(
        "share-1",
        first.key,
        Date.parse("2026-01-04T00:00:00.000Z"),
      ),
    ).rejects.toThrow("This shared note is not available.");
    expect(driver.dump("shares")["share-1"]).toBeUndefined();

    await expect(
      store.readShare(
        "share-2",
        second.key,
        Date.parse("2026-01-04T00:00:00.000Z"),
      ),
    ).resolves.toEqual({
      content: "Second snapshot",
      marks: [],
    });
  });
});
