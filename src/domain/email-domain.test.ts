import { describe, expect, it } from "vitest";

import { emailDomain, isAllowedSignupEmail } from "./email-domain";

describe("signup email domains", () => {
  it("accepts personal, university, and company addresses", () => {
    expect(isAllowedSignupEmail("ana@gmail.com")).toBe(true);
    expect(isAllowedSignupEmail(" ana@Hotmail.ES ")).toBe(true);
    expect(isAllowedSignupEmail("ana@outlook.com.co")).toBe(true);
    expect(isAllowedSignupEmail("ana@yahoo.es")).toBe(true);
    expect(isAllowedSignupEmail("ana@university.edu")).toBe(true);
    expect(isAllowedSignupEmail("ana@company.es")).toBe(true);
    expect(isAllowedSignupEmail("ana@site.co")).toBe(true);
  });

  it("rejects values that are not email addresses", () => {
    expect(isAllowedSignupEmail("not-an-email")).toBe(false);
    expect(isAllowedSignupEmail("ana@localhost")).toBe(false);
    expect(emailDomain("not-an-email")).toBeNull();
  });
});
