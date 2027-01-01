"use client";

import Link from "next/link";

import { AppLogo } from "@/components/ui/AppLogo";
import { modalButtonClasses } from "@/components/ui/Modal";
import { useI18n } from "@/lib/use-i18n";
import type { MessageKey } from "@/lib/i18n";

export function SeoLandingPage({
  titleKey,
  bodyKey,
  ctaKey,
  href,
}: {
  titleKey: MessageKey;
  bodyKey: MessageKey;
  ctaKey: MessageKey;
  href: string;
}) {
  const { t } = useI18n();

  return (
    <div className="flex h-dvh items-center justify-center bg-canvas px-5 text-ink">
      <div className="w-full max-w-lg text-center">
        <AppLogo className="mx-auto size-16" />
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">
          {t(titleKey)}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">{t(bodyKey)}</p>
        <Link href={href} className={modalButtonClasses("primary", "mt-6 inline-flex")}>
          {t(ctaKey)}
        </Link>
      </div>
    </div>
  );
}
