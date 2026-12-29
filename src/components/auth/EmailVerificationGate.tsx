"use client";

import { LoaderCircle, Mail } from "lucide-react";
import { useEffect } from "react";

import { AppLogo } from "@/components/ui/AppLogo";
import { modalButtonClasses } from "@/components/ui/Modal";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

export function EmailVerificationGate() {
  const { t } = useI18n();
  const email = useNotesStore((state) => state.user?.email);
  const busy = useNotesStore((state) => state.authBusy);
  const error = useNotesStore((state) => state.authError);
  const notice = useNotesStore((state) => state.authNotice);
  const confirmEmailVerification = useNotesStore(
    (state) => state.confirmEmailVerification,
  );
  const resendVerificationEmail = useNotesStore(
    (state) => state.resendVerificationEmail,
  );
  const signOut = useNotesStore((state) => state.signOut);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void confirmEmailVerification(true);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [confirmEmailVerification]);

  return (
    <div className="flex h-dvh items-center justify-center bg-canvas px-5 text-ink">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <AppLogo className="size-10" />
          <div className="flex size-10 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <Mail className="size-5" strokeWidth={1.8} aria-hidden="true" />
          </div>
        </div>
        <h1 className="mt-4 text-lg font-semibold tracking-tight">
          {t("verifyEmailTitle")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {t("verifyEmailBody", { email: email ?? "" })}
        </p>

        {error && (
          <p role="alert" className="mt-4 text-sm leading-relaxed text-danger">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-4 text-sm leading-relaxed text-success">
            {notice}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void confirmEmailVerification()}
            className={modalButtonClasses("primary", "w-full")}
          >
            {busy && (
              <LoaderCircle
                className="size-4 animate-spin"
                strokeWidth={2}
                aria-hidden="true"
              />
            )}
            {t("verifyEmailCheck")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void resendVerificationEmail()}
            className={modalButtonClasses("secondary", "w-full")}
          >
            {t("verifyEmailResend")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void signOut()}
            className="focus-ring rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-hover hover:text-ink disabled:opacity-60"
          >
            {t("verifyEmailSignOut")}
          </button>
        </div>
      </div>
    </div>
  );
}
