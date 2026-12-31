"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { ReactNode } from "react";

import { EmailVerificationGate } from "@/components/auth/EmailVerificationGate";
import { VaultGate } from "@/components/auth/VaultGate";
import { AppToaster } from "@/components/notes/AppToaster";
import { AppLogo } from "@/components/ui/AppLogo";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

export function AdminGate({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const hydrated = useNotesStore((state) => state.hydrated);
  const hydrate = useNotesStore((state) => state.hydrate);
  const isAdmin = useNotesStore((state) => state.isAdmin);
  const adminReady = useNotesStore((state) => state.adminReady);
  const authStatus = useNotesStore((state) => state.authStatus);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (
    !hydrated ||
    authStatus === "initializing" ||
    (authStatus === "authenticated" && !adminReady)
  ) {
    return (
      <div className="flex h-dvh items-center justify-center bg-canvas text-ink">
        <AppLogo className="animate-soft-pulse size-11" />
      </div>
    );
  }

  if (authStatus === "unverified") {
    return <EmailVerificationGate />;
  }

  if (authStatus === "locked") {
    return (
      <>
        <VaultGate />
        <AppToaster />
      </>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-canvas px-5 text-center text-ink">
        <p className="text-sm text-muted">{t("adminOnly")}</p>
        <Link
          href="/"
          className="focus-ring rounded-lg px-3 py-1.5 text-sm font-medium text-accent hover:bg-hover"
        >
          {t("faqBack")}
        </Link>
      </div>
    );
  }

  return children;
}
