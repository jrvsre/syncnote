import { readLanguagePreference, t } from "@/lib/i18n";
import type { MessageKey } from "@/lib/i18n";

const AUTH_ERROR_KEYS: Record<string, MessageKey> = {
  "auth/invalid-email": "authInvalidEmail",
  "auth/missing-password": "authMissingPassword",
  "auth/weak-password": "authWeakPassword",
  "auth/email-already-in-use": "authEmailInUse",
  "auth/invalid-credential": "authInvalidCredential",
  "auth/wrong-password": "authInvalidCredential",
  "auth/user-not-found": "authInvalidCredential",
  "auth/too-many-requests": "authTooManyRequests",
  "auth/user-disabled": "authUserDisabled",
  "auth/popup-blocked": "authPopupBlocked",
  "auth/popup-closed-by-user": "authPopupClosed",
  "auth/cancelled-popup-request": "authPopupClosed",
  "auth/account-exists-with-different-credential": "authDifferentCredential",
  "auth/network-request-failed": "authNetwork",
  "auth/operation-not-allowed": "authNotAllowed",
  "auth/unauthorized-domain": "authUnauthorizedDomain",
  "auth/credential-already-in-use": "authCredentialInUse",
  "auth/missing-email": "authMissingEmail",
  "auth/expired-action-code": "authResetLinkInvalid",
  "auth/invalid-action-code": "authResetLinkInvalid",
};

export function getAuthErrorCode(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }
  return "";
}

export function authErrorMessage(error: unknown, fallback: string): string {
  const code = getAuthErrorCode(error);
  const key = AUTH_ERROR_KEYS[code];
  if (!key) return fallback;
  return t(readLanguagePreference(), key);
}
