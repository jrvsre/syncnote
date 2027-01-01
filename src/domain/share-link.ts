export const SHARE_KEY_BYTES = 32;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(value: string): Uint8Array | null {
  const compact = value.trim();
  if (!compact) return null;
  const padded = compact.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  try {
    const binary = atob(padded + pad);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function encodeShareKey(bytes: Uint8Array): string {
  return bytesToBase64Url(bytes);
}

export function decodeShareKey(value: string): Uint8Array | null {
  const bytes = base64UrlToBytes(value);
  return bytes && bytes.length === SHARE_KEY_BYTES ? bytes : null;
}

export function sharePath(shareId: string): string {
  return `/s/${encodeURIComponent(shareId)}`;
}

export function buildShareUrl(
  origin: string,
  shareId: string,
  key: Uint8Array,
): string {
  return `${origin.replace(/\/$/, "")}${sharePath(shareId)}#${encodeShareKey(key)}`;
}

export function readShareKeyFromHash(hash: string): Uint8Array | null {
  const value = hash.startsWith("#") ? hash.slice(1) : hash;
  return decodeShareKey(value);
}
