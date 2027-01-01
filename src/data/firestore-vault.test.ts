import { describe, expect, it } from "vitest";

import { MemoryDeviceVaultStore } from "./device-vault-store";
import { FirestoreVaultService } from "./firestore-vault";
import { MemoryFirestoreDriver } from "./MemoryFirestoreDriver";

function createVault() {
  const driver = new MemoryFirestoreDriver();
  const device = new MemoryDeviceVaultStore();
  const vault = new FirestoreVaultService(driver, device, {
    iterations: 1000,
    now: () => "2026-01-01T00:00:00.000Z",
  });
  return { driver, device, vault };
}

describe("FirestoreVaultService", () => {
  it("asks for setup, then unlocks from the device key", async () => {
    const { driver, vault } = createVault();
    expect(await vault.prepare("user-1")).toEqual({ status: "setup" });

    const recoveryKey = await vault.beginSetup("user-1", "secret12");
    expect(recoveryKey).toMatch(/-/);
    expect(driver.dump("users/user-1/vault")).toEqual({});

    await vault.confirmSetup("user-1");
    expect(vault.isOpen()).toBe(true);
    const stored = driver.dump("users/user-1/vault").main;
    expect(stored).toMatchObject({ version: 1, kdf: "PBKDF2" });
    expect(JSON.stringify(stored)).not.toContain("secret12");
    expect(JSON.stringify(stored)).not.toContain(recoveryKey.replace(/-/g, ""));

    vault.lock();
    expect(await vault.prepare("user-1")).toEqual({ status: "open" });
  });

  it("unlocks with the passphrase or the recovery key on a new device", async () => {
    const first = createVault();
    await first.vault.prepare("user-1");
    const recoveryKey = await first.vault.beginSetup("user-1", "secret12");
    await first.vault.confirmSetup("user-1");

    const secondDriver = first.driver;
    const locked = new FirestoreVaultService(
      secondDriver,
      new MemoryDeviceVaultStore(),
      { iterations: 1000 },
    );
    expect(await locked.prepare("user-1")).toEqual({ status: "unlock" });
    await expect(locked.unlockWithPassphrase("user-1", "nope")).rejects.toThrow(
      "incorrect",
    );
    await locked.unlockWithPassphrase("user-1", "secret12");
    expect(locked.isOpen()).toBe(true);

    const third = new FirestoreVaultService(
      secondDriver,
      new MemoryDeviceVaultStore(),
      { iterations: 1000 },
    );
    await third.prepare("user-1");
    await third.unlockWithRecoveryKey("user-1", recoveryKey);
    expect(third.isOpen()).toBe(true);
  });

  it("changes the vault passphrase and keeps the recovery key", async () => {
    const { vault } = createVault();
    await vault.prepare("user-1");
    const recoveryKey = await vault.beginSetup("user-1", "secret12");
    await vault.confirmSetup("user-1");
    await vault.changePassphrase("user-1", "secret12", "secret34");
    vault.lock();

    const next = createVault();
    // Reuse is not possible across helpers; unlock against the same service
    // after locking this instance.
    await expect(
      vault.unlockWithPassphrase("user-1", "secret12"),
    ).rejects.toThrow("incorrect");
    await vault.unlockWithPassphrase("user-1", "secret34");
    expect(vault.isOpen()).toBe(true);
    vault.lock();
    await vault.unlockWithRecoveryKey("user-1", recoveryKey);
    expect(vault.isOpen()).toBe(true);
    expect(next).toBeDefined();
  });
});
