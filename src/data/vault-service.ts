import type { NoteCipher } from "./note-cipher";

export type VaultPrepareStatus = "open" | "setup" | "unlock";

export interface VaultPrepareResult {
  status: VaultPrepareStatus;
}

/**
 * Client-side vault that keeps note encryption keys off the server.
 * Firestore only stores wrapped keys; the unwrapped key stays on the device.
 */
export interface VaultService {
  prepare(userId: string): Promise<VaultPrepareResult>;
  /** Holds a new vault in memory and returns the recovery key to show once. */
  beginSetup(userId: string, passphrase: string): Promise<string>;
  /** Writes the wrapped vault after the user confirms they saved the recovery key. */
  confirmSetup(userId: string): Promise<void>;
  unlockWithPassphrase(userId: string, passphrase: string): Promise<void>;
  unlockWithRecoveryKey(userId: string, recoveryKey: string): Promise<void>;
  /** Replaces the vault passphrase while the vault is already open. */
  changePassphrase(
    userId: string,
    currentPassphrase: string,
    nextPassphrase: string,
  ): Promise<void>;
  requireCipher(): NoteCipher;
  isOpen(): boolean;
  /** Drops the in-memory key. The device copy can reopen the same account. */
  lock(): void;
}
