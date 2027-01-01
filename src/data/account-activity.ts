import {
  accountActivityStatus,
  activityDay,
} from "@/domain/account-activity";
import type { AccountActivityStatus } from "@/domain/account-activity";

import type { FirestoreDriver } from "./firestore-driver";

export interface AccountActivityStore {
  /**
   * Records activity unless the account is already past the inactivity
   * deadline. Expired accounts stay intact until the person keeps or
   * deletes them.
   */
  inspectAndRecord(
    userId: string,
    now?: string,
    email?: string | null,
  ): Promise<AccountActivityStatus>;
  record(userId: string, now?: string, email?: string | null): Promise<void>;
  /** Removes notes, folders and the directory profile for a user. */
  deleteAccountData(userId: string): Promise<void>;
}

/**
 * Signed-in activity is one timestamp:
 * `accountProfiles/{uid}.lastActiveAt`.
 * Older `users/{uid}/meta` and `users/{uid}/activity` documents are read once
 * if the directory profile is missing, then removed.
 */
export class FirestoreAccountActivity implements AccountActivityStore {
  constructor(private readonly driver: FirestoreDriver) {}

  async inspectAndRecord(
    userId: string,
    now = new Date().toISOString(),
    email: string | null = null,
  ): Promise<AccountActivityStatus> {
    const profile = await this.readProfile(userId);
    const status = accountActivityStatus(profile?.lastActiveAt ?? null, now);
    if (status === "expired") return status;
    await this.record(userId, now, email);
    return status;
  }

  async record(
    userId: string,
    now = new Date().toISOString(),
    email: string | null = null,
  ): Promise<void> {
    const profile = await this.readProfile(userId);
    const createdAt = profile?.createdAt ?? now;
    const nextEmail = email || profile?.email || "";
    if (profile?.lastActiveAt && activityDay(profile.lastActiveAt) === activityDay(now)) {
      if (nextEmail && profile.source === "legacy") {
        await this.writeDirectory(userId, nextEmail, createdAt, profile.lastActiveAt);
      }
      await this.clearLegacy(userId);
      return;
    }

    await this.writeDirectory(userId, nextEmail, createdAt, now);
    await this.clearLegacy(userId);
  }

  private async readProfile(userId: string): Promise<{
    email: string;
    createdAt: string;
    lastActiveAt: string;
    source: "directory" | "legacy";
  } | null> {
    const directory = await this.driver.get("accountProfiles", userId);
    if (directory) {
      const email = directory.data.email;
      const createdAt = directory.data.createdAt;
      const lastActiveAt = directory.data.lastActiveAt;
      if (
        typeof createdAt === "string" &&
        typeof lastActiveAt === "string"
      ) {
        return {
          email: typeof email === "string" ? email : "",
          createdAt,
          lastActiveAt,
          source: "directory",
        };
      }
    }

    const docs = await this.driver.list(`users/${userId}/meta`);
    const profile = docs.find((doc) => doc.id === "profile");
    if (!profile) return null;
    const createdAt = profile.data.createdAt;
    const lastActiveAt = profile.data.lastActiveAt;
    if (typeof createdAt !== "string" || typeof lastActiveAt !== "string") {
      return null;
    }
    return { email: "", createdAt, lastActiveAt, source: "legacy" };
  }

  async deleteAccountData(userId: string): Promise<void> {
    const paths = [
      `users/${userId}/folders`,
      `users/${userId}/notes`,
      `users/${userId}/vault`,
      `users/${userId}/activity`,
      `users/${userId}/meta`,
    ];
    await this.driver.delete("accountProfiles", userId);
    const writes = [];
    for (const path of paths) {
      const docs = await this.driver.list(path);
      for (const doc of docs) {
        writes.push({ type: "delete" as const, path, id: doc.id });
      }
    }
    if (writes.length > 0) await this.driver.commit(writes);
  }

  private async writeDirectory(
    userId: string,
    email: string,
    createdAt: string,
    lastActiveAt: string,
  ): Promise<void> {
    await this.driver.set("accountProfiles", userId, {
      email,
      createdAt,
      lastActiveAt,
    });
  }

  private async clearLegacy(userId: string): Promise<void> {
    const paths = [`users/${userId}/meta`, `users/${userId}/activity`];
    const writes = [];
    for (const path of paths) {
      const docs = await this.driver.list(path);
      for (const doc of docs) {
        writes.push({ type: "delete" as const, path, id: doc.id });
      }
    }
    if (writes.length > 0) await this.driver.commit(writes);
  }
}
