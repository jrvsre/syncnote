import { describe, expect, it } from "vitest";

import {
  PRODUCTION_AUTH_DOMAIN,
  resolveFirebaseAuthDomain,
} from "./firebase-auth-domain";

describe("resolveFirebaseAuthDomain", () => {
  it("uses the Vercel production host so Google shows that domain", () => {
    expect(
      resolveFirebaseAuthDomain(
        "syncnote-c4ae5.firebaseapp.com",
        PRODUCTION_AUTH_DOMAIN,
      ),
    ).toBe("syncnote-live.vercel.app");
  });

  it("keeps the configured Firebase domain outside production", () => {
    expect(
      resolveFirebaseAuthDomain("syncnote-c4ae5.firebaseapp.com", "localhost"),
    ).toBe("syncnote-c4ae5.firebaseapp.com");
    expect(
      resolveFirebaseAuthDomain(
        "syncnote-c4ae5.firebaseapp.com",
        "syncnote-git-release.vercel.app",
      ),
    ).toBe("syncnote-c4ae5.firebaseapp.com");
    expect(
      resolveFirebaseAuthDomain("syncnote-c4ae5.firebaseapp.com", undefined),
    ).toBe("syncnote-c4ae5.firebaseapp.com");
  });
});
