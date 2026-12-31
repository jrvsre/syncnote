import { describe, expect, it, vi } from "vitest";

import type { FirestoreDriver, FirestoreSnapshot } from "./firestore-driver";
import { LiveCollectionDriver } from "./live-collection-driver";
import { MemoryFirestoreDriver } from "./MemoryFirestoreDriver";

function silentDriver() {
  const memory = new MemoryFirestoreDriver();
  let emit: (snapshot: FirestoreSnapshot) => void = () => undefined;
  let fail: ((error: Error) => void) | undefined;
  const driver: FirestoreDriver = {
    list: vi.fn((path: string) => memory.list(path)),
    listFromCache: vi.fn((path: string) => memory.listFromCache(path)),
    get: (path, id) => memory.get(path, id),
    set: (path, id, data) => memory.set(path, id, data),
    delete: (path, id) => memory.delete(path, id),
    commit: (writes) => memory.commit(writes),
    subscribe: (_path, listener, onError) => {
      emit = listener;
      fail = onError;
      return () => undefined;
    },
  };
  return {
    memory,
    driver,
    emit: (snapshot: FirestoreSnapshot) => emit(snapshot),
    fail: () => fail?.(new Error("listener failed")),
  };
}

describe("LiveCollectionDriver", () => {
  it("serves reads from the live snapshot and applies local writes", async () => {
    const { driver, emit } = silentDriver();
    const live = new LiveCollectionDriver(driver);
    const stop = live.subscribe!("notes", () => undefined);
    emit({ docs: [{ id: "a", data: { v: 1 } }], fromCache: false });

    await live.set("notes", "b", { v: 2 });
    await live.commit([
      { type: "set", path: "notes", id: "a", data: { v: 3 } },
      { type: "delete", path: "notes", id: "b" },
    ]);
    expect(await live.list("notes")).toEqual([{ id: "a", data: { v: 3 } }]);
    expect(driver.list).not.toHaveBeenCalled();

    stop();
    await live.list("notes");
    expect(driver.list).toHaveBeenCalledTimes(1);
  });

  it("falls back to direct reads after a listener error", async () => {
    const { driver, emit, fail } = silentDriver();
    const live = new LiveCollectionDriver(driver);
    live.subscribe!("notes", () => undefined, () => undefined);
    emit({ docs: [], fromCache: false });
    fail();

    await live.list("notes");
    expect(driver.list).toHaveBeenCalledTimes(1);
  });

  it("reads the cache from the live snapshot or the inner driver", async () => {
    const { driver, emit } = silentDriver();
    const live = new LiveCollectionDriver(driver);

    expect(await live.listFromCache!("notes")).toEqual([]);
    expect(driver.listFromCache).toHaveBeenCalledTimes(1);

    const stop = live.subscribe!("notes", () => undefined);
    emit({ docs: [{ id: "a", data: { v: 1 } }], fromCache: true });
    expect(await live.listFromCache!("notes")).toEqual([
      { id: "a", data: { v: 1 } },
    ]);
    expect(driver.listFromCache).toHaveBeenCalledTimes(1);
    stop();
  });

  it("keeps the snapshot unchanged when a write fails", async () => {
    const { driver, memory, emit } = silentDriver();
    const live = new LiveCollectionDriver(driver);
    live.subscribe!("notes", () => undefined);
    emit({ docs: [], fromCache: false });
    memory.failNextWrite = true;

    await expect(live.set("notes", "a", { v: 1 })).rejects.toThrow();
    expect(await live.list("notes")).toEqual([]);
  });
});
