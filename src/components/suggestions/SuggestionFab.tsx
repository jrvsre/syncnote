"use client";

import { MessageSquare } from "lucide-react";
import { useId, useState } from "react";
import type { FormEvent } from "react";

import { Modal, modalButtonClasses } from "@/components/ui/Modal";
import { SUGGESTION_LIMITS } from "@/domain/suggestions";
import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

export function SuggestionFab() {
  const { t } = useI18n();
  const sidebarOpen = useNotesStore((state) => state.sidebarOpen);
  const submitSuggestion = useNotesStore((state) => state.submitSuggestion);
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  const topicId = useId();
  const bodyId = useId();

  function close() {
    if (busy) return;
    setOpen(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const sent = await submitSuggestion(topic, body);
    setBusy(false);
    if (!sent) return;
    setTopic("");
    setBody("");
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("suggestions")}
        title={t("suggestions")}
        className={cn(
          "focus-ring fixed z-30 flex size-14 items-center justify-center rounded-full bg-accent-solid text-on-accent shadow-[0_14px_32px_-10px_var(--shadow-color)] transition-all duration-150 hover:scale-105 hover:bg-accent-solid-hover active:scale-95",
          "bottom-[4.75rem] sm:bottom-7",
          sidebarOpen ? "left-5 md:left-[324px]" : "left-5 sm:left-7",
        )}
      >
        <MessageSquare className="size-6" strokeWidth={2.2} aria-hidden="true" />
      </button>

      <Modal open={open} onClose={close} labelledBy={titleId}>
        <h2
          id={titleId}
          className="pr-6 text-lg font-semibold tracking-tight text-ink"
        >
          {t("suggestions")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {t("suggestionIntro")}
        </p>

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <label htmlFor={topicId} className="text-xs font-medium text-ink-soft">
              {t("suggestionTopic")}
            </label>
            <input
              id={topicId}
              value={topic}
              maxLength={SUGGESTION_LIMITS.TOPIC_MAX}
              onChange={(event) => setTopic(event.target.value)}
              disabled={busy}
              className="focus-ring h-10 w-full rounded-xl border border-line bg-raised px-3 text-sm text-ink placeholder:text-muted/70 focus:border-accent disabled:opacity-60"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={bodyId} className="text-xs font-medium text-ink-soft">
              {t("suggestionBody")}
            </label>
            <textarea
              id={bodyId}
              value={body}
              maxLength={SUGGESTION_LIMITS.BODY_MAX}
              rows={5}
              onChange={(event) => setBody(event.target.value)}
              disabled={busy}
              className="focus-ring w-full resize-none rounded-xl border border-line bg-raised px-3 py-2 text-sm text-ink placeholder:text-muted/70 focus:border-accent disabled:opacity-60"
            />
            <p className="text-right text-[11px] text-muted">
              {body.length}/{SUGGESTION_LIMITS.BODY_MAX}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={close}
              disabled={busy}
              className={modalButtonClasses("secondary")}
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={busy}
              className={modalButtonClasses("primary")}
            >
              {t("suggestionSend")}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
