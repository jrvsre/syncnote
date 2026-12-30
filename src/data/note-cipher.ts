import { parseStoredMarks } from "@/domain/formatting";
import type { TextMark } from "@/domain/notes";

import { decryptText, encryptText, isCiphertext } from "./vault-crypto";

export const ENCRYPTED_RECORD_VERSION = 1;

export interface NoteCipher {
  encryptNote(
    id: string,
    payload: { content: string; marks: readonly TextMark[] },
  ): Promise<string>;
  decryptNote(
    id: string,
    ciphertext: string,
  ): Promise<{ content: string; marks: TextMark[] }>;
  encryptFolderName(id: string, name: string): Promise<string>;
  decryptFolderName(id: string, ciphertext: string): Promise<string>;
}

function noteAad(id: string): string {
  return `syncnote:note:${id}`;
}

function folderAad(id: string): string {
  return `syncnote:folder:${id}`;
}

/** AES-GCM cipher bound to one unlocked vault key. */
export async function createNoteCipher(rawKey: Uint8Array): Promise<NoteCipher> {
  const key = rawKey.slice();
  return {
    async encryptNote(id, payload) {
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
        noteAad(id),
      );
    },
    async decryptNote(id, ciphertext) {
      if (!isCiphertext(ciphertext)) {
        throw new Error(`Invalid note document: ${id}`);
      }
      const parsed: unknown = JSON.parse(
        await decryptText(key, ciphertext, noteAad(id)),
      );
      if (
        typeof parsed !== "object" ||
        parsed === null ||
        typeof (parsed as { content?: unknown }).content !== "string"
      ) {
        throw new Error(`Invalid note document: ${id}`);
      }
      const content = (parsed as { content: string }).content;
      const marks = parseStoredMarks(
        (parsed as { marks?: unknown }).marks ?? [],
        content.length,
      );
      if (marks === null) {
        throw new Error(`Invalid note document: ${id}`);
      }
      return { content, marks };
    },
    async encryptFolderName(id, name) {
      return encryptText(key, JSON.stringify({ name }), folderAad(id));
    },
    async decryptFolderName(id, ciphertext) {
      if (!isCiphertext(ciphertext)) {
        throw new Error(`Invalid folder document: ${id}`);
      }
      const parsed: unknown = JSON.parse(
        await decryptText(key, ciphertext, folderAad(id)),
      );
      if (
        typeof parsed !== "object" ||
        parsed === null ||
        typeof (parsed as { name?: unknown }).name !== "string"
      ) {
        throw new Error(`Invalid folder document: ${id}`);
      }
      return (parsed as { name: string }).name;
    },
  };
}

export function isEncryptedNoteRecord(data: Record<string, unknown>): boolean {
  return data.enc === ENCRYPTED_RECORD_VERSION && isCiphertext(data.ciphertext);
}

export function isEncryptedFolderRecord(data: Record<string, unknown>): boolean {
  return data.enc === ENCRYPTED_RECORD_VERSION && isCiphertext(data.ciphertext);
}

export function isLegacyNoteRecord(data: Record<string, unknown>): boolean {
  return typeof data.content === "string" && data.enc == null;
}

export function isLegacyFolderRecord(data: Record<string, unknown>): boolean {
  return typeof data.name === "string" && data.enc == null;
}
