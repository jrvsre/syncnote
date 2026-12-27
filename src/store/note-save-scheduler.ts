/** Idle time after the last edit before an account note is saved. */
export const NOTE_SAVE_DELAY_MS = 1000;
/** Longest an edit waits while the user keeps typing. */
export const NOTE_SAVE_MAX_WAIT_MS = 3000;

interface Entry<T> {
  value: T;
  timer: ReturnType<typeof setTimeout>;
  startedAt: number;
  flush: (value: T) => Promise<void>;
}

/** Groups rapid edits of the same note into a single save. */
export class NoteSaveScheduler<T> {
  private readonly entries = new Map<string, Entry<T>>();
  private readonly running = new Set<Promise<void>>();

  has(id: string): boolean {
    return this.entries.has(id);
  }

  get(id: string): T | undefined {
    return this.entries.get(id)?.value;
  }

  schedule(id: string, value: T, flush: (value: T) => Promise<void>): void {
    const previous = this.entries.get(id);
    if (previous) clearTimeout(previous.timer);
    const now = Date.now();
    const startedAt = previous?.startedAt ?? now;
    const remaining = Math.max(0, startedAt + NOTE_SAVE_MAX_WAIT_MS - now);
    const timer = setTimeout(
      () => {
        void this.flush(id);
      },
      Math.min(NOTE_SAVE_DELAY_MS, remaining),
    );
    this.entries.set(id, { value, timer, startedAt, flush });
  }

  flush(id: string): Promise<void> {
    const entry = this.entries.get(id);
    if (!entry) return Promise.resolve();
    clearTimeout(entry.timer);
    this.entries.delete(id);
    const task = entry.flush(entry.value).finally(() => {
      this.running.delete(task);
    });
    this.running.add(task);
    return task;
  }

  flushAll(): Promise<void> {
    for (const id of [...this.entries.keys()]) void this.flush(id);
    return Promise.all([...this.running]).then(() => undefined);
  }

  discard(id: string): void {
    const entry = this.entries.get(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.entries.delete(id);
  }

  clear(): void {
    for (const id of [...this.entries.keys()]) this.discard(id);
    this.running.clear();
  }
}
