import { describe, expect, it } from "vitest";

import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site-metadata";

import manifest from "./manifest";

describe("web app manifest", () => {
  it("exposes an installable SyncNote app with 192 and 512 icons", () => {
    const data = manifest();

    expect(data.name).toBe(SITE_NAME);
    expect(data.short_name).toBe(SITE_NAME);
    expect(data.description).toBe(SITE_DESCRIPTION);
    expect(data.start_url).toBe("/");
    expect(data.display).toBe("standalone");
    expect(data.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: "/icons/icon-192.png", sizes: "192x192" }),
        expect.objectContaining({ src: "/icons/icon-512.png", sizes: "512x512" }),
        expect.objectContaining({
          src: "/icons/icon-512-maskable.png",
          purpose: "maskable",
        }),
      ]),
    );
  });
});
