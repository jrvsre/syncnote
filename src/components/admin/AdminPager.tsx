"use client";

import { SUGGESTION_LIMITS } from "@/domain/suggestions";
import {
  pageSizeAvailable,
  paginationEnabled,
} from "@/domain/suggestions";
import { useI18n } from "@/lib/use-i18n";

export function AdminPager({
  total,
  page,
  pageSize,
  onPage,
  onPageSize,
}: {
  total: number;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}) {
  const { t } = useI18n();
  const canPage = paginationEnabled(total, pageSize);
  const pages = Math.max(1, Math.ceil(total / pageSize) || 1);
  const sizeLocked = total < 20;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <label className="flex items-center gap-2 text-xs text-muted">
        {t("adminPageSize")}
        <select
          value={pageSize}
          disabled={sizeLocked}
          onChange={(event) => onPageSize(Number(event.target.value))}
          className="focus-ring h-8 rounded-lg border border-line bg-raised px-2 text-xs text-ink disabled:opacity-50"
        >
          {SUGGESTION_LIMITS.PAGE_SIZES.map((size) => (
            <option
              key={size}
              value={size}
              disabled={!pageSizeAvailable(total, size) && size !== pageSize}
            >
              {size}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!canPage || page <= 0}
          onClick={() => onPage(page - 1)}
          className="focus-ring h-8 rounded-lg border border-line px-2.5 text-xs text-ink-soft disabled:opacity-40"
        >
          {t("adminPrev")}
        </button>
        <span className="text-xs tabular-nums text-muted">
          {page + 1}/{pages}
        </span>
        <button
          type="button"
          disabled={!canPage || page >= pages - 1}
          onClick={() => onPage(page + 1)}
          className="focus-ring h-8 rounded-lg border border-line px-2.5 text-xs text-ink-soft disabled:opacity-40"
        >
          {t("adminNext")}
        </button>
      </div>
    </div>
  );
}
