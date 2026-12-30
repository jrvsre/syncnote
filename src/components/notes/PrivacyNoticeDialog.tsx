"use client";

import {
  Cloud,
  FolderOpen,
  KeyRound,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { AppLogo } from "@/components/ui/AppLogo";
import { Modal, modalButtonClasses } from "@/components/ui/Modal";
import { NOTE_LIMITS } from "@/domain/notes";
import { useI18n } from "@/lib/use-i18n";
import type { MessageKey } from "@/lib/i18n";
import { useNotesStore } from "@/store/notes-store";

const TITLE_ID = "privacy-notice-title";

const WELCOME_POINTS: { icon: LucideIcon; key: MessageKey }[] = [
  { icon: ShieldCheck, key: "welcomeGuest" },
  { icon: Cloud, key: "welcomeAccount" },
  { icon: KeyRound, key: "welcomeVault" },
  { icon: FolderOpen, key: "welcomeLimits" },
  { icon: MessageSquare, key: "welcomeSuggestions" },
];

export function PrivacyNoticeDialog() {
  const { t } = useI18n();
  const open = useNotesStore((state) => state.privacyNoticeOpen);
  const dismissPrivacyNotice = useNotesStore(
    (state) => state.dismissPrivacyNotice,
  );
  const limits = {
    notes: NOTE_LIMITS.ACCOUNT_MAX_NOTES,
    folders: NOTE_LIMITS.ACCOUNT_MAX_FOLDERS,
  };

  return (
    <Modal
      open={open}
      onClose={dismissPrivacyNotice}
      labelledBy={TITLE_ID}
      className="max-w-md"
    >
      <div className="flex items-center gap-3 pr-8">
        <AppLogo className="size-11" />
        <div>
          <p className="text-xs font-medium tracking-wide text-accent">SyncNote</p>
          <h2 id={TITLE_ID} className="text-lg font-semibold tracking-tight">
            {t("welcomeTitle")}
          </h2>
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted">{t("welcomeIntro")}</p>

      <ul className="mt-5 space-y-3">
        {WELCOME_POINTS.map(({ icon: Icon, key }) => (
          <li key={key} className="flex gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Icon className="size-4" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <p className="text-sm leading-relaxed text-ink">{t(key, limits)}</p>
          </li>
        ))}
      </ul>

      <p className="mt-5 text-sm leading-relaxed text-muted">
        {t("welcomeOpenSource")}{" "}
        <Link
          href="/faq"
          onClick={dismissPrivacyNotice}
          className="focus-ring rounded-sm font-medium text-accent hover:underline"
        >
          {t("faqTitle")}
        </Link>
        {" · "}
        <Link
          href="/policies"
          onClick={dismissPrivacyNotice}
          className="focus-ring rounded-sm font-medium text-accent hover:underline"
        >
          {t("policiesTitle")}
        </Link>
      </p>

      <button
        type="button"
        onClick={dismissPrivacyNotice}
        className={modalButtonClasses("primary", "mt-5 w-full")}
      >
        {t("welcomeStart")}
      </button>
    </Modal>
  );
}
