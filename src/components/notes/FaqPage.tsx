"use client";

import Link from "next/link";

import { AppLogo } from "@/components/ui/AppLogo";
import { NOTE_LIMITS } from "@/domain/notes";
import { SOURCE_REPO_URL } from "@/lib/site-metadata";
import { useI18n } from "@/lib/use-i18n";
import type { MessageKey } from "@/lib/i18n";

const FAQ_GROUPS: {
  title: MessageKey;
  items: { question: MessageKey; answer: MessageKey }[];
}[] = [
  {
    title: "faqGroupGuest",
    items: [
      { question: "faqGuestLimitQ", answer: "faqGuestLimitA" },
      { question: "faqMoreSpaceQ", answer: "faqMoreSpaceA" },
      { question: "faqGuestAfterSignInQ", answer: "faqGuestAfterSignInA" },
    ],
  },
  {
    title: "faqGroupAccount",
    items: [
      { question: "faqAccountLimitQ", answer: "faqAccountLimitA" },
      { question: "faqSyncQ", answer: "faqSyncA" },
      { question: "faqPasswordQ", answer: "faqPasswordA" },
      { question: "faqInactiveQ", answer: "faqInactiveA" },
      { question: "faqMoneyQ", answer: "faqMoneyA" },
      { question: "faqInstallQ", answer: "faqInstallA" },
    ],
  },
  {
    title: "faqGroupPrivacy",
    items: [
      { question: "faqVaultQ", answer: "faqVaultA" },
      { question: "faqExportQ", answer: "faqExportA" },
      { question: "faqShareQ", answer: "faqShareA" },
      { question: "faqSourceQ", answer: "faqSourceA" },
    ],
  },
  {
    title: "faqGroupEditor",
    items: [
      { question: "faqFindQ", answer: "faqFindA" },
      { question: "faqQuickQ", answer: "faqQuickA" },
      { question: "faqUndoQ", answer: "faqUndoA" },
      { question: "faqDictateQ", answer: "faqDictateA" },
      { question: "faqLengthQ", answer: "faqLengthA" },
      { question: "faqTrashQ", answer: "faqTrashA" },
    ],
  },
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
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-5 py-6 pb-10">
        {FAQ_GROUPS.map((group) => (
          <section key={group.title}>
            <h2 className="text-base font-semibold tracking-tight">
              {t(group.title)}
            </h2>
            <div className="mt-4 flex flex-col gap-5">
              {group.items.map((item) => (
                <section key={item.question}>
                  <h3 className="text-sm font-semibold text-ink">
                    {t(item.question)}
                  </h3>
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
                    ) : item.question === "faqQuickQ" ? (
                      <>
                        {t(item.answer, FAQ_LIMITS)}{" "}
                        <Link
                          href="/new"
                          className="focus-ring rounded-sm font-medium text-accent hover:underline"
                        >
                          /new
                        </Link>
                      </>
                    ) : (
                      t(item.answer, FAQ_LIMITS)
                    )}
                  </p>
                </section>
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
