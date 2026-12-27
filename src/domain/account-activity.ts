/** Months without a signed-in visit or edit before account notes are removed. */
export const ACCOUNT_INACTIVITY_MONTHS = 12;

export interface InactiveAccount {
  uid: string;
  email: string;
  createdAt: string;
  lastActiveAt: string;
}

/** Calendar day in UTC, used as the activity document id. */
export function activityDay(iso: string): string {
  return iso.slice(0, 10);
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
  if (!lastActiveAt) return false;
  const last = Date.parse(lastActiveAt);
  const current = Date.parse(now);
  if (!Number.isFinite(last) || !Number.isFinite(current)) return false;

  const cutoff = new Date(current);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - ACCOUNT_INACTIVITY_MONTHS);
  return last <= cutoff.getTime();
}
