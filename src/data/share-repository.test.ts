import { describe, expect, it } from "vitest";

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
    expect(stored).toMatchObject({ ownerId: "user-1", enc: 1 });
    expect(JSON.stringify(stored)).not.toContain("Shared idea");

    await expect(store.readShare("share-1", created.key)).resolves.toEqual({
      content: "Shared idea",
      marks: [],
    });
  });
});
