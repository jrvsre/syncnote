import { describe, expect, it } from "vitest";

import { VAULT_SECRET_FIELD } from "./vault-secret-field";

describe("VAULT_SECRET_FIELD", () => {
  it("does not present the vault passphrase as an account password", () => {
    expect(VAULT_SECRET_FIELD.type).toBe("text");
    expect(VAULT_SECRET_FIELD.autoComplete).toBe("off");
    expect(VAULT_SECRET_FIELD.autoComplete).not.toBe("current-password");
    expect(VAULT_SECRET_FIELD.autoComplete).not.toBe("new-password");
  });
});
