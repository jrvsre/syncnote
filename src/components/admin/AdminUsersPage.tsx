"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { AdminGate } from "@/components/admin/AdminGate";
import { AdminPager } from "@/components/admin/AdminPager";
import { AppLogo } from "@/components/ui/AppLogo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { modalButtonClasses } from "@/components/ui/Modal";
import type { InactiveAccount } from "@/domain/account-activity";
import { paginate, SUGGESTION_LIMITS } from "@/domain/suggestions";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

function formatDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(locale === "es" ? "es" : "en", {
    dateStyle: "medium",
  });
}

function UsersAdmin() {
  const { t, locale } = useI18n();
  const listInactiveAccounts = useNotesStore(
    (state) => state.listInactiveAccounts,
  );
  const deleteInactiveAccount = useNotesStore(
    (state) => state.deleteInactiveAccount,
  );
  const [items, setItems] = useState<InactiveAccount[]>([]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState<number>(
    SUGGESTION_LIMITS.DEFAULT_PAGE_SIZE,
  );
  const [pending, setPending] = useState<InactiveAccount | null>(null);

  async function reload() {
    setItems(await listInactiveAccounts());
  }

  useEffect(() => {
    let cancelled = false;
    void listInactiveAccounts().then((next) => {
      if (!cancelled) setItems(next);
    });
    return () => {
      cancelled = true;
    };
  }, [listInactiveAccounts]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) =>
      needle ? item.email.toLowerCase().includes(needle) : true,
    );
  }, [items, query]);

  const pageItems = paginate(visible, page, pageSize);

  return (
    <div className="h-dvh overflow-y-auto bg-canvas text-ink">
      <header className="border-b border-line px-5 py-4">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AppLogo className="size-7" />
            <h1 className="text-lg font-semibold tracking-tight">
              {t("adminUsers")}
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
        <p className="text-sm leading-relaxed text-muted">{t("adminUsersBody")}</p>
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(0);
          }}
          placeholder={t("adminUserSearch")}
          className="focus-ring mt-4 h-10 w-full rounded-xl border border-line bg-raised px-3 text-sm text-ink placeholder:text-muted/70"
        />

        <div className="mt-4 overflow-hidden rounded-xl border border-line">
          {pageItems.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">{t("adminEmpty")}</p>
          ) : (
            <ul>
              {pageItems.map((item) => (
                <li
                  key={item.uid}
                  className="flex items-center gap-3 border-b border-line px-3 py-2.5 last:border-b-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-ink">{item.email}</p>
                    <p className="text-xs text-muted">
                      {t("adminCreated")}: {formatDate(item.createdAt, locale)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPending(item)}
                    className={modalButtonClasses("danger", "h-8 px-3 text-xs")}
                  >
                    {t("delete")}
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
            setPage(0);
          }}
        />
      </main>

      <ConfirmDialog
        open={pending !== null}
        title={t("adminDeleteUserTitle")}
        description={t("adminDeleteUserBody")}
        confirmLabel={t("delete")}
        tone="danger"
        onClose={() => setPending(null)}
        onConfirm={() => {
          const uid = pending?.uid;
          setPending(null);
          if (!uid) return;
          void deleteInactiveAccount(uid).then(reload);
        }}
      />
    </div>
  );
}

export function AdminUsersPage() {
  return (
    <AdminGate>
      <UsersAdmin />
    </AdminGate>
  );
}
