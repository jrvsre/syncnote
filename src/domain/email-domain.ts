/**
 * Email format accepted when creating an account with email and password.
 * University, company, and personal domains are all allowed.
 */
export function emailDomain(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  const at = trimmed.lastIndexOf("@");
  if (at <= 0 || at === trimmed.length - 1) return null;
  const domain = trimmed.slice(at + 1);
  if (!domain.includes(".") || domain.startsWith(".") || domain.endsWith(".")) {
    return null;
  }
  return domain;
}

export function isAllowedSignupEmail(email: string): boolean {
  return emailDomain(email) !== null;
}
