import { activityDay, isAccountInactive } from "@/domain/account-activity";

import type { FirestoreDriver } from "./firestore-driver";

export interface AccountActivityStore {
  /** Returns true when the account was inactive and its cloud notes were removed. */
  enforceAndRecord(
    userId: string,
    now?: string,
    email?: string | null,
  ): Promise<boolean>;
  record(userId: string, now?: string, email?: string | null): Promise<void>;
  /** Removes notes, folders, activity and the directory profile for a user. */
  deleteAccountData(userId: string): Promise<void>;
}

/**
 * Signed-in activity lives under the user:
 * - `users/{uid}/meta/profile` keeps `lastActiveAt`
 * - `users/{uid}/activity/{yyyy-mm-dd}` records one document per active day
 */
export class FirestoreAccountActivity implements AccountActivityStore {
  constructor(private readonly driver: FirestoreDriver) {}

  async enforceAndRecord(
    userId: string,
    now = new Date().toISOString(),
    email: string | null = null,
  ): Promise<boolean> {
    const profile = await this.readProfile(userId);
    if (isAccountInactive(profile?.lastActiveAt ?? null, now)) {
      await this.deleteAccountData(userId);
      return true;
    }
    await this.record(userId, now, email);
    return false;
  }

  async record(
    userId: string,
    now = new Date().toISOString(),
    email: string | null = null,
  ): Promise<void> {
    const day = activityDay(now);
    const profile = await this.readProfile(userId);
    const createdAt = profile?.createdAt ?? now;
    if (profile?.lastActiveAt && activityDay(profile.lastActiveAt) === day) {
      if (email) {
        await this.writeDirectory(userId, email, createdAt, profile.lastActiveAt);
      }
      return;
    }

    await this.driver.set(`users/${userId}/meta`, "profile", {
      createdAt,
      lastActiveAt: now,
    });
    if (email) {
      await this.writeDirectory(userId, email, createdAt, now);
    }
    await this.driver.set(`users/${userId}/activity`, day, {
      day,
      updatedAt: now,
    });
  }

  private async readProfile(
    userId: string,
  ): Promise<{ createdAt: string; lastActiveAt: string } | null> {
    const docs = await this.driver.list(`users/${userId}/meta`);
    const profile = docs.find((doc) => doc.id === "profile");
    if (!profile) return null;
    const createdAt = profile.data.createdAt;
    const lastActiveAt = profile.data.lastActiveAt;
    if (typeof createdAt !== "string" || typeof lastActiveAt !== "string") {
      return null;
    }
    return { createdAt, lastActiveAt };
  }

  async deleteAccountData(userId: string): Promise<void> {
    const paths = [
      `users/${userId}/folders`,
      `users/${userId}/notes`,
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
}
