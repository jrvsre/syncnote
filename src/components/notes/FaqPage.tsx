"use client";

import Link from "next/link";

import { AppLogo } from "@/components/ui/AppLogo";
import { NOTE_LIMITS } from "@/domain/notes";
import { SOURCE_REPO_URL } from "@/lib/site-metadata";
import { useI18n } from "@/lib/use-i18n";
import type { MessageKey } from "@/lib/i18n";

const FAQ_ITEMS: { question: MessageKey; answer: MessageKey }[] = [
  { question: "faqGuestLimitQ", answer: "faqGuestLimitA" },
  { question: "faqAccountLimitQ", answer: "faqAccountLimitA" },
  { question: "faqGuestAfterSignInQ", answer: "faqGuestAfterSignInA" },
  { question: "faqInactiveQ", answer: "faqInactiveA" },
  { question: "faqSyncQ", answer: "faqSyncA" },
  { question: "faqUndoQ", answer: "faqUndoA" },
  { question: "faqMoneyQ", answer: "faqMoneyA" },
  { question: "faqMoreSpaceQ", answer: "faqMoreSpaceA" },
  { question: "faqPasswordQ", answer: "faqPasswordA" },
  { question: "faqInstallQ", answer: "faqInstallA" },
  { question: "faqFindQ", answer: "faqFindA" },
  { question: "faqQuickQ", answer: "faqQuickA" },
  { question: "faqDictateQ", answer: "faqDictateA" },
  { question: "faqLengthQ", answer: "faqLengthA" },
  { question: "faqVaultQ", answer: "faqVaultA" },
  { question: "faqSourceQ", answer: "faqSourceA" },
];

const FAQ_LIMITS = {
  folders: NOTE_LIMITS.ACCOUNT_MAX_FOLDERS,
  notes: NOTE_LIMITS.ACCOUNT_MAX_NOTES,
  trash: NOTE_LIMITS.ACCOUNT_MAX_TRASH,
  max: NOTE_LIMITS.MAX_NOTE_CONTENT_LENGTH,
  url: SOURCE_REPO_URL,
};

export function FaqPage() {
  const { t } = useI18n();

  return (
    <div className="h-dvh overflow-y-auto bg-canvas text-ink">
      <header className="border-b border-line px-5 py-4">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AppLogo className="size-7" />
            <h1 className="text-lg font-semibold tracking-tight">{t("faqTitle")}</h1>
          </div>
          <Link
            href="/"
            className="focus-ring rounded-lg px-2.5 py-1.5 text-sm font-medium text-accent hover:bg-hover"
          >
            {t("faqBack")}
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-6 pb-10">
        {FAQ_ITEMS.map((item) => (
          <section key={item.question}>
            <h2 className="text-sm font-semibold text-ink">{t(item.question)}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              {item.question === "faqSourceQ" ? (
                <>
                  {t("faqSourceA")}{" "}
                  <a
                    href={SOURCE_REPO_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="focus-ring rounded-sm font-medium text-accent hover:underline"
                  >
                    {SOURCE_REPO_URL}
                  </a>
                </>
              ) : (
                t(item.answer, FAQ_LIMITS)
              )}
            </p>
          </section>
        ))}
      </main>
    </div>
  );
}
