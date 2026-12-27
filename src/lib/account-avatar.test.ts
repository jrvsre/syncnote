import { describe, expect, it } from "vitest";

import { accountAvatarInitial } from "./account-avatar";

describe("accountAvatarInitial", () => {
  it("uses the first letter of a display name", () => {
    expect(accountAvatarInitial("Google User")).toBe("G");
    expect(accountAvatarInitial("  ana  ")).toBe("A");
  });

  it("uses the first letter of the email local part", () => {
    expect(accountAvatarInitial("notes@example.com")).toBe("N");
  });

  it("returns an empty string when there is no usable label", () => {
    expect(accountAvatarInitial("")).toBe("");
    expect(accountAvatarInitial("   ")).toBe("");
  });
});
