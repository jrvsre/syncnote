import { describe, expect, it } from "vitest";

import {
  LEGACY_SITE_HOST,
  SITE_DESCRIPTION,
  SITE_HOST,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL,
  SITE_WWW_HOST,
  SOURCE_ISSUES_URL,
  SOURCE_REPO_URL,
} from "./site-metadata";

describe("site metadata", () => {
  it("keeps the public name, title and description in English", () => {
    expect(SITE_NAME).toBe("SyncNote");
    expect(SITE_TITLE.startsWith("SyncNote")).toBe(true);
    expect(SITE_DESCRIPTION).toMatch(/notepad/i);
    expect(SITE_URL).toBe("https://syncnote.click");
    expect(SITE_HOST).toBe("syncnote.click");
    expect(SITE_WWW_HOST).toBe("www.syncnote.click");
    expect(LEGACY_SITE_HOST).toBe("syncnote-live.vercel.app");
    expect(SOURCE_REPO_URL).toBe("https://github.com/jrvsre/syncnote");
    expect(SOURCE_ISSUES_URL).toBe("https://github.com/jrvsre/syncnote/issues");
  });
});
