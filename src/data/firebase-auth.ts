import {
  createUserWithEmailAndPassword,
  deleteUser,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from "firebase/auth";
import type { User } from "firebase/auth";

import { readLanguagePreference, t } from "@/lib/i18n";

import { authErrorMessage, getAuthErrorCode } from "./auth-errors";
import type { AuthService, AuthUser } from "./auth-service";
import { getFirebaseAuth } from "./firebase-client";

function toIso(value: string | undefined): string | null {
  const time = value ? Date.parse(value) : Number.NaN;
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function toAuthUser(user: User): AuthUser {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    createdAt: toIso(user.metadata.creationTime),
    lastSignInAt: toIso(user.metadata.lastSignInTime),
    provider: user.providerData[0]?.providerId ?? null,
  };
}

function isMobileBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

/**
 * Firebase Authentication implementation (Google + email/password).
 *
 * Popups are used on desktop; mobile browsers use the redirect flow, which
 * is more reliable there (and falls back to redirect if a popup is blocked).
 */
export class FirebaseAuthService implements AuthService {
  subscribe(
    listener: (user: AuthUser | null) => void,
    onError?: (message: string) => void,
  ): () => void {
    const auth = getFirebaseAuth();

    // Completes or surfaces errors from a redirect sign-in. The session
    // itself is delivered by onAuthStateChanged below.
    void getRedirectResult(auth).catch((error: unknown) => {
      onError?.(
        authErrorMessage(
          error,
          t(readLanguagePreference(), "toastGoogleSignIn"),
        ),
      );
    });

    return onAuthStateChanged(auth, (user) => {
      listener(user ? toAuthUser(user) : null);
    });
  }

  async signInWithGoogle(): Promise<void> {
    const auth = getFirebaseAuth();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      if (isMobileBrowser()) {
        await signInWithRedirect(auth, provider);
        return;
      }

      try {
        await signInWithPopup(auth, provider);
      } catch (error) {
        const code = getAuthErrorCode(error);
        if (
          code === "auth/popup-blocked" ||
          code === "auth/operation-not-supported-in-this-environment"
        ) {
          await signInWithRedirect(auth, provider);
          return;
        }
        throw error;
      }
    } catch (error) {
      throw new Error(
        authErrorMessage(error, t(readLanguagePreference(), "toastGoogleStart")),
      );
    }
  }

  async signInWithEmail(email: string, password: string): Promise<void> {
    try {
      await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
    } catch (error) {
      throw new Error(
        authErrorMessage(error, t(readLanguagePreference(), "toastSignIn")),
      );
    }
  }

  async signUpWithEmail(email: string, password: string): Promise<void> {
    try {
      await createUserWithEmailAndPassword(
        getFirebaseAuth(),
        email.trim(),
        password,
      );
    } catch (error) {
      throw new Error(
        authErrorMessage(error, t(readLanguagePreference(), "toastSignUp")),
      );
    }
  }

  async sendPasswordResetEmail(email: string): Promise<void> {
    const auth = getFirebaseAuth();
    auth.languageCode = readLanguagePreference();
    try {
      await sendPasswordResetEmail(auth, email.trim(), {
        url:
          typeof window === "undefined"
            ? "https://syncnote-live.vercel.app"
            : window.location.origin,
      });
    } catch (error) {
      // Keep the same outcome whether or not the account exists.
      if (getAuthErrorCode(error) === "auth/user-not-found") return;
      throw new Error(
        authErrorMessage(
          error,
          t(readLanguagePreference(), "toastPasswordReset"),
        ),
      );
    }
  }

  async deleteCurrentUser(): Promise<void> {
    const user = getFirebaseAuth().currentUser;
    if (!user) return;
    await deleteUser(user);
  }

  async signOut(): Promise<void> {
    try {
      await firebaseSignOut(getFirebaseAuth());
    } catch (error) {
      throw new Error(
        authErrorMessage(error, t(readLanguagePreference(), "toastSignOut")),
      );
    }
  }
}
