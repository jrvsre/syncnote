"use client";

import Link from "next/link";

import { AppLogo } from "@/components/ui/AppLogo";
import { modalButtonClasses } from "@/components/ui/Modal";
import { useI18n } from "@/lib/use-i18n";

export function NotFoundPage() {
  const { t } = useI18n();

  return (
    <div className="flex h-dvh items-center justify-center bg-canvas px-5 text-ink">
      <div className="w-full max-w-md text-center">
        <AppLogo className="mx-auto size-14" />
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">
          {t("notFoundTitle")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {t("notFoundBody")}
        </p>
        <Link href="/" className={modalButtonClasses("primary", "mt-6 inline-flex")}>
          {t("notFoundHome")}
        </Link>
      </div>
    </div>
  );
}
