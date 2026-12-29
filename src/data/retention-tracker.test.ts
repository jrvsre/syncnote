import { describe, expect, it } from "vitest";

import type { AnalyticsEvent } from "./analytics";
import type { AuthUser } from "./auth-service";
import { RETENTION_STORAGE_KEY, RetentionTracker } from "./retention-tracker";

function setup(start = "2026-01-01T10:00:00.000Z") {
  const events: AnalyticsEvent[] = [];
  const data = new Map<string, string>();
  let now = start;
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
  const create = () =>
    new RetentionTracker(
      {
        start: () => undefined,
        identify: () => undefined,
        track: (event) => events.push(event),
      },
      () => storage,
      () => now,
    );
  return {
    events,
    data,
    create,
    setNow: (value: string) => {
      now = value;
    },
  };
}

const user: AuthUser = {
  uid: "u1",
  email: "u1@example.com",
  displayName: null,
  createdAt: "2026-01-01T10:00:00.000Z",
  lastSignInAt: "2026-01-01T10:00:00.000Z",
  provider: "google.com",
  emailVerified: true,
};

describe("RetentionTracker", () => {
  it("reports the first note once per browser", () => {
    const { events, create } = setup();
    create().noteWritten(null, true);
    create().noteWritten(null, true);
    expect(events).toEqual([
      { name: "first_note_written", params: { user_type: "guest" } },
    ]);
  });

  it("reports a returning edit once per day with the week since sign-up", () => {
    const { events, create, setNow } = setup();
    const tracker = create();
    tracker.noteWritten(user, false);
    expect(events).toEqual([]);

    setNow("2026-01-09T08:00:00.000Z");
    tracker.noteWritten(user, false);
    tracker.noteWritten(user, false);
    expect(events).toEqual([
      {
        name: "return_note_edit",
        params: { user_type: "account", days_since_start: 8, week_since_start: 2 },
      },
    ]);
  });

  it("measures guest returns from the first day they wrote", () => {
    const { events, create, setNow } = setup();
    create().noteWritten(null, false);
    setNow("2026-01-02T08:00:00.000Z");
    create().noteWritten(null, false);
    expect(events[0]?.params).toMatchObject({ user_type: "guest", days_since_start: 1 });
  });

  it("reports a new account and a sign-in from another browser", () => {
    const { events, create } = setup();
    create().accountSession(user, { hadCloudData: false, signedInNow: false });
    expect(events).toEqual([{ name: "sign_up", params: { method: "google.com" } }]);

    const other = setup("2026-01-05T10:00:00.000Z");
    const returning = { ...user, lastSignInAt: "2026-01-05T09:59:00.000Z" };
    other.create().accountSession(returning, { hadCloudData: true, signedInNow: true });
    other.create().accountSession(returning, { hadCloudData: true, signedInNow: true });
    expect(other.events.map((event) => event.name)).toEqual(["second_device"]);
  });

  it("ignores restored sessions of existing accounts", () => {
    const { events, create } = setup("2026-02-01T10:00:00.000Z");
    create().accountSession(user, { hadCloudData: true, signedInNow: false });
    expect(events).toEqual([]);
  });

  it("reports only quota errors and tolerates corrupt storage", () => {
    const { events, data, create } = setup();
    data.set(RETENTION_STORAGE_KEY, "{broken");
    const tracker = create();
    tracker.limitReached("NOTE_NOT_FOUND", user);
    tracker.limitReached("ACCOUNT_NOTE_LIMIT", user);
    tracker.noteWritten(null, true);
    expect(events.map((event) => event.name)).toEqual([
      "limit_reached",
      "first_note_written",
    ]);
  });
});
