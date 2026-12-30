import { describe, expect, it } from "vitest";

import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL,
  SOURCE_REPO_URL,
} from "./site-metadata";

describe("site metadata", () => {
  it("keeps the public name, title and description in English", () => {
    expect(SITE_NAME).toBe("SyncNote");
    expect(SITE_TITLE.startsWith("SyncNote")).toBe(true);
    expect(SITE_DESCRIPTION).toMatch(/notepad/i);
    expect(SITE_URL).toBe("https://syncnote-live.vercel.app");
    expect(SOURCE_REPO_URL).toBe("https://github.com/jrvsre/syncnote");
  });
});
