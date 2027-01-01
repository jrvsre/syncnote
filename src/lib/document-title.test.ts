import { describe, expect, it } from "vitest";

import { documentTitleForPath } from "./document-title";

describe("document titles", () => {
  it("localizes public and workspace titles", () => {
    expect(documentTitleForPath("en", "/")).toContain("SyncNote");
    expect(documentTitleForPath("es", "/faq")).toBe("Preguntas — SyncNote");
    expect(documentTitleForPath("en", "/s/share-1")).toBe(
      "Shared note — SyncNote",
    );
    expect(documentTitleForPath("en", "/missing")).toBe(
      "Page not found — SyncNote",
    );
  });
});
