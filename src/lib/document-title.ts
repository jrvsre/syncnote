import { t } from "@/lib/i18n";
import type { Locale, MessageKey } from "@/lib/i18n";

const TITLE_BY_PATH: Record<string, MessageKey> = {
  "/": "documentTitleHome",
  "/new": "documentTitleNew",
  "/faq": "documentTitleFaq",
  "/policies": "documentTitlePolicies",
  "/online-notepad": "documentTitleNotepad",
  "/online-notepad-no-sign-up": "documentTitleNotepadNoSignup",
};

export function documentTitleForPath(locale: Locale, pathname: string): string {
  if (pathname.startsWith("/s/")) return t(locale, "documentTitleShare");
  const key = TITLE_BY_PATH[pathname] ?? "documentTitleNotFound";
  return t(locale, key);
}

export function applyDocumentTitle(locale: Locale, pathname: string): void {
  if (typeof document === "undefined") return;
  document.title = documentTitleForPath(locale, pathname);
}
