import { describe, expect, it } from "vitest";

import {
  buildShareUrl,
  decodeShareKey,
  encodeShareKey,
  isShareExpired,
  readShareKeyFromHash,
  resolveShareExpiresAtMs,
  SHARE_KEY_BYTES,
  SHARE_TTL_MS,
  shareExpiresAtMs,
} from "./share-link";

describe("share links", () => {
  it("round-trips a share key in the URL hash", () => {
    const key = Uint8Array.from({ length: SHARE_KEY_BYTES }, (_, index) => index);
    const encoded = encodeShareKey(key);
    expect(decodeShareKey(encoded)).toEqual(key);
    const url = buildShareUrl("https://syncnote.click", "share-1", key);
    expect(url.startsWith("https://syncnote.click/s/share-1#")).toBe(true);
    expect(readShareKeyFromHash(url.slice(url.indexOf("#")))).toEqual(key);
  });

  it("expires a share three days after it is created", () => {
    const createdAtMs = Date.parse("2026-01-01T00:00:00.000Z");
    const expiresAtMs = shareExpiresAtMs(createdAtMs);
    expect(expiresAtMs).toBe(createdAtMs + SHARE_TTL_MS);
    expect(isShareExpired(expiresAtMs, expiresAtMs - 1)).toBe(false);
    expect(isShareExpired(expiresAtMs, expiresAtMs)).toBe(true);
    expect(
      resolveShareExpiresAtMs(undefined, "2026-01-01T00:00:00.000Z"),
    ).toBe(expiresAtMs);
  });
});
