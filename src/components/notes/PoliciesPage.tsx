"use client";

import Link from "next/link";

import { AppLogo } from "@/components/ui/AppLogo";
import { SOURCE_REPO_URL } from "@/lib/site-metadata";
import { useI18n } from "@/lib/use-i18n";

export function PoliciesPage() {
  const { t } = useI18n();

  return (
    <div className="h-dvh overflow-y-auto bg-canvas text-ink">
      <header className="border-b border-line px-5 py-4">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AppLogo className="size-7" />
            <h1 className="text-lg font-semibold tracking-tight">
              {t("policiesTitle")}
            </h1>
          </div>
          <Link
            href="/"
            className="focus-ring rounded-lg px-2.5 py-1.5 text-sm font-medium text-accent hover:bg-hover"
          >
            {t("faqBack")}
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-5 py-8 pb-12">
        <p className="text-sm leading-relaxed text-muted">{t("policiesLead")}</p>

        <section>
          <h2 className="text-base font-semibold tracking-tight">
            {t("policiesPurposeTitle")}
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            {t("policiesPurposeBody")}
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold tracking-tight">
            {t("policiesSecurityTitle")}
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            {t("policiesSecurityBody")}
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold tracking-tight">
            {t("privacyNoticeCanVerifyTitle")}
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            {t("privacyNoticeCanVerifyIntro")}
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-muted">
            <li>{t("privacyNoticeCanVerifyEncrypt")}</li>
            <li>{t("privacyNoticeCanVerifyStored")}</li>
            <li>{t("privacyNoticeCanVerifyPassword")}</li>
            <li>{t("privacyNoticeCanVerifyRules")}</li>
          </ul>
          <p className="mt-3 text-sm leading-7 text-muted">
            {t("privacyNoticeCanVerifyClose")}
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold tracking-tight">
            {t("privacyNoticeCannotVerifyTitle")}
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            {t("privacyNoticeCannotVerifyIntro")}
          </p>
          <p className="mt-3 text-sm leading-7 text-muted">
            {t("privacyNoticeStillVisibleIntro")}
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-muted">
            <li>{t("privacyNoticeVisibleMeta")}</li>
            <li>{t("privacyNoticeVisibleSuggestions")}</li>
            <li>{t("privacyNoticeVisibleGuest")}</li>
            <li>{t("privacyNoticeVisibleUnlocked")}</li>
          </ul>
          <p className="mt-3 text-sm leading-7 text-muted">
            {t("privacyNoticeCannotVerifyClose")}
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold tracking-tight">
            {t("policiesSourceTitle")}
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            {t("policiesSourceBody")}{" "}
            <a
              href={SOURCE_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="focus-ring rounded-sm font-medium text-accent hover:underline"
            >
              {SOURCE_REPO_URL}
            </a>
          </p>
        </section>
      </main>
    </div>
  );
}
