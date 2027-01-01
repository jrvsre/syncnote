/** Months without a signed-in visit or edit before account notes are removed. */
export const ACCOUNT_INACTIVITY_MONTHS = 12;

/** Months without activity before the app warns that deletion is coming. */
export const ACCOUNT_INACTIVITY_WARNING_MONTHS = 10;

export interface InactiveAccount {
  uid: string;
  email: string;
  createdAt: string;
  lastActiveAt: string;
}

export type AccountActivityStatus = "active" | "approaching" | "expired";

/** Calendar day in UTC, used as the activity document id. */
export function activityDay(iso: string): string {
  return iso.slice(0, 10);
}

function monthsBefore(now: string, months: number): number | null {
  const current = Date.parse(now);
  if (!Number.isFinite(current)) return null;
  const cutoff = new Date(current);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
  return cutoff.getTime();
}

/**
 * True when `lastActiveAt` is at least 12 months before `now`.
 * Missing or invalid timestamps are treated as active, so a first visit
 * after this rule ships does not delete an existing account.
 */
export function isAccountInactive(
  lastActiveAt: string | null,
  now: string,
): boolean {
  return accountActivityStatus(lastActiveAt, now) === "expired";
}

export function isAccountApproachingInactivity(
  lastActiveAt: string | null,
  now: string,
): boolean {
  return accountActivityStatus(lastActiveAt, now) === "approaching";
}

export function accountActivityStatus(
  lastActiveAt: string | null,
  now: string,
): AccountActivityStatus {
  if (!lastActiveAt) return "active";
  const last = Date.parse(lastActiveAt);
  if (!Number.isFinite(last)) return "active";

  const expiredCutoff = monthsBefore(now, ACCOUNT_INACTIVITY_MONTHS);
  const warningCutoff = monthsBefore(now, ACCOUNT_INACTIVITY_WARNING_MONTHS);
  if (expiredCutoff === null || warningCutoff === null) return "active";
  if (last <= expiredCutoff) return "expired";
  if (last <= warningCutoff) return "approaching";
  return "active";
}
