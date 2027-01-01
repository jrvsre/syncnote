export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LANGUAGE_STORAGE_KEY = "mynotes:language";

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "es";
}

/** First supported browser language wins. Anything else falls back to English. */
export function detectBrowserLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const tag = language.trim().toLowerCase();
    if (tag === "es" || tag.startsWith("es-")) return "es";
    if (tag === "en" || tag.startsWith("en-")) return "en";
  }
  return DEFAULT_LOCALE;
}

export function resolveLocale(
  stored: unknown,
  languages: readonly string[],
): Locale {
  return isLocale(stored) ? stored : detectBrowserLocale(languages);
}

const en = {
  appName: "Notes",
  tagline: "No noise, just ideas",
  loadingNotes: "Loading your notes…",
  hideSidebar: "Hide sidebar",
  showSidebar: "Open sidebar",
  closeSidebar: "Close sidebar",
  newFolder: "New folder",
  foldersAndNotes: "Folders and notes",
  sidebarPanel: "Folders and notes panel",
  unfiled: "Outside folders",
  dropHere: "Drop here",
  emptySpaceTitle: "Your space is empty",
  emptySpaceBody: "Create a folder or tap + to write your first note.",
  untitledNote: "Untitled note",
  noteAria: "Note: {title}",
  trash: "Trash",
  trashEmpty: "Trash is empty",
  trashDeletesToday: "Deletes today",
  trashDays: "{count} {unit}",
  day: "day",
  days: "days",
  restore: "Restore",
  restoreNote: "Restore note: {title}",
  restoreFolder: "Restore folder: {name}",
  deleteForever: "Delete forever",
  deleteForeverNote: "Delete forever: {title}",
  deleteForeverFolder: "Delete folder forever: {name}",
  emptyTrash: "Empty trash",
  emptyTrashTitle: "Empty the trash?",
  emptyTrashBody:
    "Folders and notes in the trash will be deleted permanently. This cannot be undone.",
  deleteForeverTitle: "Delete this note forever?",
  deleteForeverBody:
    "The note will be deleted permanently. This cannot be undone.",
  deleteForeverFolderTitle: "Delete this folder forever?",
  deleteForeverFolderBody:
    "The folder and the notes inside it will be deleted permanently. This cannot be undone.",
  collapseTrash: "Collapse trash",
  expandTrash: "Expand trash",
  guestMode: "Guest mode",
  guestLocalOnly: "Only in this browser",
  folders: "Folders",
  notes: "Notes",
  createFreeAccount: "Create free account",
  alreadyHaveAccount: "I already have an account",
  yourAccount: "Your account",
  syncedCloud: "Synced to the cloud",
  offlineSaved: "Offline — saved on this device",
  signOut: "Sign out",
  signOutConfirmTitle: "Sign out?",
  signOutConfirmBody: "You will need to sign in again to see this account’s notes.",
  signOutBack: "Go back",
  signOutBackToSettings: "Back to settings",
  settings: "Settings",
  theme: "Theme",
  darkTheme: "Dark theme",
  lightTheme: "Light theme",
  switchToLight: "Switch to light theme",
  switchToDark: "Switch to dark theme",
  language: "Language",
  languageEnglish: "English",
  languageSpanish: "Spanish",
  chooseLanguage: "Choose Your Preferred Language",
  dictation: "Dictation",
  dictationLanguageMenu: "Dictation language",
  dictationLanguageBrowser: "Browser language",
  dictationListening: "Listening",
  chooseDictationLanguage: "Choose the dictation language",
  close: "Close",
  confirm: "Confirm",
  cancel: "Cancel",
  collapseFolder: "Collapse folder",
  expandFolder: "Expand folder",
  newSubfolder: "New subfolder",
  maxDepth: "Maximum 5 folder levels",
  rename: "Rename",
  renameFolder: "Rename folder {name}",
  delete: "Delete",
  deleteFolder: "Delete folder {name}",
  notesInFolder: "{count} {unit}",
  emptyFolder: "Empty folder",
  deleteFolderTitle: "Delete the folder “{name}”?",
  deleteFolderBody:
    "The folder and its notes will stay in the trash for 10 days. Subfolders go with it.",
  deleteFolderBodyEmpty:
    "This folder has no notes, so it will be deleted permanently. Subfolders will also be deleted.",
  deleteFolderConfirm: "Delete folder",
  folderName: "Folder name",
  defaultFolderName: "New folder",
  copyNote: "Copy note",
  copy: "Copy",
  discardDraft: "Discard draft",
  deleteNote: "Delete note",
  draftInMemory: "Draft in memory",
  saved: "Saved",
  undo: "Undo",
  redo: "Redo",
  startDictation: "Dictate",
  startDictationShortcut: "Dictate (Ctrl+Alt+X)",
  stopDictation: "Stop dictation",
  stopDictationShortcut: "Stop dictation (Ctrl+Alt+X)",
  dictationUnsupported: "Dictation is not available in this browser.",
  dictationMicDenied:
    "The microphone could not be used. Check the permission and try again.",
  dictationMicMissing: "No microphone was found.",
  dictationNetwork: "Dictation needs an internet connection.",
  dictationLanguage: "This language is not available for dictation.",
  dictationFailed: "Dictation could not start.",
  editorPlaceholder: "Write here…\n\nThe first line is used as the note title.",
  noteContent: "Note content",
  word: "word",
  words: "words",
  clipboardHint: "Paste and copy keep compatible formatting",
  deleteNoteTitle: "Delete this note?",
  deleteNoteBody:
    "The note will stay in the trash for 10 days. After that it is deleted permanently, or you can empty the trash sooner.",
  notesInFolderSummary:
    "{count} {unit} in this folder. Drag a note here to move it.",
  note: "note",
  notesLower: "notes",
  newNoteInFolder: "New note in this folder",
  home: "Home",
  emptyHeroTitle: "Your ideas, without noise.",
  emptyHeroBody:
    "Write without distractions. Each note is saved automatically {place} as you type.",
  inThisBrowser: "in this browser",
  inYourAccount: "in your account",
  newNote: "New note",
  createFirstNote: "Create first note",
  newNoteShortcut: "New note (Ctrl+Alt+N)",
  goHome: "Back to start",
  rememberLastNote: "Remember the last note",
  rememberLastNoteHint: "About remembering the last note",
  rememberLastNoteHintOn:
    "If this is on, opening or reloading the site returns you to the last note you had open.",
  rememberLastNoteHintOff: "If it is off, the site starts on the home view.",
  searchNotes: "Search notes",
  searchNotesShortcut: "Search notes (Ctrl+K)",
  searchNoResults: "No notes match that search.",
  pinnedNotes: "Pinned",
  pinNote: "Pin note",
  unpinNote: "Unpin note",
  pinNoteAria: "Pin note: {title}",
  unpinNoteAria: "Unpin note: {title}",
  charactersLeft: "{count} characters left",
  errorNoteContentTooLong: "A note can hold up to {max} characters.",
  formatToolbar: "Text formatting",
  bold: "Bold",
  italic: "Italic",
  underline: "Underline",
  highlight: "Highlight",
  inlineCode: "Inline code",
  bulletParagraphs: "Bullet list",
  checklistParagraphs: "Checklist",
  markChecklistDone: "Mark as done",
  markChecklistNotDone: "Mark as not done",
  indentParagraphs: "Indent",
  indentParagraphsShortcut: "Indent (Tab)",
  clearFormatting: "Clear formatting",
  clearSelectionFormatting: "Clear formatting from the selection",
  clearNoteFormatting: "Clear formatting from the whole note",
  textSize: "Text size",
  decreaseTextSize: "Decrease text size",
  increaseTextSize: "Increase text size",
  sizeSmall: "Small",
  sizeNormal: "Normal",
  sizeLarge: "Large",
  limitFoldersTitle: "Folder limit reached",
  limitFoldersGuest:
    "Guest mode can save up to 1 folder in this browser. Create a free account to organize your notes in more folders.",
  limitFoldersAccount: "This account can save up to {max} folders.",
  limitNotesTitle: "Note limit reached",
  limitNotesGuest:
    "Guest mode can save up to 2 notes in this browser. Create a free account to save up to {max} notes and keep them with you.",
  limitNotesAccount:
    "This account can save up to {max} notes. Delete a note you no longer need to make room.",
  limitTrashTitle: "Trash limit reached",
  limitTrashGuest:
    "Guest mode can keep up to 2 notes in the trash. Empty the trash or create a free account to keep more.",
  limitTrashAccount: "The trash can hold up to {max} deleted notes.",
  limitGeneralTitle: "Take your notes further",
  limitGeneralGuest:
    "You are exploring guest mode: your notes live only in this browser, with room for 1 folder and 2 notes. A free account lets you save more and sync them.",
  benefitMoreSpace: "More space: up to {notes} notes and {folders} folders",
  benefitSync: "Cloud sync across devices",
  benefitAccess: "Access from any browser with your account",
  continueAsGuest: "Continue as guest",
  gotIt: "Got it",
  signUpTitle: "Create your account",
  signInTitle: "Sign in",
  signUpBody:
    "Save your notes in the cloud and open them from any device. We will send a link to confirm your email.",
  signInBody: "Sign in to access your notes on this and other devices.",
  signIn: "Sign in",
  signUp: "Create account",
  continueGoogle: "Continue with Google",
  orEmail: "or with your email",
  email: "Email",
  password: "Password",
  emailPlaceholder: "you@email.com",
  passwordMin: "At least 8 characters, with a letter and a number",
  passwordPlaceholder: "Your password",
  enter: "Enter",
  forgotPassword: "Forgot password?",
  resetTitle: "Reset your password",
  resetBody:
    "Enter the email for your account. If it uses a password, we will send a reset link.",
  sendResetLink: "Send reset link",
  backToSignIn: "Back to sign in",
  passwordResetSent:
    "If an account exists for that email, we sent a reset link.",
  verifyEmailTitle: "Confirm your email",
  verifyEmailBody:
    "Confirm {email} before this account can open cloud notes. Open the link in your inbox, then come back here. Guest notes stay in this browser until the email is confirmed.",
  verifyEmailCheck: "I already confirmed",
  verifyEmailResend: "Send the link again",
  verifyEmailSignOut: "Use another account",
  vaultSetupTitle: "Protect your notes",
  vaultSetupBody:
    "Create a vault passphrase for this account. Notes are encrypted on this device before they sync, so the stored copies cannot be read from the database. This passphrase is not your sign-in password.",
  vaultUnlockTitle: "Unlock your notes",
  vaultUnlockBody:
    "Enter the vault passphrase for this account. It is separate from your sign-in password.",
  vaultRecoveryTitle: "Save your recovery key",
  vaultRecoveryBody:
    "If you forget the vault passphrase, this key is the only way to open your notes. SyncNote cannot recover it for you.",
  vaultPassphrase: "Vault passphrase",
  vaultPassphraseConfirm: "Confirm vault passphrase",
  vaultPassphraseHint: "At least 8 characters, with a letter and a number",
  vaultPassphraseRules:
    "The vault passphrase needs at least 8 characters, a letter, and a number.",
  vaultPassphraseMismatch: "The vault passphrases do not match.",
  vaultRecoveryKey: "Recovery key",
  vaultCopyRecovery: "Copy recovery key",
  vaultRecoverySaved: "I saved this recovery key in a safe place.",
  vaultCreate: "Create vault",
  vaultUnlock: "Unlock notes",
  vaultOpenNotes: "Open my notes",
  vaultUseRecovery: "Use a recovery key",
  vaultUsePassphrase: "Use the vault passphrase",
  vaultUnlockFailed: "That vault passphrase did not unlock these notes.",
  vaultRecoveryInvalid: "That recovery key is not valid.",
  vaultRecoveryFailed: "That recovery key did not unlock these notes.",
  toastVaultRecoveryCopied: "Recovery key copied to the clipboard.",
  toastVaultSetup: "Could not set up note encryption. Try again.",
  toastVaultPrepare: "Could not open the note vault. Try again.",
  faqVaultQ: "Can anyone read my notes in the database?",
  faqVaultA:
    "Account notes, formatting, and folder names are encrypted on your device before they sync. The stored copies cannot be read without your vault passphrase or recovery key. If you lose both, the notes cannot be recovered.",
  faqSourceQ: "Where can I read the source code?",
  faqSourceA:
    "The source is public. You can read how account notes are encrypted and how sign-in works.",
  privacyPolicies: "Policies",
  welcomeTitle: "A quiet place for your notes",
  welcomeGuest:
    "As a guest, your notes stay in this browser. They are not sent to a database.",
  welcomeGuestLimits:
    "Guest mode keeps 1 folder and 2 notes in this browser. Clearing site data removes them.",
  welcomeAccount:
    "A free account keeps up to {notes} notes and {folders} folders, and syncs them across your devices.",
  welcomeLimits:
    "An account can keep up to {notes} notes and {folders} folders, and they sync across your devices.",
  welcomeSuggestions:
    "If you want to write to the developers, the suggestion box stays available.",
  welcomeOpenSource:
    "The project is open source. Anyone can check these points in the code. See",
  welcomeStart: "Start writing",
  policiesTitle: "Policies",
  policiesLead:
    "This page explains how SyncNote treats your notes, what the public code can confirm, and what remains visible.",
  policiesPurposeTitle: "Purpose",
  policiesPurposeBody:
    "SyncNote is a minimalist notes app. Guests can try it in the browser. An account adds more room and sync. The product is meant to stay quiet, readable, and honest about privacy.",
  policiesSecurityTitle: "How security is implemented",
  policiesSecurityBody:
    "Account notes are encrypted on the device before they sync. The vault passphrase is separate from the sign-in password. The database stores encrypted copies and protected keys.",
  policiesSourceTitle: "Source code",
  policiesSourceBody:
    "The repository is public so anyone can read how encryption and sign-in work:",
  privacyNoticeCanVerifyTitle: "What the code lets you check",
  privacyNoticeCanVerifyIntro:
    "Anyone who reads the repository can check the design:",
  privacyNoticeCanVerifyEncrypt:
    "Account notes, formatting, and folder names are encrypted in the browser before they reach the database.",
  privacyNoticeCanVerifyStored:
    "The database keeps encrypted copies and protected keys. The vault passphrase and the recovery key are not stored there.",
  privacyNoticeCanVerifyPassword:
    "The browser sends the sign-in password to the sign-in service. This app does not write it to the database or to browser storage.",
  privacyNoticeCanVerifyRules:
    "The published security rules require encrypted documents.",
  privacyNoticeCanVerifyClose:
    "That supports statements such as “the console does not show the text of account notes” and “we do not store your password in our database.”",
  privacyNoticeCannotVerifyTitle: "What opening the source code alone does not prove",
  privacyNoticeCannotVerifyIntro:
    "Public code shows how the published app should work. Whoever operates the hosting and cloud services could still deploy different code that steals the key when the vault is unlocked. Serious products combine open source with more signals, such as version tags and sometimes build hashes.",
  privacyNoticeStillVisibleIntro: "What remains visible",
  privacyNoticeVisibleMeta:
    "The account email, dates, pins, and folder structure (identifiers, not names).",
  privacyNoticeVisibleSuggestions:
    "Suggestions, which are not end-to-end encrypted.",
  privacyNoticeVisibleGuest:
    "Guest notes, which live only in that browser and do not use the vault.",
  privacyNoticeVisibleUnlocked:
    "While the vault is open on a device, the text is decrypted in memory. A malicious script on the page at that moment could read it.",
  privacyNoticeCannotVerifyClose:
    "If the interface promised “nobody can see your notes,” a careful reviewer would find those details. Transparency helps when the message is exact.",
  verificationResent: "If the account still needs confirmation, we sent another link.",
  verificationStillPending:
    "That email is not confirmed yet. Open the link in the message, then try again.",
  verificationRequired: "Confirm your email before sending a suggestion from this account.",
  toastVerificationSend: "Could not send the confirmation email.",
  toastVerificationCheck: "Could not check whether the email is confirmed.",
  signUpMigrate:
    "If you have guest notes in this browser, they upload after you confirm your email.",
  signInMigrate:
    "If this account has no notes yet, guest notes upload once the email is confirmed. If the account already has notes, you can choose whether to upload the guest notes that fit.",
  alreadyHaveAccountQuestion: "Already have an account?",
  noAccountQuestion: "Don't have an account yet?",
  createOneFree: "Create one for free",
  toastLoadLocal: "Could not load local notes.",
  toastLoadCloud: "Could not load your account notes.",
  toastMigrateFail:
    "Could not migrate your local notes. They were kept in this browser.",
  toastMigrated: "Your local notes are now synced with your account.",
  toastCloudHasNotes:
    "Your account already has notes. Guest notes in this browser were left unchanged.",
  guestMergeTitle: "Guest notes on this device",
  guestMergeBody:
    "This browser has guest notes, and your account already has notes. You can upload the guest notes that fit within the account limits, or keep them only in this browser.",
  guestMergeUpload: "Upload what fits",
  guestMergeKeep: "Keep in this browser",
  guestNotesBanner:
    "Some guest notes are still only in this browser. Sign out to see them here. They are not in your account.",
  guestNotesUpload: "Upload what fits",
  guestNotesFaq: "Questions",
  toastGuestMergePartial:
    "Uploaded {notes} notes and {folders} folders. {reason} Sign out to see what stayed in this browser.",
  toastGuestMergeNone:
    "Nothing was uploaded. {reason} Sign out to see the guest notes in this browser.",
  toastGuestLimitFolders: "The maximum folder limit was reached.",
  toastGuestLimitNotes: "The maximum number of notes was reached.",
  toastGuestLimitTrash: "The trash limit was reached.",
  faqTitle: "Questions",
  faqBack: "Back to notes",
  faqGuestLimitQ: "What limit do I have as a guest?",
  faqGuestLimitA:
    "Guest mode can save 1 folder, 2 notes, and 2 notes in the trash. Those notes stay only in this browser.",
  faqAccountLimitQ: "What limit do I have with an account?",
  faqAccountLimitA:
    "An account can save up to {notes} notes and {folders} folders. You can organize those notes in any folder or without one. The trash holds {trash} notes. Notes sync across devices while you are signed in.",
  faqGuestAfterSignInQ:
    "If I sign in and already had guest notes, where do those guest notes go?",
  faqGuestAfterSignInA:
    "If the account is empty, the guest notes are uploaded. If the account already has notes, you can upload the ones that fit. Anything that does not fit stays in this browser. Sign out to see those guest notes again.",
  faqInactiveQ: "If I leave my account inactive, when is it deleted?",
  faqInactiveA:
    "An account is inactive when it has not been opened or edited while signed in for 12 months. After 10 months the app shows a warning. After 12 months, the next visit asks whether to keep the notes or delete them. Guest notes are not stored on our servers; they live only on the device where they were written.",
  faqSyncQ: "How do I see my computer notes on my phone?",
  faqSyncA:
    "Sign in with the same account on both devices. Changes usually appear in less than a second, without refreshing.",
  faqUndoQ: "How can I undo on a phone?",
  faqUndoA:
    "The editor shows Undo and Redo buttons. Ctrl+Z also works on a computer.",
  faqMoneyQ: "How does this app make money?",
  faqMoneyA:
    "SyncNote is free to use today. It does not charge for an account and it does not show ads.",
  faqMoreSpaceQ: "Does creating an account give me more space than guest mode?",
  faqMoreSpaceA:
    "Yes. Guest mode is limited to 1 folder and 2 notes in this browser. An account has more room and syncs those notes to your other devices.",
  faqPasswordQ: "How do I reset my password?",
  faqPasswordA:
    "On the sign-in screen, choose Forgot password and enter your email. If that account uses a password, you will receive a reset link. Google accounts keep using Google to sign in.",
  faqInstallQ: "Can I install SyncNote on my phone or computer?",
  faqInstallA:
    "Yes. Use Install app in Settings when the browser offers it, or choose Install app or Add to Home Screen in the browser menu.",
  faqFindQ: "How do I find a note or keep one handy?",
  faqFindA:
    "Use the search box in the sidebar, or press Ctrl+K. Pin a note to keep it at the top of the list.",
  faqQuickQ: "How do I start a blank note quickly?",
  faqQuickA:
    "Open the new-note page, or press Ctrl+Alt+N. Chrome and other browsers reserve Ctrl+N for a new window.",
  faqDictateQ: "How do I dictate a note on a computer?",
  faqDictateA:
    "Open a note and press the microphone, or press Ctrl+Alt+X. A short sound plays when recording starts, and another plays when it stops. The microphone turns red and shows Listening while it is on. Press it again to stop, or start typing in the note. Dictation follows the browser language unless you choose English or Spanish in Settings. Phones already offer dictation on the keyboard.",
  faqLengthQ: "Is there a length limit for a note?",
  faqLengthA:
    "Yes. A note can hold up to {max} characters. The editor stops accepting more text at that point.",
  toastFirebaseGuest: "Could not connect to the cloud. Using guest mode.",
  toastSaveNoteLocal: "Could not save the note in this browser.",
  toastSaveNoteCloud: "Could not save the note to your account.",
  toastSaveChange:
    "Could not save the change. The last saved version was restored.",
  toastDeleteNote: "Could not delete the note. Try again.",
  toastRestoreNote: "Could not restore the note. Try again.",
  toastRestoreFolder: "Could not restore the folder. Try again.",
  toastEmptyTrash: "Could not empty the trash. Try again.",
  toastCreateFolder: "Could not create the folder. Try again.",
  toastRenameFolder: "Could not rename the folder. Try again.",
  toastDeleteFolder: "Could not delete the folder. Try again.",
  toastMoveNote: "Could not move the note. Its previous location was restored.",
  toastMoveFolder:
    "Could not move the folder. Its previous location was restored.",
  toastCopyEmpty: "There is no text to copy.",
  toastCopied: "Note copied",
  toastCopyFail: "Could not copy to the clipboard.",
  toastGoogleSignIn: "Could not complete Google sign-in.",
  toastSignIn: "Could not sign in. Try again.",
  toastSignUp: "Could not create the account. Try again.",
  toastPasswordReset: "Could not send the reset email. Try again.",
  toastSignOut: "Could not sign out. Try again.",
  toastGoogleStart: "Could not sign in with Google.",
  errorEmptyFolderName: "The folder name cannot be empty.",
  errorFolderNameTooLong: "The name cannot exceed {max} characters.",
  errorFolderNotFound: "The destination folder does not exist.",
  errorNoteNotFound: "The note no longer exists.",
  errorFolderDepth: "Only up to {max} folder levels are allowed.",
  errorFolderMoveCycle: "A folder cannot be moved inside itself.",
  errorFolderMoveDescendant:
    "A folder cannot be moved inside one of its subfolders.",
  errorGuestFolderLimit: "Guest mode can save up to 1 folder.",
  errorGuestNoteLimit: "Guest mode can create up to {max} notes.",
  errorGuestTrashLimit: "Guest mode can keep up to {max} notes in the trash.",
  errorAccountFolderLimit: "An account can save up to {max} folders.",
  errorAccountTrashLimit: "The trash can hold at most {max} notes.",
  errorInvalidSave: "The note or folder could not be saved.",
  authInvalidEmail: "The email address is not valid.",
  authMissingPassword: "Enter your password.",
  authWeakPassword: "The password must be at least 8 characters.",
  authPasswordRules:
    "Use at least 8 characters, including a letter and a number.",
  authEmailInUse: "An account with that email already exists. Sign in.",
  authInvalidCredential: "Incorrect email or password.",
  authTooManyRequests: "Too many attempts. Wait a few minutes and try again.",
  authUserDisabled: "This account is disabled.",
  authPopupBlocked:
    "The browser blocked the Google window. Try again or use email and password.",
  authPopupClosed: "Google sign-in was cancelled.",
  authDifferentCredential:
    "That email is already registered with another sign-in method.",
  authNetwork: "No connection. Check your internet and try again.",
  authNotAllowed: "This sign-in method is not enabled in Firebase.",
  authUnauthorizedDomain:
    "This domain is not authorized in Firebase Authentication.",
  authCredentialInUse: "That account is already linked to another user.",
  authMissingEmail: "Enter your email address.",
  authResetLinkInvalid: "This reset link is invalid or has expired.",
  authEmailDomain:
    "Enter a valid email address. University, work, and personal addresses are accepted.",
  toastAccountInactive:
    "This account had no activity for 12 months, so its notes were deleted.",
  faqGroupGuest: "Guest mode",
  faqGroupAccount: "Account and sync",
  faqGroupPrivacy: "Privacy",
  faqGroupEditor: "Writing and shortcuts",
  faqTrashQ: "How long do deleted notes stay in the trash?",
  faqTrashA:
    "Deleted notes and folders stay in the trash for 10 days. You can restore them or empty the trash sooner.",
  faqExportQ: "Can I export my notes?",
  faqExportA:
    "Yes. Settings can export the library as text or Markdown. An open note can also be exported on its own.",
  faqShareQ: "Can I share a note?",
  faqShareA:
    "With an account, Share creates a read-only link to the note as it is at that moment. Anyone with the link can read that copy for three days. After that the copy is deleted. Sharing again makes a new link. The key stays in the link, not in the address sent to the server.",
  documentTitleHome: "SyncNote — Free Online Notes Taker — Notepad Online",
  documentTitleFaq: "Questions — SyncNote",
  documentTitlePolicies: "Policies — SyncNote",
  documentTitleNew: "New note — SyncNote",
  documentTitleShare: "Shared note — SyncNote",
  documentTitleNotFound: "Page not found — SyncNote",
  documentTitleNotepad: "Online notepad — SyncNote",
  documentTitleNotepadNoSignup: "Online notepad no sign up — SyncNote",
  notFoundTitle: "This page is not here",
  notFoundBody: "The address may be mistyped. You can go back to your notes.",
  notFoundHome: "Back to notes",
  exportNotes: "Export notes",
  exportLibraryText: "Export library as text",
  exportLibraryMarkdown: "Export library as Markdown",
  exportNoteText: "Export note as text",
  exportNoteMarkdown: "Export note as Markdown",
  toastExported: "Download started.",
  shareNote: "Share note",
  toastShareCopied: "Read-only link copied. It works for 3 days.",
  toastShareFail: "Could not create a share link.",
  toastShareUnavailable: "Sign in to share a note.",
  sharePageTitle: "Shared note",
  sharePageMissing: "This shared note is not available. The link may be incomplete or expired.",
  shareCreateMine: "Create my note",
  shareReadOnly: "Read-only copy",
  shareExpiresHint: "This copy lasts 3 days.",
  installApp: "Install app",
  installAppHint: "Add SyncNote to this device and open it from its own icon.",
  vaultChangeTitle: "Change vault passphrase",
  vaultCurrentPassphrase: "Current vault passphrase",
  vaultNewPassphrase: "New vault passphrase",
  toastVaultPassphraseChanged: "Vault passphrase updated.",
  inactivityWarningTitle: "This account has been quiet for a while",
  inactivityWarningBody:
    "If nobody opens or edits notes while signed in for 12 months, SyncNote asks whether to keep or delete the cloud notes. Export a copy if you want a backup.",
  inactivityExpiredTitle: "This account was inactive for 12 months",
  inactivityExpiredBody:
    "You can keep these notes, export a copy, or delete the cloud notes now.",
  inactivityKeep: "Keep my notes",
  inactivityDelete: "Delete these notes",
  inactivityDismiss: "Got it",
  seoNotepadTitle: "Online notepad",
  seoNotepadBody:
    "SyncNote is a quiet online notepad. Write in the browser, organize notes in folders, and keep going without a crowded workspace.",
  seoNotepadCta: "Open the notepad",
  seoNoSignupTitle: "Online notepad, no sign up",
  seoNoSignupBody:
    "Start writing without an account. Guest notes stay in this browser. Create an account later if you want sync across devices.",
  seoNoSignupCta: "Write without signing up",
  policiesOperatorTitle: "Who operates SyncNote",
  policiesOperatorBody:
    "SyncNote is an open-source notes app. Questions about this page can be sent through the public repository issues.",
  policiesAnalyticsTitle: "Analytics",
  policiesAnalyticsBody:
    "When usage measurement is enabled, SyncNote records events such as writing a first note or reaching a limit. Those events never include note text, folder names, or email addresses.",
  policiesRetentionTitle: "Retention and deletion",
  policiesRetentionBody:
    "Deleted notes stay in the trash for 10 days. A read-only share copy lasts 3 days and is then deleted. An account unused for 12 months is warned, then asked on the next visit whether to keep or delete its cloud notes.",
  policiesHostingTitle: "Where data is hosted",
  policiesHostingBody:
    "The website is served by the hosting provider. Account sign-in and encrypted notes use a hosted authentication and database service.",
  policiesGuestStorageTitle: "Guest notes on this device",
  policiesGuestStorageBody:
    "Guest notes stay in this browser as ordinary local data. They are not encrypted with a vault, and clearing site data removes them.",
  policiesContactTitle: "Contact",
  policiesContactBody: "Write through the public repository:",
  toolbarScrollHint: "Swipe for more formatting",
  suggestionsFab: "Suggestions",
  suggestions: "Suggestions",
  suggestionIntro:
    "This mailbox is for the development of this app. Any suggestion is appreciated. The development team keeps watching both the app and the suggestions it receives.",
  suggestionTopic: "Topic",
  suggestionBody: "Description",
  suggestionSend: "Send",
  suggestionSent: "Suggestion sent.",
  suggestionSendFail: "Could not send the suggestion. Try again.",
  suggestionEmpty: "Write a topic and a description.",
  suggestionTopicLong: "The topic can be at most 80 characters.",
  suggestionBodyLong: "The description can be at most 800 characters.",
  suggestionGuest: "Guest",
  suggestionSender: "Sent by",
  suggestionDate: "Date",
  adminSuggestions: "Suggestions",
  adminSuggestionTrash: "Suggestion trash",
  adminUsers: "Users",
  adminUsersBody:
    "Only accounts with no signed-in activity for 12 months appear here.",
  adminSearch: "Search topic or description",
  adminUserSearch: "Search by email",
  adminPageSize: "Per page",
  adminPrev: "Previous",
  adminNext: "Next",
  adminEmpty: "Nothing to show.",
  adminOnly: "This page is only available to the administrator.",
  adminCreated: "Created",
  adminDeleteForeverTitle: "Delete these suggestions forever?",
  adminDeleteForeverBody:
    "The selected suggestions will be removed permanently.",
  adminDeleteUserTitle: "Delete this inactive account's data?",
  adminDeleteUserBody:
    "Notes, folders and the account profile will be removed from the database.",
} as const;

