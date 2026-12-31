# 0038 — Keep the vault passphrase out of the browser password manager

- **Status:** accepted
- **Date:** 2026-12-31

## Context

The unlock form marked the vault passphrase as `type="password"` with
`autocomplete="current-password"`. Setup used `autocomplete="new-password"`.
Chrome and Google Password Manager treat those fields as the account
sign-in password. After unlock, the browser offered to replace the saved
login password with the vault passphrase. Accepting that offer would
break later autofill of the real sign-in credentials.

## Decision

Vault passphrase fields are masked text inputs with `autocomplete="off"`.
They are not `type="password"` and they do not use the login autocomplete
tokens `current-password` or `new-password`. The sign-in form keeps those
tokens.

## Consequences

- Unlock and setup no longer look like a password change to the browser.
- The passphrase stays visually hidden with `-webkit-text-security`.
- A recovery key stays a plain text field, because it is typed in groups
  and is not a password-manager credential.
