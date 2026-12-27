import { activityDay } from "@/domain/account-activity";

import type { AnalyticsService } from "./analytics";
import type { AuthUser } from "./auth-service";

export const RETENTION_STORAGE_KEY = "mynotes:retention:v1";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_REMEMBERED_ACCOUNTS = 10;
const RECENT_SIGN_IN_MS = 10 * 60 * 1000;

interface TrackerStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface RetentionMemory {
  guestStartDay?: string;
  firstNote?: boolean;
  lastReturnDay?: Record<string, string>;
  accounts?: string[];
}

const LIMIT_CODES = new Set([
  "GUEST_FOLDER_LIMIT",
  "GUEST_NOTE_LIMIT",
  "GUEST_TRASH_LIMIT",
  "ACCOUNT_FOLDER_LIMIT",
  "ACCOUNT_NOTE_LIMIT",
  "ACCOUNT_TRASH_LIMIT",
  "FOLDER_DEPTH_LIMIT",
]);

function daysBetween(fromDay: string, toDay: string): number {
  return Math.round((Date.parse(toDay) - Date.parse(fromDay)) / DAY_MS);
}

/** Turns store activity into deduplicated retention events. */
export class RetentionTracker {
  private memory: RetentionMemory | null = null;

  constructor(
    private readonly analytics: AnalyticsService,
    private readonly storage: () => TrackerStorage | null,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  private read(): RetentionMemory {
    if (this.memory) return this.memory;
    let parsed: RetentionMemory = {};
    try {
      const raw = this.storage()?.getItem(RETENTION_STORAGE_KEY);
      const value: unknown = raw ? JSON.parse(raw) : {};
      if (value && typeof value === "object" && !Array.isArray(value)) {
        parsed = value as RetentionMemory;
      }
    } catch {
      parsed = {};
    }
    this.memory = parsed;
    return parsed;
  }

  private write(next: RetentionMemory): void {
    this.memory = next;
    try {
      this.storage()?.setItem(RETENTION_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // In-memory deduplication still covers this visit.
    }
  }

  start(): void {
    this.analytics.start();
  }

  guestSession(): void {
    this.analytics.identify(null);
  }

  accountSession(
    user: AuthUser,
    options: { hadCloudData: boolean; signedInNow: boolean },
  ): void {
    this.analytics.identify(user.uid);
    const memory = this.read();
    const accounts = Array.isArray(memory.accounts) ? memory.accounts : [];
    if (accounts.includes(user.uid)) return;

    this.write({
      ...memory,
      accounts: [...accounts, user.uid].slice(-MAX_REMEMBERED_ACCOUNTS),
    });

    const now = Date.parse(this.now());
    const recent = (iso: string | null | undefined) =>
      Boolean(iso) && Math.abs(now - Date.parse(iso as string)) <= RECENT_SIGN_IN_MS;
    // A mobile redirect reloads the page, so a recent sign-in time also counts.
    const signedInNow = options.signedInNow || recent(user.lastSignInAt);
    if (!signedInNow) return;

    if (user.createdAt && user.createdAt === user.lastSignInAt && recent(user.createdAt)) {
      this.analytics.track({
        name: "sign_up",
        params: { method: user.provider ?? "unknown" },
      });
      return;
    }
    if (options.hadCloudData) {
      this.analytics.track({
        name: "second_device",
        params: { user_type: "account" },
      });
    }
  }

  /** `isFirstNote` is true when a note was created in an empty library. */
  noteWritten(user: AuthUser | null, isFirstNote: boolean): void {
    const memory = this.read();
    const today = activityDay(this.now());
    const user_type = user ? "account" : "guest";
    let next = memory;

    if (isFirstNote && !memory.firstNote) {
      next = { ...next, firstNote: true };
      this.analytics.track({ name: "first_note_written", params: { user_type } });
    }
    if (!user && !next.guestStartDay) {
      next = { ...next, guestStartDay: today };
    }

    const startDay = user
      ? user.createdAt
        ? activityDay(user.createdAt)
        : null
      : (next.guestStartDay ?? null);
    const key = user?.uid ?? "guest";
    const lastReturn = next.lastReturnDay ?? {};
    if (startDay && lastReturn[key] !== today) {
      const days = daysBetween(startDay, today);
      if (Number.isFinite(days) && days >= 1) {
        next = { ...next, lastReturnDay: { ...lastReturn, [key]: today } };
        this.analytics.track({
          name: "return_note_edit",
          params: {
            user_type,
            days_since_start: days,
            week_since_start: Math.floor(days / 7) + 1,
          },
        });
      }
    }

    if (next !== memory) this.write(next);
  }

  limitReached(code: string, user: AuthUser | null): void {
    if (!LIMIT_CODES.has(code)) return;
    this.analytics.track({
      name: "limit_reached",
      params: { user_type: user ? "account" : "guest", limit_code: code },
    });
  }
}
