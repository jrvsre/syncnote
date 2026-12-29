import { describe, expect, it } from "vitest";

import { isAcceptableSignupPassword } from "./password";

describe("signup password", () => {
  it("accepts 8 characters with a letter and a number", () => {
    expect(isAcceptableSignupPassword("note1234")).toBe(true);
  });

  it("rejects short passwords and passwords without a letter or a number", () => {
    expect(isAcceptableSignupPassword("note12")).toBe(false);
    expect(isAcceptableSignupPassword("abcdefgh")).toBe(false);
    expect(isAcceptableSignupPassword("12345678")).toBe(false);
  });
});
