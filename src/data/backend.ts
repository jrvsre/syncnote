import { FirestoreAccountActivity } from "./account-activity";
import type { AccountActivityStore } from "./account-activity";
import { FirestoreAdminAccounts } from "./admin-accounts";
import type { AdminAccountStore } from "./admin-accounts";
import type { AnalyticsService } from "./analytics";
import type { AuthService } from "./auth-service";
import { IndexedDbDeviceVaultStore } from "./device-vault-store";
import { FirebaseAnalyticsService } from "./firebase-analytics";
import { FirebaseAuthService } from "./firebase-auth";
import { FirebaseRepository } from "./FirebaseRepository";
import { FirestoreVaultService } from "./firestore-vault";
import { WebFirestoreDriver } from "./firestore-web-driver";
import { getLocalGuestRepository } from "./LocalGuestRepository";
import type { CloudNotesRepository, GuestRepository } from "./notes-repository";
import { LocalPendingEditJournal } from "./pending-edit-journal";
import type { PendingEditJournal } from "./pending-edit-journal";
import { FirestoreShareStore } from "./share-repository";
import type { ShareStore } from "./share-repository";
import { FirestoreSuggestionStore } from "./suggestions-repository";
import type { SuggestionStore } from "./suggestions-repository";
import type { VaultService } from "./vault-service";

/**
 * Replaceable dependency bundle used by the store:
 * - auth service (session changes and sign in/out),
 * - local guest repository (anonymous mode),
 * - cloud repository factory (authenticated mode).
 *
 * Tests inject fakes here so no real Firebase SDK call is made.
 */
export interface NotesBackend {
  auth: AuthService;
  getGuestRepository(): GuestRepository;
  createCloudRepository(userId: string): CloudNotesRepository;
  accountActivity?: AccountActivityStore;
  suggestions?: SuggestionStore;
  shares?: ShareStore;
  adminAccounts?: AdminAccountStore;
  analytics?: AnalyticsService;
  pendingEdits?: PendingEditJournal;
  vault?: VaultService;
}

/** Production backend: Firebase Auth + Cloud Firestore. */
export function createFirebaseBackend(): NotesBackend {
  let guestRepository: GuestRepository | null = null;
  const driver = new WebFirestoreDriver();
  const accountActivity = new FirestoreAccountActivity(driver);
  const vault = new FirestoreVaultService(
    driver,
    new IndexedDbDeviceVaultStore(),
  );

  return {
    auth: new FirebaseAuthService(),
    accountActivity,
    suggestions: new FirestoreSuggestionStore(driver),
    shares: new FirestoreShareStore(driver),
    adminAccounts: new FirestoreAdminAccounts(driver, accountActivity),
    analytics: new FirebaseAnalyticsService(),
    vault,
    pendingEdits: new LocalPendingEditJournal(() =>
      typeof window === "undefined" ? null : window.localStorage,
    ),
    getGuestRepository() {
      if (!guestRepository) {
        guestRepository = getLocalGuestRepository();
      }
      return guestRepository;
    },
    createCloudRepository(userId) {
      return new FirebaseRepository(userId, driver, {
        cipher: vault.requireCipher(),
      });
    },
  };
}
