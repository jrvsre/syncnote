"use client";

import { Modal, modalButtonClasses } from "@/components/ui/Modal";
import { SOURCE_REPO_URL } from "@/lib/site-metadata";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

const TITLE_ID = "privacy-notice-title";

export function PrivacyNoticeDialog() {
  const { t } = useI18n();
  const open = useNotesStore((state) => state.privacyNoticeOpen);
  const dismissPrivacyNotice = useNotesStore(
    (state) => state.dismissPrivacyNotice,
  );

  return (
    <Modal
      open={open}
      onClose={dismissPrivacyNotice}
      labelledBy={TITLE_ID}
      className="max-w-lg"
    >
      <h2 id={TITLE_ID} className="pr-8 text-lg font-semibold tracking-tight">
        {t("privacyNoticeTitle")}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        {t("privacyNoticeIntro")}
      </p>

      <section className="mt-5">
        <h3 className="text-sm font-semibold text-ink">
          {t("privacyNoticeCanVerifyTitle")}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          {t("privacyNoticeCanVerifyIntro")}
        </p>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
          <li>{t("privacyNoticeCanVerifyEncrypt")}</li>
          <li>{t("privacyNoticeCanVerifyStored")}</li>
          <li>{t("privacyNoticeCanVerifyPassword")}</li>
          <li>{t("privacyNoticeCanVerifyRules")}</li>
        </ul>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {t("privacyNoticeCanVerifyClose")}
        </p>
      </section>

      <section className="mt-5">
        <h3 className="text-sm font-semibold text-ink">
          {t("privacyNoticeCannotVerifyTitle")}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          {t("privacyNoticeCannotVerifyIntro")}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {t("privacyNoticeStillVisibleIntro")}
        </p>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
          <li>{t("privacyNoticeVisibleMeta")}</li>
          <li>{t("privacyNoticeVisibleSuggestions")}</li>
          <li>{t("privacyNoticeVisibleGuest")}</li>
          <li>{t("privacyNoticeVisibleUnlocked")}</li>
        </ul>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {t("privacyNoticeCannotVerifyClose")}
        </p>
      </section>

      <p className="mt-5 text-sm leading-relaxed text-muted">
        {t("privacyNoticeSource")}{" "}
        <a
          href={SOURCE_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="focus-ring rounded-sm font-medium text-accent hover:underline"
        >
          {SOURCE_REPO_URL.replace("https://", "")}
        </a>
      </p>

      <button
        type="button"
        onClick={dismissPrivacyNotice}
        className={modalButtonClasses("primary", "mt-5 w-full")}
      >
        {t("gotIt")}
      </button>
    </Modal>
  );
}
