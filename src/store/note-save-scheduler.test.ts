import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  NOTE_SAVE_DELAY_MS,
  NOTE_SAVE_MAX_WAIT_MS,
  NoteSaveScheduler,
} from "./note-save-scheduler";

describe("NoteSaveScheduler", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("saves only the latest value after the idle delay", async () => {
    const scheduler = new NoteSaveScheduler<string>();
    const save = vi.fn(async () => undefined);
    scheduler.schedule("n1", "a", save);
    scheduler.schedule("n1", "ab", save);

    await vi.advanceTimersByTimeAsync(NOTE_SAVE_DELAY_MS - 1);
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledExactlyOnceWith("ab");
  });

  it("does not wait past the maximum while typing continues", async () => {
    const scheduler = new NoteSaveScheduler<number>();
    const save = vi.fn(async () => undefined);
    for (let elapsed = 0; elapsed < NOTE_SAVE_MAX_WAIT_MS; elapsed += 500) {
      scheduler.schedule("n1", elapsed, save);
      await vi.advanceTimersByTimeAsync(500);
    }
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("flushes immediately and can discard pending saves", async () => {
    const scheduler = new NoteSaveScheduler<string>();
    const save = vi.fn(async () => undefined);
    scheduler.schedule("n1", "keep", save);
    scheduler.schedule("n2", "drop", save);
    scheduler.discard("n2");

    await scheduler.flushAll();
    await vi.runAllTimersAsync();
    expect(save).toHaveBeenCalledExactlyOnceWith("keep");
  });
});
