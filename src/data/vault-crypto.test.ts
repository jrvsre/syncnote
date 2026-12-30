import { describe, expect, it } from "vitest";

import { formatRecoveryKey } from "@/domain/vault";

import { createNoteCipher } from "./note-cipher";
import {
  generateRecoveryKey,
  generateVaultKey,
  unwrapVaultKeyWithPassphrase,
  unwrapVaultKeyWithRecovery,
  wrapVaultKey,
} from "./vault-crypto";

describe("vault crypto", () => {
  it("round-trips note payloads and rejects a different key or id", async () => {
    const cipher = await createNoteCipher(generateVaultKey());
    const other = await createNoteCipher(generateVaultKey());
    const ciphertext = await cipher.encryptNote("n1", {
      content: "Secret body",
      marks: [{ type: "bold", start: 0, end: 6 }],
    });

    expect(ciphertext.startsWith("v1.")).toBe(true);
    expect(ciphertext).not.toContain("Secret body");
    await expect(cipher.decryptNote("n1", ciphertext)).resolves.toEqual({
      content: "Secret body",
      marks: [{ type: "bold", start: 0, end: 6 }],
    });
    await expect(other.decryptNote("n1", ciphertext)).rejects.toThrow();
    await expect(cipher.decryptNote("n2", ciphertext)).rejects.toThrow();
  });

  it("wraps the vault key with a passphrase and a recovery key", async () => {
    const vaultKey = generateVaultKey();
    const recoveryKey = generateRecoveryKey();
    const record = await wrapVaultKey({
      vaultKey,
      passphrase: "secret12",
      recoveryKey,
      iterations: 1000,
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    await expect(
      unwrapVaultKeyWithPassphrase(record, "secret12"),
    ).resolves.toEqual(vaultKey);
    await expect(
      unwrapVaultKeyWithRecovery(record, recoveryKey.toLowerCase()),
    ).resolves.toEqual(vaultKey);
    await expect(
      unwrapVaultKeyWithPassphrase(record, "wrong-pass"),
    ).rejects.toThrow();
    expect(formatRecoveryKey(Uint8Array.from({ length: 16 }, () => 1))).toHaveLength(
      32,
    );
  });
});
