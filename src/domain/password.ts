/** Minimum length for a new account password. */
export const MIN_SIGNUP_PASSWORD_LENGTH = 8;

/**
 * A new password needs at least 8 characters, one letter and one number.
 * Symbols are optional: this app stores notes, not payment data.
 */
export function isAcceptableSignupPassword(password: string): boolean {
  return (
    password.length >= MIN_SIGNUP_PASSWORD_LENGTH &&
    /[A-Za-z]/.test(password) &&
    /\d/.test(password)
  );
}
