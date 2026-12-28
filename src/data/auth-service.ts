/**
 * Minimal authentication contract consumed by the store and UI.
 *
 * The Firebase SDK is only imported by implementations inside `src/data/`
 * (see `firebase-auth.ts`). Tests can provide a deterministic fake.
 */
export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  /** ISO time the account was created, when the provider reports it. */
  createdAt?: string | null;
  lastSignInAt?: string | null;
  provider?: string | null;
}

export interface AuthService {
  /**
   * Subscribes to session changes; returns an unsubscribe function.
   * `onError` receives user-facing messages for failures that happen outside
   * a direct sign-in call (for example a Google redirect that comes back
   * with an unauthorized domain).
   */
  subscribe(
    listener: (user: AuthUser | null) => void,
    onError?: (message: string) => void,
  ): () => void;
  signInWithGoogle(): Promise<void>;
  signInWithEmail(email: string, password: string): Promise<void>;
  signUpWithEmail(email: string, password: string): Promise<void>;
  /**
   * Sends a password-reset email for an email/password account.
   * Callers should treat a missing account the same as a successful send
   * so the UI does not reveal whether the address is registered.
   */
  sendPasswordResetEmail(email: string): Promise<void>;
  signOut(): Promise<void>;
  /** Deletes the signed-in Auth user. Used after a 12-month inactivity wipe. */
  deleteCurrentUser?(): Promise<void>;
}
