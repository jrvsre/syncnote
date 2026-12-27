/**
 * Consumer email domains accepted when creating an account with email and
 * password. A random domain is rejected even if it ends in .com, .es or .co.
 * Regional variants of the same provider are included.
 */
export const ALLOWED_SIGNUP_EMAIL_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "hotmail.es",
  "hotmail.co.uk",
  "hotmail.fr",
  "hotmail.com.mx",
  "hotmail.com.co",
  "hotmail.com.ar",
  "outlook.com",
  "outlook.es",
  "outlook.com.co",
  "outlook.com.mx",
  "live.com",
  "live.com.mx",
  "msn.com",
  "yahoo.com",
  "yahoo.es",
  "yahoo.com.mx",
  "yahoo.com.co",
  "yahoo.com.ar",
  "ymail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "proton.me",
  "protonmail.com",
  "protonmail.ch",
  "aol.com",
  "gmx.com",
  "gmx.es",
  "gmx.net",
  "zoho.com",
  "mail.com",
] as const;

const ALLOWED = new Set<string>(ALLOWED_SIGNUP_EMAIL_DOMAINS);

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
  const domain = emailDomain(email);
  return domain !== null && ALLOWED.has(domain);
}
