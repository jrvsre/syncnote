import { isAcceptableSignupPassword } from "./password";

/** AES-256 vault key length in bytes. */
export const VAULT_KEY_BYTES = 32;

/** Recovery key entropy in bytes (128-bit). */
export const RECOVERY_KEY_BYTES = 16;

/** Production PBKDF2 iterations for wrapping the vault key. */
export const VAULT_KDF_ITERATIONS = 600_000;

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/**
 * A vault passphrase is independent of the account password so Google
 * sign-in can still open encrypted notes. Same strength as a new password.
 */
export function isAcceptableVaultPassphrase(passphrase: string): boolean {
  return isAcceptableSignupPassword(passphrase);
}

/** Formats a recovery key as Crockford Base32 groups of four. */
export function formatRecoveryKey(bytes: Uint8Array): string {
  if (bytes.length !== RECOVERY_KEY_BYTES) {
    throw new Error("A recovery key must be 16 bytes.");
  }
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += CROCKFORD[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += CROCKFORD[(value << (5 - bits)) & 31];
  }
  return output.match(/.{1,4}/g)?.join("-") ?? output;
}

/**
 * Normalizes a typed recovery key: strips separators, uppercases, and
 * maps Crockford lookalikes. Returns null when the key is not 26 symbols.
 */
export function normalizeRecoveryKey(input: string): string | null {
  const compact = input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/[IL]/g, "1")
    .replace(/O/g, "0");
  if (compact.length !== 26) return null;
  for (const char of compact) {
    if (!CROCKFORD.includes(char)) return null;
  }
  return compact;
}

export function isValidRecoveryKey(input: string): boolean {
  return normalizeRecoveryKey(input) !== null;
}
