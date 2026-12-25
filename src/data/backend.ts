import type { AuthService } from "./auth-service";
import { FirebaseAuthService } from "./firebase-auth";
import { FirebaseRepository } from "./FirebaseRepository";
import { WebFirestoreDriver } from "./firestore-web-driver";
import { getLocalGuestRepository } from "./LocalGuestRepository";
import type { CloudNotesRepository, GuestRepository } from "./notes-repository";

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
}

/** Production backend: Firebase Auth + Cloud Firestore. */
export function createFirebaseBackend(): NotesBackend {
  let guestRepository: GuestRepository | null = null;

  return {
    auth: new FirebaseAuthService(),
    getGuestRepository() {
      if (!guestRepository) {
        guestRepository = getLocalGuestRepository();
      }
      return guestRepository;
    },
    createCloudRepository(userId) {
      return new FirebaseRepository(userId, new WebFirestoreDriver());
    },
  };
}
