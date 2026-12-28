"use client";

import { CircleAlert, CircleCheck, Cloud, LoaderCircle, Lock, Mail } from "lucide-react";
import { useId, useState } from "react";
import type { FormEvent } from "react";

import { Modal, modalButtonClasses } from "@/components/ui/Modal";
import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.11A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.11V7.05H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.95l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.36c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 7.29 9.14 5.36 12 5.36Z"
      />
    </svg>
  );
}

export function AuthDialog() {
  const open = useNotesStore((state) => state.authModalOpen);
  const mode = useNotesStore((state) => state.authModalMode);
  const busy = useNotesStore((state) => state.authBusy);
  const error = useNotesStore((state) => state.authError);
  const notice = useNotesStore((state) => state.authNotice);
  const closeAuthModal = useNotesStore((state) => state.closeAuthModal);
  const setAuthModalMode = useNotesStore((state) => state.setAuthModalMode);
  const signInWithGoogle = useNotesStore((state) => state.signInWithGoogle);
  const signInWithEmail = useNotesStore((state) => state.signInWithEmail);
  const signUpWithEmail = useNotesStore((state) => state.signUpWithEmail);
  const sendPasswordReset = useNotesStore((state) => state.sendPasswordReset);
  const { t } = useI18n();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const emailId = useId();
  const passwordId = useId();
  const titleId = useId();

  const isSignUp = mode === "signup";
  const isReset = mode === "reset";

  function handleClose() {
    if (busy) return;
    setPassword("");
    closeAuthModal();
  }

  function switchMode(next: "signin" | "signup" | "reset") {
    setPassword("");
    setAuthModalMode(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (isReset) {
      void sendPasswordReset(email);
      return;
    }
    if (isSignUp) {
      void signUpWithEmail(email, password);
    } else {
      void signInWithEmail(email, password);
    }
  }

  const title = isReset
    ? t("resetTitle")
    : isSignUp
      ? t("signUpTitle")
      : t("signInTitle");
  const body = isReset
    ? t("resetBody")
    : isSignUp
      ? t("signUpBody")
      : t("signInBody");

  return (
    <Modal open={open} onClose={handleClose} labelledBy={titleId}>
      <div className="flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <Cloud className="size-6" strokeWidth={1.8} aria-hidden="true" />
      </div>

      <h2
        id={titleId}
        className="mt-4 pr-6 text-lg font-semibold tracking-tight text-ink"
      >
        {title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>

      {!isReset && (
        <>
          <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-raised p-1">
            <button
              type="button"
              aria-pressed={!isSignUp}
              onClick={() => switchMode("signin")}
              disabled={busy}
              className={cn(
                "focus-ring h-8 rounded-lg text-xs font-medium transition-colors disabled:opacity-60",
                !isSignUp
                  ? "bg-surface text-ink shadow-sm"
                  : "text-muted hover:text-ink",
              )}
            >
              {t("signIn")}
            </button>
            <button
              type="button"
              aria-pressed={isSignUp}
              onClick={() => switchMode("signup")}
              disabled={busy}
              className={cn(
                "focus-ring h-8 rounded-lg text-xs font-medium transition-colors disabled:opacity-60",
                isSignUp
                  ? "bg-surface text-ink shadow-sm"
                  : "text-muted hover:text-ink",
              )}
            >
              {t("signUp")}
            </button>
          </div>

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            disabled={busy}
            className="focus-ring mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface text-sm font-medium text-ink-soft transition-colors hover:bg-hover hover:text-ink disabled:pointer-events-none disabled:opacity-50"
          >
            <GoogleGlyph />
            {t("continueGoogle")}
          </button>

          <div className="my-4 flex items-center gap-3 text-[11px] text-muted">
            <span className="h-px flex-1 bg-line" />
            {t("orEmail")}
            <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className={cn("space-y-3", isReset && "mt-5")}>
        <div className="space-y-1.5">
          <label
            htmlFor={emailId}
            className="flex items-center gap-1.5 text-xs font-medium text-ink-soft"
          >
            <Mail className="size-3.5 text-muted" strokeWidth={1.9} aria-hidden="true" />
            {t("email")}
          </label>
          <input
            id={emailId}
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t("emailPlaceholder")}
            disabled={busy}
            className="focus-ring h-10 w-full rounded-xl border border-line bg-raised px-3 text-sm text-ink placeholder:text-muted/70 transition-colors focus:border-accent disabled:opacity-60"
          />
        </div>

        {!isReset && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor={passwordId}
                className="flex items-center gap-1.5 text-xs font-medium text-ink-soft"
              >
                <Lock className="size-3.5 text-muted" strokeWidth={1.9} aria-hidden="true" />
                {t("password")}
              </label>
              {!isSignUp && (
                <button
                  type="button"
                  onClick={() => switchMode("reset")}
                  disabled={busy}
                  className="focus-ring rounded text-xs font-medium text-accent underline-offset-2 hover:underline disabled:opacity-60"
                >
                  {t("forgotPassword")}
                </button>
              )}
            </div>
            <input
              id={passwordId}
              type="password"
              autoComplete={isSignUp ? "new-password" : "current-password"}
              required
              minLength={isSignUp ? 8 : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={isSignUp ? t("passwordMin") : t("passwordPlaceholder")}
              disabled={busy}
              className="focus-ring h-10 w-full rounded-xl border border-line bg-raised px-3 text-sm text-ink placeholder:text-muted/70 transition-colors focus:border-accent disabled:opacity-60"
            />
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-xs leading-relaxed break-words text-danger"
          >
            <CircleAlert
              className="mt-0.5 size-3.5 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>{error}</span>
          </p>
        )}

        {notice && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-xl border border-success/25 bg-success-soft px-3 py-2 text-xs leading-relaxed break-words text-success"
          >
            <CircleCheck
              className="mt-0.5 size-3.5 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>{notice}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className={modalButtonClasses("primary", "w-full")}
        >
          {busy && (
            <LoaderCircle
              className="size-4 animate-spin"
              strokeWidth={2}
              aria-hidden="true"
            />
          )}
          {isReset
            ? t("sendResetLink")
            : isSignUp
              ? t("createFreeAccount")
              : t("enter")}
        </button>
      </form>

      {!isReset && (
        <p className="mt-4 text-xs leading-relaxed text-muted">
          {isSignUp ? t("signUpMigrate") : t("signInMigrate")}
        </p>
      )}

      <p className="mt-3 text-center text-xs text-muted">
        {isReset ? (
          <button
            type="button"
            onClick={() => switchMode("signin")}
            disabled={busy}
            className="focus-ring rounded font-medium text-accent underline-offset-2 hover:underline disabled:opacity-60"
          >
            {t("backToSignIn")}
          </button>
        ) : (
          <>
            {isSignUp ? t("alreadyHaveAccountQuestion") : t("noAccountQuestion")}{" "}
            <button
              type="button"
              onClick={() => switchMode(isSignUp ? "signin" : "signup")}
              disabled={busy}
              className="focus-ring rounded font-medium text-accent underline-offset-2 hover:underline disabled:opacity-60"
            >
              {isSignUp ? t("signInTitle") : t("createOneFree")}
            </button>
          </>
        )}
      </p>
    </Modal>
  );
}
