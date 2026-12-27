export const SUGGESTION_LIMITS = {
  TOPIC_MAX: 80,
  BODY_MAX: 800,
  TRASH_RETENTION_DAYS: 30,
  PAGE_SIZES: [10, 20, 30] as const,
  DEFAULT_PAGE_SIZE: 10,
} as const;

export interface Suggestion {
  id: string;
  topic: string;
  body: string;
  createdAt: string;
  senderEmail: string | null;
  senderUid: string | null;
  deletedAt?: string;
}

export type SuggestionDraftError = "empty" | "topicLong" | "bodyLong";

export function validateSuggestionDraft(
  topic: string,
  body: string,
): SuggestionDraftError | null {
  const cleanTopic = topic.trim();
  const cleanBody = body.trim();
  if (!cleanTopic || !cleanBody) return "empty";
  if (cleanTopic.length > SUGGESTION_LIMITS.TOPIC_MAX) return "topicLong";
  if (cleanBody.length > SUGGESTION_LIMITS.BODY_MAX) return "bodyLong";
  return null;
}

export function isSuggestionTrashExpired(
  deletedAt: string,
  now: string,
): boolean {
  const deleted = Date.parse(deletedAt);
  const current = Date.parse(now);
  if (!Number.isFinite(deleted) || !Number.isFinite(current)) return false;
  return (
    current - deleted >= SUGGESTION_LIMITS.TRASH_RETENTION_DAYS * 86_400_000
  );
}

export function suggestionMatches(
  suggestion: Suggestion,
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return (
    suggestion.topic.toLowerCase().includes(needle) ||
    suggestion.body.toLowerCase().includes(needle)
  );
}

export function pageCount(total: number, pageSize: number): number {
  if (total <= 0 || pageSize <= 0) return 1;
  return Math.ceil(total / pageSize);
}

export function paginate<T>(
  items: readonly T[],
  page: number,
  pageSize: number,
): T[] {
  const start = Math.max(0, page) * pageSize;
  return items.slice(start, start + pageSize);
}

/** Pagination stays off until the list is longer than one page. */
export function paginationEnabled(total: number, pageSize: number): boolean {
  return total > pageSize;
}

/** A larger page size is offered only when there are enough rows to fill it. */
export function pageSizeAvailable(total: number, pageSize: number): boolean {
  return total >= pageSize;
}

export function byArrival(left: Suggestion, right: Suggestion): number {
  return left.createdAt.localeCompare(right.createdAt);
}
