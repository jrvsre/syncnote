import { describe, expect, it } from "vitest";

import {
  isLocalAppCheckHost,
  readAppCheckSettings,
} from "./firebase-app-check";

describe("readAppCheckSettings", () => {
  it("skips App Check when the site key is missing", () => {
    expect(readAppCheckSettings("syncnote-live.vercel.app", {})).toBeNull();
    expect(
      readAppCheckSettings("localhost", {
        NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY: "  ",
      }),
    ).toBeNull();
  });

  it("defaults to reCAPTCHA Enterprise and ignores debug tokens off localhost", () => {
    expect(
      readAppCheckSettings("syncnote-live.vercel.app", {
        NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY: "site-key",
        NEXT_PUBLIC_FIREBASE_APP_CHECK_DEBUG_TOKEN: "debug-secret",
      }),
    ).toEqual({
      siteKey: "site-key",
      provider: "enterprise",
      debugToken: null,
    });
  });

  it("enables a local debug token and can select reCAPTCHA v3", () => {
    expect(isLocalAppCheckHost("localhost")).toBe(true);
    expect(
      readAppCheckSettings("localhost", {
        NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY: "site-key",
        NEXT_PUBLIC_FIREBASE_APP_CHECK_PROVIDER: "v3",
      }),
    ).toEqual({
      siteKey: "site-key",
      provider: "v3",
      debugToken: true,
    });
    expect(
      readAppCheckSettings("127.0.0.1", {
        NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY: "site-key",
        NEXT_PUBLIC_FIREBASE_APP_CHECK_DEBUG_TOKEN: "registered-token",
      }),
    ).toEqual({
      siteKey: "site-key",
      provider: "enterprise",
      debugToken: "registered-token",
    });
  });
});
