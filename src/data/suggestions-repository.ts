import { createClientId } from "@/domain/notes";
import {
  isSuggestionTrashExpired,
  validateSuggestionDraft,
} from "@/domain/suggestions";
import type { Suggestion } from "@/domain/suggestions";

import type { FirestoreDriver, StoredRecord } from "./firestore-driver";

const COLLECTION = "suggestions";

export interface SuggestionDraft {
  topic: string;
  body: string;
  senderEmail: string | null;
  senderUid: string | null;
}

export interface SuggestionStore {
  submit(draft: SuggestionDraft, now?: string): Promise<void>;
  list(): Promise<Suggestion[]>;
  moveToTrash(ids: string[], now?: string): Promise<void>;
  restore(ids: string[]): Promise<void>;
  deleteForever(ids: string[]): Promise<void>;
  purgeExpired(now?: string): Promise<void>;
}

function readString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function parseSuggestion(id: string, data: StoredRecord): Suggestion | null {
  const topic = readString(data.topic);
  const body = readString(data.body);
  const createdAt = readString(data.createdAt);
  if (!topic || !body || !createdAt) return null;
  const senderEmail =
    data.senderEmail == null ? null : readString(data.senderEmail);
  const senderUid = data.senderUid == null ? null : readString(data.senderUid);
  if (data.senderEmail != null && senderEmail == null) return null;
  if (data.senderUid != null && senderUid == null) return null;
  const deletedAt = readString(data.deletedAt) ?? undefined;
  return {
    id,
    topic,
    body,
    createdAt,
    senderEmail,
    senderUid,
    ...(deletedAt ? { deletedAt } : {}),
  };
}

function toRecord(suggestion: Suggestion): StoredRecord {
  return {
    topic: suggestion.topic,
    body: suggestion.body,
    createdAt: suggestion.createdAt,
    senderEmail: suggestion.senderEmail,
    senderUid: suggestion.senderUid,
    ...(suggestion.deletedAt ? { deletedAt: suggestion.deletedAt } : {}),
  };
}

/** Firestore mailbox for product suggestions. Guests may create; only admins list. */
export class FirestoreSuggestionStore implements SuggestionStore {
  constructor(private readonly driver: FirestoreDriver) {}

  async submit(
    draft: SuggestionDraft,
    now = new Date().toISOString(),
  ): Promise<void> {
    const topic = draft.topic.trim();
    const body = draft.body.trim();
    if (validateSuggestionDraft(topic, body)) {
      throw new Error("Invalid suggestion");
    }
    await this.driver.set(COLLECTION, createClientId(), {
      topic,
      body,
      createdAt: now,
      senderEmail: draft.senderEmail,
      senderUid: draft.senderUid,
    });
  }

  async list(): Promise<Suggestion[]> {
    const docs = await this.driver.list(COLLECTION);
    return docs
      .map((doc) => parseSuggestion(doc.id, doc.data))
      .filter((item): item is Suggestion => item !== null);
  }

  async moveToTrash(
    ids: string[],
    now = new Date().toISOString(),
  ): Promise<void> {
    await this.updateMany(ids, (suggestion) => ({
      ...suggestion,
      deletedAt: now,
    }));
  }

  async restore(ids: string[]): Promise<void> {
    await this.updateMany(ids, (suggestion) => {
      const next = { ...suggestion };
      delete next.deletedAt;
      return next;
    });
  }

  async deleteForever(ids: string[]): Promise<void> {
    for (const id of ids) {
      await this.driver.delete(COLLECTION, id);
    }
  }

  async purgeExpired(now = new Date().toISOString()): Promise<void> {
    const items = await this.list();
    const expired = items.filter(
      (item) => item.deletedAt && isSuggestionTrashExpired(item.deletedAt, now),
    );
    await this.deleteForever(expired.map((item) => item.id));
  }

  private async updateMany(
    ids: string[],
    update: (suggestion: Suggestion) => Suggestion,
  ): Promise<void> {
    for (const id of ids) {
      const doc = await this.driver.get(COLLECTION, id);
      if (!doc) continue;
      const current = parseSuggestion(doc.id, doc.data);
      if (!current) continue;
      await this.driver.set(COLLECTION, id, toRecord(update(current)));
    }
  }
}
