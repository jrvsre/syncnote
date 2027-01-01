import { describe, expect, it } from "vitest";

import {
  buildShareUrl,
  decodeShareKey,
  encodeShareKey,
  readShareKeyFromHash,
  SHARE_KEY_BYTES,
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
});
