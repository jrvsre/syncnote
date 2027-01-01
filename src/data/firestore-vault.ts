import {
  isAcceptableVaultPassphrase,
  isValidRecoveryKey,
  VAULT_KDF_ITERATIONS,
} from "@/domain/vault";

import type { DeviceVaultStore } from "./device-vault-store";
import type { FirestoreDriver } from "./firestore-driver";
import { createNoteCipher } from "./note-cipher";
import type { NoteCipher } from "./note-cipher";
import {
  generateRecoveryKey,
  generateVaultKey,
  parseWrappedVaultRecord,
  rewrapVaultPassphrase,
  unwrapVaultKeyWithPassphrase,
  unwrapVaultKeyWithRecovery,
  wrapVaultKey,
} from "./vault-crypto";
import type { WrappedVaultRecord } from "./vault-crypto";
import type { VaultPrepareResult, VaultService } from "./vault-service";

interface PendingSetup {
  userId: string;
  passphrase: string;
  recoveryKey: string;
  vaultKey: Uint8Array;
}

export interface FirestoreVaultServiceOptions {
  iterations?: number;
  now?: () => string;
}

function vaultPath(userId: string): string {
  return `users/${userId}/vault`;
}

/**
 * Stores wrapped vault keys in `users/{uid}/vault/main`.
 * The unwrapped key never goes to Firestore.
 */
export class FirestoreVaultService implements VaultService {
  private cipher: NoteCipher | null = null;
  private pending: PendingSetup | null = null;
  private readonly iterations: number;
  private readonly now: () => string;

  constructor(
    private readonly driver: FirestoreDriver,
    private readonly device: DeviceVaultStore,
    options: FirestoreVaultServiceOptions = {},
  ) {
    this.iterations = options.iterations ?? VAULT_KDF_ITERATIONS;
    this.now = options.now ?? (() => new Date().toISOString());
  }

  isOpen(): boolean {
    return this.cipher !== null;
  }

  lock(): void {
    this.cipher = null;
    this.pending = null;
  }

  requireCipher(): NoteCipher {
    if (!this.cipher) {
      throw new Error("The note vault is locked.");
    }
    return this.cipher;
  }

  async prepare(userId: string): Promise<VaultPrepareResult> {
    this.pending = null;
    const deviceKey = await this.device.load(userId);
    if (deviceKey && deviceKey.length === 32) {
      await this.open(deviceKey);
      return { status: "open" };
    }
    const record = await this.readRecord(userId);
    return { status: record ? "unlock" : "setup" };
  }

  async beginSetup(userId: string, passphrase: string): Promise<string> {
    if (!isAcceptableVaultPassphrase(passphrase)) {
      throw new Error("The vault passphrase is not valid.");
    }
    const existing = await this.readRecord(userId);
    if (existing) {
      throw new Error("This account already has a vault.");
    }
    const recoveryKey = generateRecoveryKey();
    this.pending = {
      userId,
      passphrase,
      recoveryKey,
      vaultKey: generateVaultKey(),
    };
    return recoveryKey;
  }

  async confirmSetup(userId: string): Promise<void> {
    const pending = this.pending;
    if (!pending || pending.userId !== userId) {
      throw new Error("There is no vault setup to confirm.");
    }
    const record = await wrapVaultKey({
      vaultKey: pending.vaultKey,
      passphrase: pending.passphrase,
      recoveryKey: pending.recoveryKey,
      iterations: this.iterations,
      createdAt: this.now(),
    });
    await this.driver.set(vaultPath(userId), "main", { ...record });
    await this.device.save(userId, pending.vaultKey);
    await this.open(pending.vaultKey);
    this.pending = null;
  }

  async unlockWithPassphrase(userId: string, passphrase: string): Promise<void> {
    const record = await this.requireRecord(userId);
    let vaultKey: Uint8Array;
    try {
      vaultKey = await unwrapVaultKeyWithPassphrase(record, passphrase);
    } catch {
      throw new Error("The vault passphrase is incorrect.");
    }
    await this.device.save(userId, vaultKey);
    await this.open(vaultKey);
  }

  async changePassphrase(
    userId: string,
    currentPassphrase: string,
    nextPassphrase: string,
  ): Promise<void> {
    if (!this.cipher) {
      throw new Error("The note vault is locked.");
    }
    if (!isAcceptableVaultPassphrase(nextPassphrase)) {
      throw new Error("The vault passphrase is not valid.");
    }
    const record = await this.requireRecord(userId);
    let vaultKey: Uint8Array;
    try {
      vaultKey = await unwrapVaultKeyWithPassphrase(record, currentPassphrase);
    } catch {
      throw new Error("The vault passphrase is incorrect.");
    }
    const next = await rewrapVaultPassphrase({
      record,
      vaultKey,
      passphrase: nextPassphrase,
    });
    await this.driver.set(vaultPath(userId), "main", { ...next });
    await this.device.save(userId, vaultKey);
  }

  async unlockWithRecoveryKey(userId: string, recoveryKey: string): Promise<void> {
    if (!isValidRecoveryKey(recoveryKey)) {
      throw new Error("The recovery key is not valid.");
    }
    const record = await this.requireRecord(userId);
    let vaultKey: Uint8Array;
    try {
      vaultKey = await unwrapVaultKeyWithRecovery(record, recoveryKey);
    } catch {
      throw new Error("The recovery key is incorrect.");
    }
    await this.device.save(userId, vaultKey);
    await this.open(vaultKey);
  }

  private async open(vaultKey: Uint8Array): Promise<void> {
    this.cipher = await createNoteCipher(vaultKey);
  }

  private async readRecord(userId: string): Promise<WrappedVaultRecord | null> {
    const doc = await this.driver.get(vaultPath(userId), "main");
    if (!doc) return null;
    const record = parseWrappedVaultRecord(doc.data);
    if (!record) {
      throw new Error("The vault record is invalid.");
    }
    return record;
  }

  private async requireRecord(userId: string): Promise<WrappedVaultRecord> {
    const record = await this.readRecord(userId);
    if (!record) {
      throw new Error("This account does not have a vault yet.");
    }
    return record;
  }
}
