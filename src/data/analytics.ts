/**
 * Product events used to measure retention. Parameters are limited to
 * categories and counts: note content, folder names and emails never go here.
 */
export type AnalyticsEvent =
  | { name: "first_note_written"; params: { user_type: "guest" | "account" } }
  | { name: "sign_up"; params: { method: string } }
  | {
      name: "return_note_edit";
      params: {
        user_type: "guest" | "account";
        days_since_start: number;
        week_since_start: number;
      };
    }
  | { name: "second_device"; params: { user_type: "account" } }
  | {
      name: "limit_reached";
      params: { user_type: "guest" | "account"; limit_code: string };
    };

export interface AnalyticsService {
  /** Starts collection so visits are counted even before the first event. */
  start(): void;
  identify(userId: string | null): void;
  track(event: AnalyticsEvent): void;
}
