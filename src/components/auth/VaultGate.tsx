"use client";

import { KeyRound, LoaderCircle, Lock } from "lucide-react";
import { useId, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { AppLogo } from "@/components/ui/AppLogo";
import { modalButtonClasses } from "@/components/ui/Modal";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

export function VaultGate() {
  const { t } = useI18n();
  const mode = useNotesStore((state) => state.vaultMode);
  const busy = useNotesStore((state) => state.vaultBusy);
  const error = useNotesStore((state) => state.vaultError);
  const recoveryKey = useNotesStore((state) => state.vaultRecoveryKey);
  const startVaultSetup = useNotesStore((state) => state.startVaultSetup);
  const confirmVaultRecovery = useNotesStore(
    (state) => state.confirmVaultRecovery,
  );
  const unlockVault = useNotesStore((state) => state.unlockVault);
  const unlockVaultWithRecovery = useNotesStore(
    (state) => state.unlockVaultWithRecovery,
  );
  const signOut = useNotesStore((state) => state.signOut);

  const [passphrase, setPassphrase] = useState("");
  const [confirm, setConfirm] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [savedRecovery, setSavedRecovery] = useState(false);
  const passphraseId = useId();
  const confirmId = useId();
  const recoveryId = useId();

  const isSetup = mode === "setup";
  const showingRecovery = Boolean(recoveryKey);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (showingRecovery) {
      if (!savedRecovery) return;
      void confirmVaultRecovery();
      return;
    }
    if (isSetup) {
      void startVaultSetup(passphrase, confirm);
      return;
    }
    if (useRecovery) {
      void unlockVaultWithRecovery(recoveryInput);
      return;
    }
    void unlockVault(passphrase);
  }

  async function copyRecoveryKey() {
    if (!recoveryKey) return;
    try {
      await navigator.clipboard.writeText(recoveryKey);
      toast.success(t("toastVaultRecoveryCopied"));
    } catch {
      toast.error(t("toastCopyFail"));
    }
  }

  return (
    <div className="flex h-dvh items-center justify-center bg-canvas px-5 text-ink">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <AppLogo className="size-10" />
          <div className="flex size-10 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            {isSetup ? (
              <KeyRound className="size-5" strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Lock className="size-5" strokeWidth={1.8} aria-hidden="true" />
            )}
          </div>
        </div>
        <h1 className="mt-4 text-lg font-semibold tracking-tight">
          {showingRecovery
            ? t("vaultRecoveryTitle")
            : isSetup
              ? t("vaultSetupTitle")
              : t("vaultUnlockTitle")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {showingRecovery
            ? t("vaultRecoveryBody")
            : isSetup
              ? t("vaultSetupBody")
              : t("vaultUnlockBody")}
        </p>

        {error && (
          <p role="alert" className="mt-4 text-sm leading-relaxed text-danger">
            {error}
          </p>
        )}

        <form className="mt-5 flex flex-col gap-3" onSubmit={handleSubmit}>
          {showingRecovery && recoveryKey ? (
            <>
              <p className="rounded-xl border border-line bg-canvas px-3 py-3 font-mono text-sm tracking-wide">
                {recoveryKey}
              </p>
              <button
                type="button"
                onClick={() => void copyRecoveryKey()}
                className={modalButtonClasses("secondary", "w-full")}
              >
                {t("vaultCopyRecovery")}
              </button>
              <label className="flex items-start gap-2 text-sm leading-relaxed text-ink">
                <input
                  type="checkbox"
                  checked={savedRecovery}
                  onChange={(event) => setSavedRecovery(event.target.checked)}
                  className="mt-1"
                />
                {t("vaultRecoverySaved")}
              </label>
            </>
          ) : isSetup ? (
            <>
              <label className="text-sm font-medium" htmlFor={passphraseId}>
                {t("vaultPassphrase")}
              </label>
              <input
                id={passphraseId}
                type="password"
                autoComplete="new-password"
                value={passphrase}
                onChange={(event) => setPassphrase(event.target.value)}
                className="focus-ring rounded-lg border border-line bg-canvas px-3 py-2 text-sm"
              />
              <p className="text-xs text-muted">{t("vaultPassphraseHint")}</p>
              <label className="text-sm font-medium" htmlFor={confirmId}>
                {t("vaultPassphraseConfirm")}
              </label>
              <input
                id={confirmId}
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                className="focus-ring rounded-lg border border-line bg-canvas px-3 py-2 text-sm"
              />
            </>
          ) : useRecovery ? (
            <>
              <label className="text-sm font-medium" htmlFor={recoveryId}>
                {t("vaultRecoveryKey")}
              </label>
              <input
                id={recoveryId}
                type="text"
                autoComplete="off"
                value={recoveryInput}
                onChange={(event) => setRecoveryInput(event.target.value)}
                className="focus-ring rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-sm"
              />
            </>
          ) : (
            <>
              <label className="text-sm font-medium" htmlFor={passphraseId}>
                {t("vaultPassphrase")}
              </label>
              <input
                id={passphraseId}
                type="password"
                autoComplete="current-password"
                value={passphrase}
                onChange={(event) => setPassphrase(event.target.value)}
                className="focus-ring rounded-lg border border-line bg-canvas px-3 py-2 text-sm"
              />
            </>
          )}

          <button
            type="submit"
            disabled={busy || (showingRecovery && !savedRecovery)}
            className={modalButtonClasses("primary", "w-full")}
          >
            {busy && (
              <LoaderCircle
                className="size-4 animate-spin"
                strokeWidth={2}
                aria-hidden="true"
              />
            )}
            {showingRecovery
              ? t("vaultOpenNotes")
              : isSetup
                ? t("vaultCreate")
                : t("vaultUnlock")}
          </button>
        </form>

        {!isSetup && !showingRecovery && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setUseRecovery((value) => !value)}
            className="focus-ring mt-3 w-full rounded-lg px-3 py-2 text-sm font-medium text-accent hover:bg-hover"
          >
            {useRecovery ? t("vaultUsePassphrase") : t("vaultUseRecovery")}
          </button>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void signOut()}
          className="focus-ring mt-1 w-full rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-hover hover:text-ink disabled:opacity-60"
        >
          {t("verifyEmailSignOut")}
        </button>
      </div>
    </div>
  );
}
