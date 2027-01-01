import { parseStoredMarks } from "@/domain/formatting";
import type { TextMark } from "@/domain/notes";
import { SHARE_KEY_BYTES } from "@/domain/share-link";

import { randomBytes } from "./bytes";
import { decryptText, encryptText, isCiphertext } from "./vault-crypto";

export interface SharedNotePayload {
  content: string;
  marks: TextMark[];
}

function shareAad(shareId: string): string {
  return `syncnote:share:${shareId}`;
}

export function generateShareKey(): Uint8Array {
  return randomBytes(SHARE_KEY_BYTES);
}

export async function encryptSharedNote(
  shareId: string,
  key: Uint8Array,
  payload: SharedNotePayload,
): Promise<string> {
  return encryptText(
    key,
    JSON.stringify({
      content: payload.content,
      marks: payload.marks.map((mark) => ({
        type: mark.type,
        start: mark.start,
        end: mark.end,
      })),
    }),
    shareAad(shareId),
  );
}

export async function decryptSharedNote(
  shareId: string,
  key: Uint8Array,
  ciphertext: string,
): Promise<SharedNotePayload> {
  if (!isCiphertext(ciphertext)) {
    throw new Error("Invalid shared note.");
  }
  const parsed: unknown = JSON.parse(
    await decryptText(key, ciphertext, shareAad(shareId)),
  );
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    typeof (parsed as { content?: unknown }).content !== "string"
  ) {
    throw new Error("Invalid shared note.");
  }
  const content = (parsed as { content: string }).content;
  const marks = parseStoredMarks(
    (parsed as { marks?: unknown }).marks ?? [],
    content.length,
  );
  if (marks === null) {
    throw new Error("Invalid shared note.");
  }
  return { content, marks };
}
