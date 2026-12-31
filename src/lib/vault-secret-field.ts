/**
 * Vault passphrases are secrets, but they are not the account sign-in
 * password. These attributes keep the browser password manager from
 * treating the field as a login credential and offering to replace the
 * saved password.
 */
export const VAULT_SECRET_FIELD = {
  type: "text",
  autoComplete: "off",
  autoCapitalize: "none",
  autoCorrect: "off",
  spellCheck: false,
  "data-1p-ignore": "true",
  "data-lpignore": "true",
  "data-bwignore": "true",
  "data-form-type": "other",
} as const;

export const VAULT_SECRET_FIELD_CLASS = "vault-secret-input";
