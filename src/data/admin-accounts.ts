import { isAccountInactive } from "@/domain/account-activity";
import type { InactiveAccount } from "@/domain/account-activity";

import type { AccountActivityStore } from "./account-activity";
import type { FirestoreDriver } from "./firestore-driver";

export type { InactiveAccount };

export interface AdminAccountStore {
  isAdmin(uid: string): Promise<boolean>;
  listInactive(now?: string): Promise<InactiveAccount[]>;
  deleteAccountData(uid: string): Promise<void>;
}

/**
 * Admin access is a document `admins/{uid}` created in the Firebase console.
 * The users page lists only accounts whose last activity is 12 months old.
 */
export class FirestoreAdminAccounts implements AdminAccountStore {
  constructor(
    private readonly driver: FirestoreDriver,
    private readonly activity: AccountActivityStore,
  ) {}

  async isAdmin(uid: string): Promise<boolean> {
    try {
      const doc = await this.driver.get("admins", uid);
      return doc !== null;
    } catch {
      return false;
    }
  }

  async listInactive(
    now = new Date().toISOString(),
  ): Promise<InactiveAccount[]> {
    const docs = await this.driver.list("accountProfiles");
    const inactive: InactiveAccount[] = [];
    for (const doc of docs) {
      const email = doc.data.email;
      const createdAt = doc.data.createdAt;
      const lastActiveAt = doc.data.lastActiveAt;
      if (
        typeof email !== "string" ||
        typeof createdAt !== "string" ||
        typeof lastActiveAt !== "string"
      ) {
        continue;
      }
      if (!isAccountInactive(lastActiveAt, now)) continue;
      inactive.push({ uid: doc.id, email, createdAt, lastActiveAt });
    }
    return inactive.sort((left, right) =>
      left.createdAt.localeCompare(right.createdAt),
    );
  }

  async deleteAccountData(uid: string): Promise<void> {
    await this.activity.deleteAccountData(uid);
  }
}