export type MessageKey = keyof typeof en;

const es: Record<MessageKey, string> = {
  appName: "Notas",
  tagline: "Sin ruido, solo ideas",
  loadingNotes: "Cargando tus notas…",
  hideSidebar: "Ocultar panel lateral",
  showSidebar: "Abrir panel lateral",
  closeSidebar: "Cerrar panel lateral",
  newFolder: "Nueva carpeta",
  foldersAndNotes: "Carpetas y notas",
  sidebarPanel: "Panel de carpetas y notas",
  unfiled: "Fuera de carpetas",
  dropHere: "Soltar aquí",
  emptySpaceTitle: "Tu espacio está vacío",
  emptySpaceBody:
    "Crea una carpeta o pulsa el botón + para escribir tu primera nota.",
  untitledNote: "Nota sin título",
  noteAria: "Nota: {title}",
  trash: "Papelera",
  trashEmpty: "La papelera está vacía",
  trashDeletesToday: "Se elimina hoy",
  trashDays: "{count} {unit}",
  day: "día",
  days: "días",
  restore: "Restaurar",
  restoreNote: "Restaurar nota: {title}",
  restoreFolder: "Restaurar carpeta: {name}",
  deleteForever: "Eliminar definitivamente",
  deleteForeverNote: "Eliminar definitivamente: {title}",
  deleteForeverFolder: "Eliminar carpeta definitivamente: {name}",
  emptyTrash: "Vaciar papelera",
  emptyTrashTitle: "¿Vaciar la papelera?",
  emptyTrashBody:
    "Las carpetas y notas de la papelera se eliminarán de forma indefinida. Esta acción no se puede deshacer.",
  deleteForeverTitle: "¿Eliminar esta nota para siempre?",
  deleteForeverBody:
    "La nota se eliminará de forma indefinida. Esta acción no se puede deshacer.",
  deleteForeverFolderTitle: "¿Eliminar esta carpeta para siempre?",
  deleteForeverFolderBody:
    "La carpeta y las notas que contiene se eliminarán de forma indefinida. Esta acción no se puede deshacer.",
  collapseTrash: "Contraer papelera",
  expandTrash: "Expandir papelera",
  guestMode: "Modo invitado",
  guestLocalOnly: "Solo en este navegador",
  folders: "Carpetas",
  notes: "Notas",
  createFreeAccount: "Crear cuenta gratis",
  alreadyHaveAccount: "Ya tengo cuenta",
  yourAccount: "Tu cuenta",
  syncedCloud: "Sincronizado en la nube",
  offlineSaved: "Sin conexión — guardado en este dispositivo",
  signOut: "Cerrar sesión",
  signOutConfirmTitle: "¿Cerrar sesión?",
  signOutConfirmBody: "Tendrás que iniciar sesión de nuevo para ver las notas de esta cuenta.",
  signOutBack: "Volver",
  signOutBackToSettings: "Volver a configuración",
  settings: "Configuración",
  theme: "Tema",
  darkTheme: "Tema oscuro",
  lightTheme: "Tema claro",
  switchToLight: "Cambiar a tema claro",
  switchToDark: "Cambiar a tema oscuro",
  language: "Idioma",
  languageEnglish: "Inglés",
  languageSpanish: "Español",
  chooseLanguage: "Elige tu idioma preferido",
  dictation: "Dictado",
  dictationLanguageMenu: "Idioma de dictado",
  dictationLanguageBrowser: "Idioma del navegador",
  dictationListening: "Escuchando",
  chooseDictationLanguage: "Elige el idioma de dictado",
  close: "Cerrar",
  confirm: "Confirmar",
  cancel: "Cancelar",
  collapseFolder: "Contraer carpeta",
  expandFolder: "Expandir carpeta",
  newSubfolder: "Nueva subcarpeta",
  maxDepth: "Máximo 5 niveles de profundidad",
  rename: "Renombrar",
  renameFolder: "Renombrar carpeta {name}",
  delete: "Eliminar",
  deleteFolder: "Eliminar carpeta {name}",
  notesInFolder: "{count} {unit}",
  emptyFolder: "Carpeta vacía",
  deleteFolderTitle: "¿Eliminar la carpeta «{name}»?",
  deleteFolderBody:
    "La carpeta y sus notas permanecerán en la papelera durante 10 días. Las subcarpetas irán con ella.",
  deleteFolderBodyEmpty:
    "Esta carpeta no tiene notas, así que se eliminará de forma indefinida. Las subcarpetas también se eliminarán.",
  deleteFolderConfirm: "Eliminar carpeta",
  folderName: "Nombre de la carpeta",
  defaultFolderName: "Nueva carpeta",
  copyNote: "Copiar nota",
  copy: "Copiar",
  discardDraft: "Descartar borrador",
  deleteNote: "Eliminar nota",
  draftInMemory: "Borrador en memoria",
  saved: "Guardado",
  undo: "Deshacer",
  redo: "Rehacer",
  startDictation: "Dictar",
  startDictationShortcut: "Dictar (Ctrl+Alt+X)",
  stopDictation: "Detener dictado",
  stopDictationShortcut: "Detener dictado (Ctrl+Alt+X)",
  dictationUnsupported: "El dictado no está disponible en este navegador.",
  dictationMicDenied:
    "No se pudo usar el micrófono. Revisa el permiso e inténtalo de nuevo.",
  dictationMicMissing: "No se encontró un micrófono.",
  dictationNetwork: "El dictado necesita conexión a internet.",
  dictationLanguage: "Este idioma no está disponible para dictado.",
  dictationFailed: "No se pudo iniciar el dictado.",
  editorPlaceholder:
    "Escribe aquí…\n\nLa primera línea se usa como título de la nota.",
  noteContent: "Contenido de la nota",
  word: "palabra",
  words: "palabras",
  clipboardHint: "Pegar y copiar conservan el formato compatible",
  deleteNoteTitle: "¿Eliminar esta nota?",
  deleteNoteBody:
    "La nota irá a la papelera durante 10 días. Después se eliminará de forma indefinida, o puedes vaciar la papelera antes.",
  notesInFolderSummary:
    "{count} {unit} en esta carpeta. Arrastra una nota hasta aquí para moverla.",
  note: "nota",
  notesLower: "notas",
  newNoteInFolder: "Nueva nota en esta carpeta",
  home: "Inicio",
  emptyHeroTitle: "Tus ideas, sin ruido.",
  emptyHeroBody:
    "Escribe sin distracciones. Cada nota se guarda automáticamente {place} mientras escribes.",
  inThisBrowser: "en este navegador",
  inYourAccount: "en tu cuenta",
  newNote: "Nueva nota",
  createFirstNote: "Crear primera nota",
  newNoteShortcut: "Nueva nota (Ctrl+Alt+N)",
  goHome: "Volver al inicio",
  rememberLastNote: "Recordar la última nota",
  rememberLastNoteHint: "Acerca de recordar la última nota",
  rememberLastNoteHintOn:
    "Si está activa, al abrir o recargar el sitio vuelves a la última nota que tenías abierta.",
  rememberLastNoteHintOff:
    "Si está desactivada, el sitio empieza en la vista de inicio.",
  searchNotes: "Buscar notas",
  searchNotesShortcut: "Buscar notas (Ctrl+K)",
  searchNoResults: "Ninguna nota coincide con esa búsqueda.",
  pinnedNotes: "Fijadas",
  pinNote: "Fijar nota",
  unpinNote: "Dejar de fijar",
  pinNoteAria: "Fijar nota: {title}",
  unpinNoteAria: "Dejar de fijar la nota: {title}",
  charactersLeft: "Quedan {count} caracteres",
  errorNoteContentTooLong: "Una nota puede tener hasta {max} caracteres.",
  formatToolbar: "Formato del texto",
  bold: "Negrita",
  italic: "Cursiva",
  underline: "Subrayado",
  highlight: "Resaltar",
  inlineCode: "Código en línea",
  bulletParagraphs: "Lista con puntos",
  checklistParagraphs: "Lista de verificación",
  markChecklistDone: "Marcar como hecha",
  markChecklistNotDone: "Marcar como no hecha",
  indentParagraphs: "Sangrar",
  indentParagraphsShortcut: "Sangrar (Tab)",
  clearFormatting: "Limpiar formato",
  clearSelectionFormatting: "Limpiar formato de la selección",
  clearNoteFormatting: "Limpiar formato de toda la nota",
  textSize: "Tamaño del texto",
  decreaseTextSize: "Reducir tamaño del texto",
  increaseTextSize: "Aumentar tamaño del texto",
  sizeSmall: "Pequeño",
  sizeNormal: "Normal",
  sizeLarge: "Grande",
  limitFoldersTitle: "Límite de carpetas alcanzado",
  limitFoldersGuest:
    "El modo invitado permite guardar hasta 1 carpeta en este navegador. Crea una cuenta gratuita para organizar tus notas en más carpetas.",
  limitFoldersAccount: "Esta cuenta puede guardar hasta {max} carpetas.",
  limitNotesTitle: "Límite de notas alcanzado",
  limitNotesGuest:
    "El modo invitado permite guardar hasta 2 notas en este navegador. Crea una cuenta gratuita para guardar hasta {max} notas y tenerlas siempre contigo.",
  limitNotesAccount:
    "Esta cuenta puede guardar hasta {max} notas. Elimina una nota que ya no necesites para liberar espacio.",
  limitTrashTitle: "Límite de la papelera alcanzado",
  limitTrashGuest:
    "El modo invitado permite guardar hasta 2 notas en la papelera. Vacía la papelera o crea una cuenta gratuita para guardar más.",
  limitTrashAccount: "La papelera admite hasta {max} notas eliminadas.",
  limitGeneralTitle: "Lleva tus notas más lejos",
  limitGeneralGuest:
    "Estás explorando el modo invitado: tus notas viven solo en este navegador, con espacio para 1 carpeta y 2 notas. Con una cuenta gratuita podrás guardar más y sincronizarlas.",
  benefitMoreSpace: "Más espacio: hasta {notes} notas y {folders} carpetas",
  benefitSync: "Sincronización en la nube entre dispositivos",
  benefitAccess: "Acceso desde cualquier navegador con tu cuenta",
  continueAsGuest: "Seguir como invitado",
  gotIt: "Entendido",
  signUpTitle: "Crea tu cuenta",
  signInTitle: "Inicia sesión",
  signUpBody:
    "Guarda tus notas en la nube y accede a ellas desde cualquier dispositivo. Te enviaremos un enlace para confirmar tu correo.",
  signInBody: "Entra para acceder a tus notas desde este y otros dispositivos.",
  signIn: "Iniciar sesión",
  signUp: "Crear cuenta",
  continueGoogle: "Continuar con Google",
  orEmail: "o con tu correo",
  email: "Correo electrónico",
  password: "Contraseña",
  emailPlaceholder: "tu@correo.com",
  passwordMin: "Mínimo 8 caracteres, con una letra y un número",
  passwordPlaceholder: "Tu contraseña",
  enter: "Entrar",
  forgotPassword: "¿Olvidaste la contraseña?",
  resetTitle: "Restablece tu contraseña",
  resetBody:
    "Escribe el correo de tu cuenta. Si usa contraseña, te enviaremos un enlace para restablecerla.",
  sendResetLink: "Enviar enlace",
  backToSignIn: "Volver a iniciar sesión",
  passwordResetSent:
    "Si existe una cuenta con ese correo, enviamos un enlace para restablecer la contraseña.",
  verifyEmailTitle: "Confirma tu correo",
  verifyEmailBody:
    "Confirma {email} antes de que esta cuenta abra las notas en la nube. Abre el enlace del correo y vuelve aquí. Las notas de invitado se quedan en este navegador hasta que el correo quede confirmado.",
  verifyEmailCheck: "Ya lo confirmé",
  verifyEmailResend: "Enviar el enlace otra vez",
  verifyEmailSignOut: "Usar otra cuenta",
  vaultSetupTitle: "Protege tus notas",
  vaultSetupBody:
    "Crea una frase de la bóveda para esta cuenta. Las notas se cifran en este dispositivo antes de sincronizarse, así que las copias guardadas no se pueden leer desde la base de datos. Esta frase no es tu contraseña de inicio de sesión.",
  vaultUnlockTitle: "Desbloquea tus notas",
  vaultUnlockBody:
    "Escribe la frase de la bóveda de esta cuenta. Es distinta de tu contraseña de inicio de sesión.",
  vaultRecoveryTitle: "Guarda tu clave de recuperación",
  vaultRecoveryBody:
    "Si olvidas la frase de la bóveda, esta clave es la única forma de abrir tus notas. SyncNote no puede recuperarla por ti.",
  vaultPassphrase: "Frase de la bóveda",
  vaultPassphraseConfirm: "Confirma la frase de la bóveda",
  vaultPassphraseHint: "Mínimo 8 caracteres, con una letra y un número",
  vaultPassphraseRules:
    "La frase de la bóveda necesita al menos 8 caracteres, una letra y un número.",
  vaultPassphraseMismatch: "Las frases de la bóveda no coinciden.",
  vaultRecoveryKey: "Clave de recuperación",
  vaultCopyRecovery: "Copiar clave de recuperación",
  vaultRecoverySaved: "Guardé esta clave de recuperación en un lugar seguro.",
  vaultCreate: "Crear bóveda",
  vaultUnlock: "Desbloquear notas",
  vaultOpenNotes: "Abrir mis notas",
  vaultUseRecovery: "Usar una clave de recuperación",
  vaultUsePassphrase: "Usar la frase de la bóveda",
  vaultUnlockFailed: "Esa frase de la bóveda no abrió estas notas.",
  vaultRecoveryInvalid: "Esa clave de recuperación no es válida.",
  vaultRecoveryFailed: "Esa clave de recuperación no abrió estas notas.",
  toastVaultRecoveryCopied: "Clave de recuperación copiada al portapapeles.",
  toastVaultSetup: "No se pudo configurar el cifrado de las notas. Inténtalo de nuevo.",
  toastVaultPrepare: "No se pudo abrir la bóveda de notas. Inténtalo de nuevo.",
  faqVaultQ: "¿Alguien puede leer mis notas en la base de datos?",
  faqVaultA:
    "Las notas de una cuenta, su formato y los nombres de las carpetas se cifran en tu dispositivo antes de sincronizarse. Las copias guardadas no se pueden leer sin tu frase de la bóveda o tu clave de recuperación. Si pierdes las dos, las notas no se pueden recuperar.",
  faqSourceQ: "¿Dónde puedo leer el código fuente?",
  faqSourceA:
    "El código es público. Ahí se puede leer cómo se cifran las notas de una cuenta y cómo funciona el inicio de sesión.",
  privacyPolicies: "Políticas",
  welcomeTitle: "Un lugar tranquilo para tus notas",
  welcomeGuest:
    "Como invitado, tus notas se quedan en este navegador. No se envían a ninguna base de datos.",
  welcomeGuestLimits:
    "El modo invitado guarda 1 carpeta y 2 notas en este navegador. Si borras los datos del sitio, se pierden.",
  welcomeAccount:
    "Una cuenta gratuita guarda hasta {notes} notas y {folders} carpetas, y las sincroniza entre tus dispositivos.",
  welcomeLimits:
    "Una cuenta puede guardar hasta {notes} notas y {folders} carpetas, y se sincronizan entre tus dispositivos.",
  welcomeSuggestions:
    "Si quieres escribir a los desarrolladores, el buzón de sugerencias sigue disponible.",
  welcomeOpenSource:
    "El proyecto es de código abierto. Cualquiera puede comprobar estos puntos en el código. Consulta",
  welcomeStart: "Empezar a escribir",
  policiesTitle: "Políticas",
  policiesLead:
    "Esta página explica cómo SyncNote trata tus notas, qué puede confirmar el código público y qué sigue visible.",
  policiesPurposeTitle: "Propósito",
  policiesPurposeBody:
    "SyncNote es una app de notas minimalista. Como invitado puedes probarla en el navegador. Una cuenta da más espacio y sincronización. El producto busca ser silencioso, claro y honesto sobre la privacidad.",
  policiesSecurityTitle: "Cómo está implementada la seguridad",
  policiesSecurityBody:
    "Las notas de una cuenta se cifran en el dispositivo antes de sincronizarse. La frase de la bóveda es distinta de la contraseña de inicio de sesión. La base de datos guarda copias cifradas y claves protegidas.",
  policiesSourceTitle: "Código fuente",
  policiesSourceBody:
    "El repositorio es público para que cualquiera pueda leer cómo funcionan el cifrado y el inicio de sesión:",
  privacyNoticeCanVerifyTitle: "Qué sí permite comprobar el código",
  privacyNoticeCanVerifyIntro:
    "Quien lea el repositorio puede verificar el diseño:",
  privacyNoticeCanVerifyEncrypt:
    "Las notas de cuenta, el formato y los nombres de carpeta se cifran en el navegador antes de llegar a la base de datos.",
  privacyNoticeCanVerifyStored:
    "En la base quedan copias cifradas y claves protegidas. La frase de la bóveda y la clave de recuperación no se guardan ahí.",
  privacyNoticeCanVerifyPassword:
    "La contraseña de inicio de sesión la envía el navegador al servicio de acceso. Esta app no la escribe en la base de datos ni en el almacenamiento del navegador.",
  privacyNoticeCanVerifyRules:
    "Las reglas publicadas piden documentos cifrados.",
  privacyNoticeCanVerifyClose:
    "Eso respalda frases como “en la consola no se ve el texto de las notas de cuenta” y “no guardamos tu contraseña en nuestra base”.",
  privacyNoticeCannotVerifyTitle: "Qué no demuestra solo con abrir el código fuente",
  privacyNoticeCannotVerifyIntro:
    "El código público muestra cómo debería funcionar la app publicada. Quien opera el alojamiento y los servicios en la nube todavía podría desplegar un código distinto, que robe la clave al desbloquear. Por eso las empresas serias combinan código abierto con más señales: versiones etiquetadas, y a veces huellas del paquete publicado.",
  privacyNoticeStillVisibleIntro: "Qué sigue visible",
  privacyNoticeVisibleMeta:
    "El correo de la cuenta, fechas, pins y la estructura de carpetas (identificadores, no nombres).",
  privacyNoticeVisibleSuggestions:
    "Las sugerencias, que no van cifradas de extremo a extremo.",
  privacyNoticeVisibleGuest:
    "Las notas de invitado, que viven solo en ese navegador y no usan la bóveda.",
  privacyNoticeVisibleUnlocked:
    "Con la bóveda abierta en un dispositivo, el texto está descifrado en memoria. Un script malicioso en la página, en ese momento, podría leerlo.",
  privacyNoticeCannotVerifyClose:
    "Si la interfaz promete “nadie puede ver tus notas”, un revisor atento encontrará esos matices. La transparencia ayuda cuando el mensaje es exacto.",
  verificationResent:
    "Si la cuenta todavía necesita confirmación, enviamos otro enlace.",
  verificationStillPending:
    "Ese correo todavía no está confirmado. Abre el enlace del mensaje y vuelve a intentarlo.",
  verificationRequired:
    "Confirma tu correo antes de enviar una sugerencia desde esta cuenta.",
  toastVerificationSend: "No se pudo enviar el correo de confirmación.",
  toastVerificationCheck: "No se pudo comprobar si el correo está confirmado.",
  signUpMigrate:
    "Si tienes notas en modo invitado en este navegador, se subirán cuando confirmes el correo.",
  signInMigrate:
    "Si esta cuenta aún no tiene notas, las de invitado se suben cuando el correo quede confirmado. Si la cuenta ya tiene notas, puedes elegir si subir las notas de invitado que quepan.",
  alreadyHaveAccountQuestion: "¿Ya tienes cuenta?",
  noAccountQuestion: "¿Aún no tienes cuenta?",
  createOneFree: "Crea una gratis",
  toastLoadLocal: "No se pudieron cargar las notas locales.",
  toastLoadCloud: "No se pudieron cargar las notas de tu cuenta.",
  toastMigrateFail:
    "No se pudieron migrar tus notas locales. Se conservaron en este navegador.",
  toastMigrated: "Tus notas locales ya están sincronizadas con tu cuenta.",
  toastCloudHasNotes:
    "Tu cuenta ya tiene notas. Las notas de invitado de este navegador se conservaron sin cambios.",
  guestMergeTitle: "Notas de invitado en este dispositivo",
  guestMergeBody:
    "Este navegador tiene notas de invitado y tu cuenta ya tiene notas. Puedes subir las notas de invitado que quepan en los límites de la cuenta, o dejarlas solo en este navegador.",
  guestMergeUpload: "Subir las que quepan",
  guestMergeKeep: "Dejarlas en este navegador",
  guestNotesBanner:
    "Algunas notas de invitado siguen solo en este navegador. Cierra sesión para verlas aquí. No están en tu cuenta.",
  guestNotesUpload: "Subir las que quepan",
  guestNotesFaq: "Preguntas",
  toastGuestMergePartial:
    "Se subieron {notes} notas y {folders} carpetas. {reason} Cierra sesión para ver lo que quedó en este navegador.",
  toastGuestMergeNone:
    "No se subió nada. {reason} Cierra sesión para ver las notas de invitado en este navegador.",
  toastGuestLimitFolders: "Se alcanzó el límite máximo de carpetas.",
  toastGuestLimitNotes: "Se alcanzó el límite máximo de notas.",
  toastGuestLimitTrash: "Se alcanzó el límite máximo de la papelera.",
  faqTitle: "Preguntas",
  faqBack: "Volver a las notas",
  faqGuestLimitQ: "¿Qué límite tengo como invitado?",
  faqGuestLimitA:
    "El modo invitado puede guardar 1 carpeta, 2 notas y 2 notas en la papelera. Esas notas viven solo en este navegador.",
  faqAccountLimitQ: "¿Qué límite tengo con una cuenta registrada?",
  faqAccountLimitA:
    "Una cuenta puede guardar hasta {notes} notas y {folders} carpetas. Puedes organizar esas notas en cualquier carpeta o sin carpeta. La papelera admite {trash} notas. Las notas se sincronizan entre dispositivos mientras tienes la sesión iniciada.",
  faqGuestAfterSignInQ:
    "Si inicio sesión y tenía notas como invitado, ¿dónde quedan esas notas?",
  faqGuestAfterSignInA:
    "Si la cuenta está vacía, las notas de invitado se suben. Si la cuenta ya tiene notas, puedes subir las que quepan. Lo que no quepa se queda en este navegador. Cierra sesión para volver a ver esas notas de invitado.",
  faqInactiveQ: "Si dejo mi cuenta inactiva, ¿cuándo se borra?",
  faqInactiveA:
    "Una cuenta está inactiva cuando no se ha abierto ni editado con la sesión iniciada durante 12 meses. Después de 10 meses la app muestra un aviso. Después de 12 meses, la siguiente visita pregunta si conservar o borrar las notas. Las notas de invitado no se guardan en nuestros servidores: viven solo en el dispositivo donde se escribieron.",
  faqSyncQ: "¿Cómo veo en el celular las notas del computador?",
  faqSyncA:
    "Inicia sesión con la misma cuenta en los dos dispositivos. Los cambios suelen aparecer en menos de un segundo, sin recargar.",
  faqUndoQ: "¿Cómo puedo deshacer en el celular?",
  faqUndoA:
    "El editor muestra botones de deshacer y rehacer. Ctrl+Z también funciona en el computador.",
  faqMoneyQ: "¿Cómo se monetiza esta aplicación?",
  faqMoneyA:
    "SyncNote es gratis hoy. No cobra por una cuenta y no muestra anuncios.",
  faqMoreSpaceQ: "¿Crear una cuenta da más espacio que el modo invitado?",
  faqMoreSpaceA:
    "Sí. El modo invitado se limita a 1 carpeta y 2 notas en este navegador. Una cuenta tiene más espacio y sincroniza esas notas con tus otros dispositivos.",
  faqPasswordQ: "¿Cómo restablezco mi contraseña?",
  faqPasswordA:
    "En la pantalla de inicio de sesión, elige ¿Olvidaste la contraseña? y escribe tu correo. Si esa cuenta usa contraseña, recibirás un enlace para restablecerla. Las cuentas de Google siguen entrando con Google.",
  faqInstallQ: "¿Puedo instalar SyncNote en el teléfono o el computador?",
  faqInstallA:
    "Sí. Usa Instalar app en Configuración cuando el navegador lo ofrezca, o elige Instalar aplicación o Añadir a la pantalla de inicio en el menú del navegador.",
  faqFindQ: "¿Cómo encuentro una nota o dejo una a mano?",
  faqFindA:
    "Usa el buscador de la barra lateral, o pulsa Ctrl+K. Fija una nota para dejarla arriba de la lista.",
  faqQuickQ: "¿Cómo empiezo una nota en blanco rápido?",
  faqQuickA:
    "Abre la página de nota nueva, o pulsa Ctrl+Alt+N. Chrome y otros navegadores reservan Ctrl+N para una ventana nueva.",
  faqDictateQ: "¿Cómo dicto una nota en el computador?",
  faqDictateA:
    "Abre una nota y pulsa el micrófono, o pulsa Ctrl+Alt+X. Suena un tono corto al empezar a grabar y otro al detener. El micrófono se pone rojo y muestra Escuchando mientras está activo. Púlsalo otra vez para detener, o empieza a escribir en la nota. El dictado usa el idioma del navegador, salvo que elijas inglés o español en Configuración. En el celular el teclado ya trae dictado.",
  faqLengthQ: "¿Hay un límite de largo para una nota?",
  faqLengthA:
    "Sí. Una nota puede tener hasta {max} caracteres. El editor deja de aceptar más texto en ese punto.",
  toastFirebaseGuest: "No se pudo conectar con la nube. Usando el modo invitado.",
  toastSaveNoteLocal: "No se pudo guardar la nota en este navegador.",
  toastSaveNoteCloud: "No se pudo guardar la nota en tu cuenta.",
  toastSaveChange:
    "No se pudo guardar el cambio. Se restauró la última versión guardada.",
  toastDeleteNote: "No se pudo eliminar la nota. Inténtalo de nuevo.",
  toastRestoreNote: "No se pudo restaurar la nota. Inténtalo de nuevo.",
  toastRestoreFolder: "No se pudo restaurar la carpeta. Inténtalo de nuevo.",
  toastEmptyTrash: "No se pudo vaciar la papelera. Inténtalo de nuevo.",
  toastCreateFolder: "No se pudo crear la carpeta. Inténtalo de nuevo.",
  toastRenameFolder: "No se pudo renombrar la carpeta. Inténtalo de nuevo.",
  toastDeleteFolder: "No se pudo eliminar la carpeta. Inténtalo de nuevo.",
  toastMoveNote: "No se pudo mover la nota. Se restauró su ubicación anterior.",
  toastMoveFolder:
    "No se pudo mover la carpeta. Se restauró su ubicación anterior.",
  toastCopyEmpty: "No hay texto para copiar.",
  toastCopied: "Nota copiada",
  toastCopyFail: "No se pudo copiar al portapapeles.",
  toastGoogleSignIn: "No se pudo completar el inicio de sesión con Google.",
  toastSignIn: "No se pudo iniciar sesión. Inténtalo de nuevo.",
  toastSignUp: "No se pudo crear la cuenta. Inténtalo de nuevo.",
  toastPasswordReset: "No se pudo enviar el correo de restablecimiento. Inténtalo de nuevo.",
  toastSignOut: "No se pudo cerrar la sesión. Inténtalo de nuevo.",
  toastGoogleStart: "No se pudo iniciar sesión con Google.",
  errorEmptyFolderName: "El nombre de la carpeta no puede estar vacío.",
  errorFolderNameTooLong: "El nombre no puede superar los {max} caracteres.",
  errorFolderNotFound: "La carpeta destino no existe.",
  errorNoteNotFound: "La nota ya no existe.",
  errorFolderDepth: "Solo se permiten hasta {max} niveles de carpetas.",
  errorFolderMoveCycle: "Una carpeta no puede moverse dentro de sí misma.",
  errorFolderMoveDescendant:
    "Una carpeta no puede moverse dentro de una de sus subcarpetas.",
  errorGuestFolderLimit: "El modo invitado permite guardar hasta 1 carpeta.",
  errorGuestNoteLimit: "El modo invitado permite crear hasta {max} notas.",
  errorGuestTrashLimit:
    "El modo invitado permite guardar hasta {max} notas en la papelera.",
  errorAccountFolderLimit: "Una cuenta permite guardar hasta {max} carpetas.",
  errorAccountTrashLimit: "La papelera admite como máximo {max} notas.",
  errorInvalidSave: "No se pudo guardar la nota o la carpeta.",
  authInvalidEmail: "El correo electrónico no es válido.",
  authMissingPassword: "Escribe tu contraseña.",
  authWeakPassword: "La contraseña debe tener al menos 8 caracteres.",
  authPasswordRules:
    "Usa al menos 8 caracteres, con una letra y un número.",
  authEmailInUse: "Ya existe una cuenta con ese correo. Inicia sesión.",
  authInvalidCredential: "Correo o contraseña incorrectos.",
  authTooManyRequests:
    "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
  authUserDisabled: "Esta cuenta está desactivada.",
  authPopupBlocked:
    "El navegador bloqueó la ventana de Google. Inténtalo de nuevo o usa correo y contraseña.",
  authPopupClosed: "Se canceló el inicio de sesión con Google.",
  authDifferentCredential:
    "Ese correo ya está registrado con otro método de acceso.",
  authNetwork: "No hay conexión. Revisa tu internet e inténtalo de nuevo.",
  authNotAllowed: "El método de acceso no está activado en Firebase.",
  authUnauthorizedDomain:
    "Este dominio no está autorizado en Firebase Authentication.",
  authCredentialInUse: "Esa cuenta ya está vinculada a otro usuario.",
  authMissingEmail: "Escribe tu correo electrónico.",
  authResetLinkInvalid: "Este enlace de restablecimiento no es válido o ya caducó.",
  authEmailDomain:
    "Escribe un correo válido. Se aceptan direcciones universitarias, de trabajo y personales.",
  toastAccountInactive:
    "Esta cuenta no tuvo actividad durante 12 meses, así que se borraron sus notas.",
  suggestions: "Sugerencias",
  suggestionIntro:
    "Este buzón está dedicado al desarrollo de esta aplicación. Cualquier sugerencia es apreciada. El equipo de desarrollo está monitoreando constantemente tanto la aplicación como las sugerencias recibidas.",
  suggestionTopic: "Tema",
  suggestionBody: "Descripción",
  suggestionSend: "Enviar",
  suggestionSent: "Sugerencia enviada.",
  suggestionSendFail: "No se pudo enviar la sugerencia. Inténtalo de nuevo.",
  suggestionEmpty: "Escribe un tema y una descripción.",
  suggestionTopicLong: "El tema puede tener como máximo 80 caracteres.",
  suggestionBodyLong: "La descripción puede tener como máximo 800 caracteres.",
  suggestionGuest: "Invitado",
  suggestionSender: "Enviado por",
  suggestionDate: "Fecha",
  adminSuggestions: "Sugerencias",
  adminSuggestionTrash: "Papelera de sugerencias",
  adminUsers: "Usuarios",
  adminUsersBody:
    "Aquí solo aparecen las cuentas sin actividad con sesión iniciada durante 12 meses.",
  adminSearch: "Buscar por tema o descripción",
  adminUserSearch: "Buscar por correo",
  adminPageSize: "Por página",
  adminPrev: "Anterior",
  adminNext: "Siguiente",
  adminEmpty: "No hay nada que mostrar.",
  adminOnly: "Esta página solo está disponible para el administrador.",
  adminCreated: "Creada",
  adminDeleteForeverTitle: "¿Borrar estas sugerencias de forma indefinida?",
  adminDeleteForeverBody:
    "Las sugerencias seleccionadas se eliminarán de forma permanente.",
  adminDeleteUserTitle: "¿Borrar los datos de esta cuenta inactiva?",
  adminDeleteUserBody:
    "Se eliminarán de la base de datos las notas, las carpetas y el perfil de la cuenta.",
  faqGroupGuest: "Modo invitado",
  faqGroupAccount: "Cuenta y sincronización",
  faqGroupPrivacy: "Privacidad",
  faqGroupEditor: "Escritura y atajos",
  faqTrashQ: "¿Cuánto tiempo permanecen las notas borradas en la papelera?",
  faqTrashA:
    "Las notas y carpetas borradas permanecen en la papelera 10 días. Puedes restaurarlas o vaciar la papelera antes.",
  faqExportQ: "¿Puedo exportar mis notas?",
  faqExportA:
    "Sí. Configuración puede exportar la biblioteca como texto o Markdown. Una nota abierta también se puede exportar sola.",
  faqShareQ: "¿Puedo compartir una nota?",
  faqShareA:
    "Con una cuenta, Compartir crea un enlace de solo lectura a la nota tal como está en ese momento. Quien tenga el enlace puede leer esa copia durante tres días. Después la copia se borra. Compartir otra vez crea un enlace nuevo. La clave vive en el enlace, no en la dirección que llega al servidor.",
  documentTitleHome: "SyncNote — Bloc de notas online gratis",
  documentTitleFaq: "Preguntas — SyncNote",
  documentTitlePolicies: "Políticas — SyncNote",
  documentTitleNew: "Nota nueva — SyncNote",
  documentTitleShare: "Nota compartida — SyncNote",
  documentTitleNotFound: "Página no encontrada — SyncNote",
  documentTitleNotepad: "Bloc de notas online — SyncNote",
  documentTitleNotepadNoSignup: "Bloc de notas online sin registro — SyncNote",
  notFoundTitle: "Esta página no está aquí",
  notFoundBody: "Puede que la dirección esté mal escrita. Puedes volver a tus notas.",
  notFoundHome: "Volver a las notas",
  exportNotes: "Exportar notas",
  exportLibraryText: "Exportar biblioteca como texto",
  exportLibraryMarkdown: "Exportar biblioteca como Markdown",
  exportNoteText: "Exportar nota como texto",
  exportNoteMarkdown: "Exportar nota como Markdown",
  toastExported: "Descarga iniciada.",
  shareNote: "Compartir nota",
  toastShareCopied: "Enlace de solo lectura copiado. Funciona durante 3 días.",
  toastShareFail: "No se pudo crear el enlace para compartir.",
  toastShareUnavailable: "Inicia sesión para compartir una nota.",
  sharePageTitle: "Nota compartida",
  sharePageMissing:
    "Esta nota compartida no está disponible. El enlace puede estar incompleto o haber caducado.",
  shareCreateMine: "Crear mi nota",
  shareReadOnly: "Copia de solo lectura",
  shareExpiresHint: "Esta copia dura 3 días.",
  installApp: "Instalar app",
  installAppHint: "Añade SyncNote a este dispositivo y ábrelo desde su propio icono.",
  vaultChangeTitle: "Cambiar la frase de la bóveda",
  vaultCurrentPassphrase: "Frase actual de la bóveda",
  vaultNewPassphrase: "Nueva frase de la bóveda",
  toastVaultPassphraseChanged: "Frase de la bóveda actualizada.",
  inactivityWarningTitle: "Esta cuenta lleva tiempo sin usarse",
  inactivityWarningBody:
    "Si nadie abre ni edita notas con la sesión iniciada durante 12 meses, SyncNote pregunta si conservar o borrar las notas en la nube. Exporta una copia si quieres un respaldo.",
  inactivityExpiredTitle: "Esta cuenta estuvo inactiva 12 meses",
  inactivityExpiredBody:
    "Puedes conservar estas notas, exportar una copia o borrar ahora las notas en la nube.",
  inactivityKeep: "Conservar mis notas",
  inactivityDelete: "Borrar estas notas",
  inactivityDismiss: "Entendido",
  seoNotepadTitle: "Bloc de notas online",
  seoNotepadBody:
    "SyncNote es un bloc de notas online silencioso. Escribe en el navegador, organiza las notas en carpetas y sigue sin un espacio recargado.",
  seoNotepadCta: "Abrir el bloc de notas",
  seoNoSignupTitle: "Bloc de notas online, sin registro",
  seoNoSignupBody:
    "Empieza a escribir sin cuenta. Las notas de invitado se quedan en este navegador. Crea una cuenta después si quieres sincronizar entre dispositivos.",
  seoNoSignupCta: "Escribir sin registrarte",
  policiesOperatorTitle: "Quién opera SyncNote",
  policiesOperatorBody:
    "SyncNote es una app de notas de código abierto. Las preguntas sobre esta página pueden enviarse en los issues del repositorio público.",
  policiesAnalyticsTitle: "Analítica",
  policiesAnalyticsBody:
    "Cuando la medición de uso está activa, SyncNote registra eventos como escribir la primera nota o llegar a un límite. Esos eventos nunca incluyen el texto de las notas, los nombres de carpeta ni los correos.",
  policiesRetentionTitle: "Conservación y borrado",
  policiesRetentionBody:
    "Las notas borradas permanecen en la papelera 10 días. Una copia de solo lectura para compartir dura 3 días y después se borra. Una cuenta sin uso durante 12 meses recibe un aviso y, en la siguiente visita, pregunta si conservar o borrar sus notas en la nube.",
  policiesHostingTitle: "Dónde se alojan los datos",
  policiesHostingBody:
    "El sitio lo sirve el proveedor de hosting. El inicio de sesión y las notas cifradas usan un servicio alojado de autenticación y base de datos.",
  policiesGuestStorageTitle: "Notas de invitado en este dispositivo",
  policiesGuestStorageBody:
    "Las notas de invitado se quedan en este navegador como datos locales normales. No se cifran con una bóveda, y borrar los datos del sitio las elimina.",
  policiesContactTitle: "Contacto",
  policiesContactBody: "Escribe a través del repositorio público:",
  toolbarScrollHint: "Desliza para ver más formato",
  suggestionsFab: "Sugerencias",
};

const dictionaries: Record<Locale, Record<MessageKey, string>> = { en, es };

export function t(
  locale: Locale,
  key: MessageKey,
  vars?: Record<string, string | number>,
): string {
  let text = dictionaries[locale][key] ?? dictionaries.en[key] ?? key;
  if (!vars) return text;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

function browserLanguages(): string[] {
  if (typeof navigator === "undefined") return [];
  if (navigator.languages?.length) return [...navigator.languages];
  return navigator.language ? [navigator.language] : [];
}

export function readLanguagePreference(): Locale {
  let stored: string | null = null;
  try {
    if (typeof window !== "undefined") {
      stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    }
  } catch {
    // Storage unavailable: fall through to the browser language.
  }
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  return resolveLocale(stored, browserLanguages());
}

export function persistLanguagePreference(locale: Locale): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, locale);
  } catch {
    // Preference persistence is best-effort.
  }
}

export function applyLanguageToDocument(locale: Locale): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
}
