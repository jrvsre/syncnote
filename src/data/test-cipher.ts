import { createNoteCipher } from "./note-cipher";
import type { NoteCipher } from "./note-cipher";

/** Deterministic 32-byte key for unit tests. Never use in production. */
export const TEST_VAULT_KEY = Uint8Array.from(
  { length: 32 },
  (_, index) => index + 1,
);

let cached: NoteCipher | null = null;

export async function getTestNoteCipher(): Promise<NoteCipher> {
  if (!cached) cached = await createNoteCipher(TEST_VAULT_KEY);
  return cached;
}
