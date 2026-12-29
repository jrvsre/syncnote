import { describe, expect, it } from "vitest";

import { emailDomain, isAllowedSignupEmail } from "./email-domain";

describe("signup email domains", () => {
  it("accepts popular mailbox providers and their regional domains", () => {
    expect(isAllowedSignupEmail("ana@gmail.com")).toBe(true);
    expect(isAllowedSignupEmail(" ana@Hotmail.ES ")).toBe(true);
    expect(isAllowedSignupEmail("ana@outlook.com.co")).toBe(true);
    expect(isAllowedSignupEmail("ana@yahoo.es")).toBe(true);
  });

  it("rejects arbitrary domains even when they end in a popular suffix", () => {
    expect(isAllowedSignupEmail("ana@whatever.com")).toBe(false);
    expect(isAllowedSignupEmail("ana@company.es")).toBe(false);
    expect(isAllowedSignupEmail("ana@site.co")).toBe(false);
    expect(isAllowedSignupEmail("not-an-email")).toBe(false);
    expect(emailDomain("not-an-email")).toBeNull();
  });
});
