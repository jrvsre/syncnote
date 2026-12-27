"use client";

import {
  Check,
  FolderPlus,
  Sparkles,
  StickyNote,
  Trash2,
} from "lucide-react";
import { useId } from "react";

import { Modal, modalButtonClasses } from "@/components/ui/Modal";
import type { UpgradeReason } from "@/domain/notes";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

export function GuestUpgradeModal() {
  const reason = useNotesStore((state) => state.upgradeModal?.reason ?? null);
  const isGuest = useNotesStore((state) => state.authStatus !== "authenticated");
  const closeUpgradeModal = useNotesStore((state) => state.closeUpgradeModal);
  const openAuthModal = useNotesStore((state) => state.openAuthModal);
  const { t } = useI18n();
  const titleId = useId();

  const open = reason !== null;
  const current: UpgradeReason = reason ?? "general";

  const copy = (() => {
    if (current === "folders") {
      return {
        title: t("limitFoldersTitle"),
        description: isGuest ? t("limitFoldersGuest") : t("limitFoldersAccount"),
        icon: FolderPlus,
      };
    }
    if (current === "notes") {
      return {
        title: t("limitNotesTitle"),
        description: t("limitNotesGuest"),
        icon: StickyNote,
      };
    }
    if (current === "trash") {
      return {
        title: t("limitTrashTitle"),
        description: isGuest ? t("limitTrashGuest") : t("limitTrashAccount"),
        icon: Trash2,
      };
    }
    if (current === "capacity") {
      return {
        title: t("limitCapacityTitle"),
        description: t("limitCapacityAccount"),
        icon: StickyNote,
      };
    }
    if (current === "unfiledCapacity") {
      return {
        title: t("limitUnfiledCapacityTitle"),
        description: t("limitUnfiledCapacityAccount"),
        icon: StickyNote,
      };
    }
    return {
      title: t("limitGeneralTitle"),
      description: t("limitGeneralGuest"),
      icon: Sparkles,
    };
  })();

  const Icon = copy.icon;
  const showUpgrade =
    isGuest && current !== "capacity" && current !== "unfiledCapacity";

  return (
    <Modal open={open} onClose={closeUpgradeModal} labelledBy={titleId}>
      <div className="flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <Icon className="size-6" strokeWidth={1.8} aria-hidden="true" />
      </div>

      <h2
        id={titleId}
        className="mt-4 pr-6 text-lg font-semibold tracking-tight text-ink"
      >
        {copy.title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        {copy.description}
      </p>

      {showUpgrade && (
        <ul className="mt-5 space-y-2.5 rounded-xl border border-line bg-raised/60 p-4">
          {[t("benefitMoreSpace"), t("benefitSync"), t("benefitAccess")].map(
            (benefit) => (
              <li
                key={benefit}
                className="flex items-start gap-2.5 text-sm text-ink-soft"
              >
                <span className="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Check className="size-3" strokeWidth={2.6} aria-hidden="true" />
                </span>
                <span>{benefit}</span>
              </li>
            ),
          )}
        </ul>
      )}

      <div className="mt-6 flex flex-col gap-2">
        {showUpgrade ? (
          <>
            <button
              type="button"
              autoFocus
              onClick={() => openAuthModal("signup")}
              className={modalButtonClasses("primary", "h-11 w-full shrink-0")}
            >
              {t("createFreeAccount")}
            </button>
            <button
              type="button"
              onClick={closeUpgradeModal}
              className={modalButtonClasses("secondary", "h-11 w-full shrink-0")}
            >
              {t("continueAsGuest")}
            </button>
          </>
        ) : (
          <button
            type="button"
            autoFocus
            onClick={closeUpgradeModal}
            className={modalButtonClasses("primary", "h-11 w-full shrink-0")}
          >
            {t("gotIt")}
          </button>
        )}
      </div>
    </Modal>
  );
}
