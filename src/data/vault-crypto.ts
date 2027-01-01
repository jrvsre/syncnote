import {
  RECOVERY_KEY_BYTES,
  VAULT_KDF_ITERATIONS,
  VAULT_KEY_BYTES,
  formatRecoveryKey,
  normalizeRecoveryKey,
} from "@/domain/vault";

import {
  asBufferSource,
  base64ToBytes,
  bytesToBase64,
  concatBytes,
  randomBytes,
  utf8Bytes,
  utf8Text,
} from "./bytes";

const CIPHER_PREFIX = "v1.";
const AES_GCM_IV_BYTES = 12;
const WRAP_AAD = utf8Bytes("syncnote:vault-key");

export interface WrappedVaultRecord {
  version: 1;
  kdf: "PBKDF2";
  hash: "SHA-256";
  iterations: number;
  passphraseSalt: string;
  recoverySalt: string;
  wrappedWithPassphrase: string;
  wrappedWithRecovery: string;
  createdAt: string;
}

export function isCiphertext(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(CIPHER_PREFIX);
}

async function importAesKey(raw: Uint8Array, extractable: boolean): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", asBufferSource(raw), "AES-GCM", extractable, [
    "encrypt",
    "decrypt",
  ]);
}

async function deriveWrappingKey(
  secret: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    utf8Bytes(secret),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: asBufferSource(salt),
      iterations,
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function encryptBytes(
  key: CryptoKey,
  plaintext: Uint8Array,
  aad: Uint8Array,
): Promise<string> {
  const iv = randomBytes(AES_GCM_IV_BYTES);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: asBufferSource(iv), additionalData: asBufferSource(aad) },
      key,
      asBufferSource(plaintext),
    ),
  );
  return CIPHER_PREFIX + bytesToBase64(concatBytes(iv, cipher));
}

async function decryptBytes(
  key: CryptoKey,
  payload: string,
  aad: Uint8Array,
): Promise<Uint8Array> {
  if (!isCiphertext(payload)) {
    throw new Error("The encrypted payload is not valid.");
  }
  const packed = base64ToBytes(payload.slice(CIPHER_PREFIX.length));
  if (packed.length <= AES_GCM_IV_BYTES) {
    throw new Error("The encrypted payload is not valid.");
  }
  const iv = packed.slice(0, AES_GCM_IV_BYTES);
  const cipher = packed.slice(AES_GCM_IV_BYTES);
  const plain = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: asBufferSource(iv),
      additionalData: asBufferSource(aad),
    },
    key,
    asBufferSource(cipher),
  );
  return new Uint8Array(plain);
}

export async function encryptText(
  rawKey: Uint8Array,
  plaintext: string,
  aad: string,
): Promise<string> {
  const key = await importAesKey(rawKey, false);
  return encryptBytes(key, utf8Bytes(plaintext), utf8Bytes(aad));
}

export async function decryptText(
  rawKey: Uint8Array,
  payload: string,
  aad: string,
): Promise<string> {
  const key = await importAesKey(rawKey, false);
  return utf8Text(await decryptBytes(key, payload, utf8Bytes(aad)));
}

export function generateVaultKey(): Uint8Array {
  return randomBytes(VAULT_KEY_BYTES);
}

export function generateRecoveryKey(): string {
  return formatRecoveryKey(randomBytes(RECOVERY_KEY_BYTES));
}

export async function wrapVaultKey(options: {
  vaultKey: Uint8Array;
  passphrase: string;
  recoveryKey: string;
  iterations?: number;
  createdAt: string;
}): Promise<WrappedVaultRecord> {
  const iterations = options.iterations ?? VAULT_KDF_ITERATIONS;
  const passphraseSalt = randomBytes(16);
  const recoverySalt = randomBytes(16);
  const normalizedRecovery = normalizeRecoveryKey(options.recoveryKey);
  if (!normalizedRecovery) {
    throw new Error("The recovery key is not valid.");
  }
  const passphraseKey = await deriveWrappingKey(
    options.passphrase,
    passphraseSalt,
    iterations,
  );
  const recoveryWrapKey = await deriveWrappingKey(
    normalizedRecovery,
    recoverySalt,
    iterations,
  );
  return {
    version: 1,
    kdf: "PBKDF2",
    hash: "SHA-256",
    iterations,
    passphraseSalt: bytesToBase64(passphraseSalt),
    recoverySalt: bytesToBase64(recoverySalt),
    wrappedWithPassphrase: await encryptBytes(
      passphraseKey,
      options.vaultKey,
      WRAP_AAD,
    ),
    wrappedWithRecovery: await encryptBytes(
      recoveryWrapKey,
      options.vaultKey,
      WRAP_AAD,
    ),
    createdAt: options.createdAt,
  };
}

/** Re-wraps an unlocked vault key with a new passphrase. Recovery stays the same. */
export async function rewrapVaultPassphrase(options: {
  record: WrappedVaultRecord;
  vaultKey: Uint8Array;
  passphrase: string;
}): Promise<WrappedVaultRecord> {
  const passphraseSalt = randomBytes(16);
  const passphraseKey = await deriveWrappingKey(
    options.passphrase,
    passphraseSalt,
    options.record.iterations,
  );
  return {
    ...options.record,
    passphraseSalt: bytesToBase64(passphraseSalt),
    wrappedWithPassphrase: await encryptBytes(
      passphraseKey,
      options.vaultKey,
      WRAP_AAD,
    ),
  };
}

export async function unwrapVaultKeyWithPassphrase(
  record: WrappedVaultRecord,
  passphrase: string,
): Promise<Uint8Array> {
  const key = await deriveWrappingKey(
    passphrase,
    base64ToBytes(record.passphraseSalt),
    record.iterations,
  );
  return decryptBytes(key, record.wrappedWithPassphrase, WRAP_AAD);
}

export async function unwrapVaultKeyWithRecovery(
  record: WrappedVaultRecord,
  recoveryKey: string,
): Promise<Uint8Array> {
  const normalized = normalizeRecoveryKey(recoveryKey);
  if (!normalized) {
    throw new Error("The recovery key is not valid.");
  }
  const key = await deriveWrappingKey(
    normalized,
    base64ToBytes(record.recoverySalt),
    record.iterations,
  );
  return decryptBytes(key, record.wrappedWithRecovery, WRAP_AAD);
}

export function parseWrappedVaultRecord(
  data: Record<string, unknown>,
): WrappedVaultRecord | null {
  if (
    data.version !== 1 ||
    data.kdf !== "PBKDF2" ||
    data.hash !== "SHA-256" ||
    typeof data.iterations !== "number" ||
    !Number.isInteger(data.iterations) ||
    data.iterations < 1 ||
    typeof data.passphraseSalt !== "string" ||
    typeof data.recoverySalt !== "string" ||
    !isCiphertext(data.wrappedWithPassphrase) ||
    !isCiphertext(data.wrappedWithRecovery) ||
    typeof data.createdAt !== "string"
  ) {
    return null;
  }
  return {
    version: 1,
    kdf: "PBKDF2",
    hash: "SHA-256",
    iterations: data.iterations,
    passphraseSalt: data.passphraseSalt,
    recoverySalt: data.recoverySalt,
    wrappedWithPassphrase: data.wrappedWithPassphrase,
    wrappedWithRecovery: data.wrappedWithRecovery,
    createdAt: data.createdAt,
  };
}
