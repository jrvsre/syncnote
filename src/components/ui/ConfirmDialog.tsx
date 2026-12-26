"use client";

import { TriangleAlert } from "lucide-react";
import { useId } from "react";

import { useI18n } from "@/lib/use-i18n";

import { Modal, modalButtonClasses } from "./Modal";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "default",
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const titleId = useId();
  const { t } = useI18n();
  const resolvedConfirm = confirmLabel ?? t("confirm");
  const resolvedCancel = cancelLabel ?? t("cancel");

  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} hideCloseButton>
      <div className="flex items-start gap-4">
        <div
          className={
            tone === "danger"
              ? "flex size-10 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger"
              : "flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent"
          }
        >
          <TriangleAlert className="size-5" strokeWidth={1.9} aria-hidden="true" />
        </div>
        <div className="min-w-0 pt-0.5">
          <h2 id={titleId} className="text-base font-semibold tracking-tight text-ink">
            {title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{description}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          className={modalButtonClasses("secondary", "sm:min-w-24")}
        >
          {resolvedCancel}
        </button>
        <button
          type="button"
          autoFocus
          onClick={onConfirm}
          className={modalButtonClasses(
            tone === "danger" ? "danger" : "primary",
            "sm:min-w-24",
          )}
        >
          {resolvedConfirm}
        </button>
      </div>
    </Modal>
  );
}
