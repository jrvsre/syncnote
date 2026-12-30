import { describe, expect, it } from "vitest";

import {
  formatRecoveryKey,
  isAcceptableVaultPassphrase,
  isValidRecoveryKey,
  normalizeRecoveryKey,
} from "./vault";

describe("vault domain", () => {
  it("accepts a vault passphrase with the same strength as a new password", () => {
    expect(isAcceptableVaultPassphrase("secret12")).toBe(true);
    expect(isAcceptableVaultPassphrase("short1")).toBe(false);
    expect(isAcceptableVaultPassphrase("password")).toBe(false);
  });

  it("formats and normalizes a 16-byte recovery key", () => {
    const bytes = Uint8Array.from({ length: 16 }, (_, index) => index);
    const formatted = formatRecoveryKey(bytes);
    expect(formatted).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){5}-[0-9A-HJKMNP-TV-Z]{2}$/);
    expect(normalizeRecoveryKey(formatted.toLowerCase())).toBe(
      formatted.replace(/-/g, ""),
    );
    expect(isValidRecoveryKey(formatted)).toBe(true);
    expect(isValidRecoveryKey("not-a-key")).toBe(false);
  });
});
