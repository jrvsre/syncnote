"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AppLogo } from "@/components/ui/AppLogo";
import { modalButtonClasses } from "@/components/ui/Modal";
import { buildTextSegments } from "@/domain/formatting";
import type { TextMark, TextMarkType } from "@/domain/formatting";
import { readShareKeyFromHash } from "@/domain/share-link";
import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

const MARK_CLASS: Record<TextMarkType, string> = {
  bold: "note-bold",
  italic: "note-italic",
  underline: "note-underline",
  highlight: "note-highlight",
  code: "note-code",
};

function SharedNoteBody({
  content,
  marks,
}: {
  content: string;
  marks: readonly TextMark[];
}) {
  const segments = buildTextSegments(content, marks);
  return (
    <p className="note-editor mt-4 whitespace-pre-wrap font-sans text-base leading-7 text-ink">
      {segments.map((segment, index) => (
        <span
          key={`${index}-${segment.text.slice(0, 12)}`}
          className={cn(segment.marks.map((mark) => MARK_CLASS[mark]))}
        >
          {segment.text}
        </span>
      ))}
    </p>
  );
}

export function ShareNotePage({ shareId }: { shareId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const hydrate = useNotesStore((state) => state.hydrate);
  const hydrated = useNotesStore((state) => state.hydrated);
  const loadSharedNote = useNotesStore((state) => state.loadSharedNote);
  const createNoteFromShared = useNotesStore(
    (state) => state.createNoteFromShared,
  );
  const [content, setContent] = useState<string | null>(null);
  const [marks, setMarks] = useState<TextMark[]>([]);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    void Promise.resolve().then(async () => {
      const key = readShareKeyFromHash(window.location.hash);
      if (!key) {
        if (!cancelled) setMissing(true);
        return;
      }
      const note = await loadSharedNote(shareId, key);
      if (cancelled) return;
      if (!note) {
        setMissing(true);
        return;
      }
      setContent(note.content);
      setMarks(note.marks);
    });
    return () => {
      cancelled = true;
    };
  }, [hydrated, loadSharedNote, shareId]);

  return (
    <div className="h-dvh overflow-y-auto bg-canvas text-ink">
      <header className="border-b border-line px-5 py-4">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AppLogo className="size-7" />
            <h1 className="text-lg font-semibold tracking-tight">
              {t("sharePageTitle")}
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
      <main className="mx-auto w-full max-w-2xl px-5 py-8">
        {missing ? (
          <p className="text-sm leading-relaxed text-muted">
            {t("sharePageMissing")}
          </p>
        ) : content === null ? (
          <p className="text-sm text-muted">{t("loadingNotes")}</p>
        ) : (
          <>
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">
              {t("shareReadOnly")}
            </p>
            <p className="mt-2 text-sm text-muted">{t("shareExpiresHint")}</p>
            <SharedNoteBody content={content} marks={marks} />
            <button
              type="button"
              className={modalButtonClasses("primary", "mt-6")}
              onClick={() => {
                if (!createNoteFromShared(content, marks)) return;
                router.push("/");
              }}
            >
              {t("shareCreateMine")}
            </button>
          </>
        )}
      </main>
    </div>
  );
}
