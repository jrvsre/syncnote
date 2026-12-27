"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";

import { AdminGate } from "@/components/admin/AdminGate";
import { AdminPager } from "@/components/admin/AdminPager";
import { AppLogo } from "@/components/ui/AppLogo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal, modalButtonClasses } from "@/components/ui/Modal";
import {
  byArrival,
  paginate,
  SUGGESTION_LIMITS,
  suggestionMatches,
} from "@/domain/suggestions";
import type { Suggestion } from "@/domain/suggestions";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

function formatDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(locale === "es" ? "es" : "en", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function SuggestionsAdmin() {
  const { t, locale } = useI18n();
  const listSuggestions = useNotesStore((state) => state.listSuggestions);
  const moveSuggestionsToTrash = useNotesStore(
    (state) => state.moveSuggestionsToTrash,
  );
  const restoreSuggestions = useNotesStore((state) => state.restoreSuggestions);
  const deleteSuggestionsForever = useNotesStore(
    (state) => state.deleteSuggestionsForever,
  );

  const [items, setItems] = useState<Suggestion[]>([]);
  const [trashView, setTrashView] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<number>(
    SUGGESTION_LIMITS.DEFAULT_PAGE_SIZE,
  );
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState<Suggestion | null>(null);
  const [confirmForever, setConfirmForever] = useState(false);
  const titleId = useId();

  async function reload() {
    const next = await listSuggestions();
    setItems(next);
    setSelected([]);
  }

  useEffect(() => {
    let cancelled = false;
    void listSuggestions().then((next) => {
      if (cancelled) return;
      setItems(next);
      setSelected([]);
    });
    return () => {
      cancelled = true;
    };
  }, [listSuggestions]);

  const visible = useMemo(() => {
    return items
      .filter((item) => Boolean(item.deletedAt) === trashView)
      .filter((item) => suggestionMatches(item, query))
      .sort(byArrival);
  }, [items, query, trashView]);

  const pageItems = paginate(visible, page, pageSize);

  function resetListView() {
    setPage(0);
    setSelected([]);
  }

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  return (
    <div className="h-dvh overflow-y-auto bg-canvas text-ink">
      <header className="border-b border-line px-5 py-4">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AppLogo className="size-7" />
            <h1 className="text-lg font-semibold tracking-tight">
              {trashView ? t("adminSuggestionTrash") : t("adminSuggestions")}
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

      <main className="mx-auto w-full max-w-3xl px-5 py-6">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setTrashView(false);
              resetListView();
            }}
            className={`focus-ring h-8 rounded-lg px-3 text-xs font-medium ${
              trashView ? "text-muted hover:bg-hover" : "bg-accent-soft text-accent"
            }`}
          >
            {t("adminSuggestions")}
          </button>
          <button
            type="button"
            onClick={() => {
              setTrashView(true);
              resetListView();
            }}
            className={`focus-ring h-8 rounded-lg px-3 text-xs font-medium ${
              trashView ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover"
            }`}
          >
            {t("adminSuggestionTrash")}
          </button>
        </div>

        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            resetListView();
          }}
          placeholder={t("adminSearch")}
          className="focus-ring mt-4 h-10 w-full rounded-xl border border-line bg-raised px-3 text-sm text-ink placeholder:text-muted/70"
        />

        <div className="mt-3 flex flex-wrap gap-2">
          {trashView ? (
            <>
              <button
                type="button"
                disabled={selected.length === 0}
                onClick={() => {
                  void restoreSuggestions(selected).then(reload);
                }}
                className={modalButtonClasses("secondary", "h-8 px-3 text-xs")}
              >
                {t("restore")}
              </button>
              <button
                type="button"
                disabled={selected.length === 0}
                onClick={() => setConfirmForever(true)}
                className={modalButtonClasses("danger", "h-8 px-3 text-xs")}
              >
                {t("deleteForever")}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={selected.length === 0}
              onClick={() => {
                void moveSuggestionsToTrash(selected).then(reload);
              }}
              className={modalButtonClasses("danger", "h-8 px-3 text-xs")}
            >
              {t("delete")}
            </button>
          )}
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-line">
          {pageItems.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">{t("adminEmpty")}</p>
          ) : (
            <ul>
              {pageItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 border-b border-line px-3 py-2.5 last:border-b-0"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(item.id)}
                    onChange={() => toggle(item.id)}
                    aria-label={item.topic}
                    className="size-4 accent-[var(--accent-solid)]"
                  />
                  <button
                    type="button"
                    onClick={() => setDetail(item)}
                    className="focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-lg px-1 py-1 text-left hover:bg-hover"
                  >
                    <span className="min-w-0 flex-1 truncate text-sm text-ink">
                      {item.topic}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted">
                      {formatDate(item.createdAt, locale)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <AdminPager
          total={visible.length}
          page={page}
          pageSize={pageSize}
          onPage={setPage}
          onPageSize={(size) => {
            setPageSize(size);
            resetListView();
          }}
        />
      </main>

      <Modal
        open={detail !== null}
        onClose={() => setDetail(null)}
        labelledBy={titleId}
      >
        {detail ? (
          <>
            <h2 id={titleId} className="pr-6 text-lg font-semibold text-ink">
              {detail.topic}
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">
              {detail.body}
            </p>
            <dl className="mt-4 space-y-1 text-xs text-muted">
              <div>
                <dt className="inline font-medium text-ink-soft">
                  {t("suggestionSender")}:{" "}
                </dt>
                <dd className="inline">
                  {detail.senderUid
                    ? (detail.senderEmail ?? t("yourAccount"))
                    : t("suggestionGuest")}
                </dd>
              </div>
              {detail.senderEmail ? (
                <div>
                  <dt className="inline font-medium text-ink-soft">
                    {t("email")}:{" "}
                  </dt>
                  <dd className="inline">{detail.senderEmail}</dd>
                </div>
              ) : null}
              <div>
                <dt className="inline font-medium text-ink-soft">
                  {t("suggestionDate")}:{" "}
                </dt>
                <dd className="inline">{formatDate(detail.createdAt, locale)}</dd>
              </div>
            </dl>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={confirmForever}
        title={t("adminDeleteForeverTitle")}
        description={t("adminDeleteForeverBody")}
        confirmLabel={t("deleteForever")}
        tone="danger"
        onClose={() => setConfirmForever(false)}
        onConfirm={() => {
          setConfirmForever(false);
          void deleteSuggestionsForever(selected).then(reload);
        }}
      />
    </div>
  );
}

export function AdminSuggestionsPage() {
  return (
    <AdminGate>
      <SuggestionsAdmin />
    </AdminGate>
  );
}
