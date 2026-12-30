/**
 * Desktop dictation through the browser SpeechRecognition API.
 *
 * Recognition language defaults to the browser/OS language, not the app UI
 * locale. The note editor sets `document.documentElement.lang` to `en` or
 * `es`; leaving `recognition.lang` unset would force those two languages.
 * Settings can override dictation to English or Spanish independently of
 * the interface language.
 */

/** Starts or stops desktop dictation. Ctrl and Alt sit next to X. */
export const DICTATION_SHORTCUT_EVENT = "syncnote:toggle-dictation";

export type DictationShortcutEvent = {
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  key: string;
  repeat?: boolean;
};

/**
 * Matches Ctrl+Alt+X, or Cmd+Option+X on a Mac.
 * The check uses the typed key. When a layout turns a combination into
 * another character, such as », that key stays available for typing.
 */
export function isDictationShortcut(event: DictationShortcutEvent): boolean {
  if (event.repeat || event.shiftKey || !event.altKey) return false;
  if (!(event.ctrlKey || event.metaKey)) return false;
  return event.key.toLowerCase() === "x";
}

/** True for Control, Alt, Shift, and Meta keydowns that precede a shortcut. */
export function isModifierOnlyKey(key: string): boolean {
  return (
    key === "Control" ||
    key === "Alt" ||
    key === "AltGraph" ||
    key === "Meta" ||
    key === "Shift" ||
    key === "OS"
  );
}

export type DictationErrorCode =
  | "unsupported"
  | "not-allowed"
  | "audio-capture"
  | "network"
  | "language-not-supported"
  | "failed";

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  readonly length: number;
  readonly [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

export interface SpeechRecognitionResultListLike {
  readonly length: number;
  readonly [index: number]: SpeechRecognitionResultLike | undefined;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export interface SpeechRecognitionHost {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

export interface SpeechDictationHandlers {
  onFinal: (text: string) => void;
  onInterim: (text: string) => void;
  onError: (code: DictationErrorCode) => void;
  onEnd: () => void;
}

const DEFAULT_DICTATION_LANGUAGE = "en-US";
const ENGLISH_DICTATION_LANGUAGE = "en-US";
const SPANISH_DICTATION_LANGUAGE = "es-ES";

export const DICTATION_LANGUAGE_STORAGE_KEY = "mynotes:dictation-language";
export const DICTATION_LANGUAGE_PREFERENCES = ["browser", "en", "es"] as const;
export type DictationLanguagePreference =
  (typeof DICTATION_LANGUAGE_PREFERENCES)[number];

let activeSession: {
  recognition: SpeechRecognitionLike | null;
  language: string;
  host: SpeechRecognitionHost;
  wantListen: boolean;
} | null = null;

let handlers: SpeechDictationHandlers | null = null;
let bufferedFinals: string[] = [];
let bufferedInterim = "";

export function getSpeechRecognitionConstructor(
  host: SpeechRecognitionHost | null | undefined = defaultHost(),
): SpeechRecognitionConstructor | null {
  if (!host) return null;
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

export function isSpeechDictationSupported(
  host: SpeechRecognitionHost | null | undefined = defaultHost(),
): boolean {
  return getSpeechRecognitionConstructor(host) !== null;
}

/** First non-empty browser language tag, else `en-US`. */
export function dictationLanguageFrom(languages: readonly string[]): string {
  for (const language of languages) {
    const tag = language.trim();
    if (tag) return tag;
  }
  return DEFAULT_DICTATION_LANGUAGE;
}

export function readBrowserDictationLanguage(
  languages: readonly string[] | undefined = defaultLanguages(),
  language: string | undefined = defaultLanguage(),
): string {
  if (languages && languages.length > 0) {
    return dictationLanguageFrom(languages);
  }
  return dictationLanguageFrom(language ? [language] : []);
}

export function isDictationLanguagePreference(
  value: unknown,
): value is DictationLanguagePreference {
  return value === "browser" || value === "en" || value === "es";
}

export function readDictationLanguagePreference(): DictationLanguagePreference {
  try {
    if (typeof window !== "undefined") {
      const stored = window.localStorage.getItem(DICTATION_LANGUAGE_STORAGE_KEY);
      if (isDictationLanguagePreference(stored)) return stored;
    }
  } catch {
    // Storage unavailable: keep the browser language.
  }
  return "browser";
}

export function persistDictationLanguagePreference(
  preference: DictationLanguagePreference,
): void {
  try {
    window.localStorage.setItem(DICTATION_LANGUAGE_STORAGE_KEY, preference);
  } catch {
    // Preference persistence is best-effort.
  }
}

/**
 * Resolves the BCP 47 tag passed to SpeechRecognition.
 * A saved English or Spanish choice wins over the browser language.
 * When the browser already uses that language, keep its regional tag.
 */
export function resolveDictationRecognitionLanguage(
  preference: DictationLanguagePreference = readDictationLanguagePreference(),
  languages: readonly string[] | undefined = defaultLanguages(),
  language: string | undefined = defaultLanguage(),
): string {
  const list =
    languages && languages.length > 0
      ? languages
      : language
        ? [language]
        : [];
  if (preference === "en") {
    return matchingRegionalTag(list, "en") ?? ENGLISH_DICTATION_LANGUAGE;
  }
  if (preference === "es") {
    return matchingRegionalTag(list, "es") ?? SPANISH_DICTATION_LANGUAGE;
  }
  return readBrowserDictationLanguage(languages, language);
}

/**
 * Turns a recognition transcript into text that can be inserted at the caret.
 * Adds a leading space when the caret sits against a word, unless the
 * transcript itself starts with punctuation.
 */
export function prepareDictatedInsert(
  contentBefore: string,
  transcript: string,
): string {
  const text = transcript.replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (!contentBefore) return text;
  const last = contentBefore[contentBefore.length - 1] ?? "";
  if (/\s/.test(last)) return text;
  if (/^[.,!?;:%)\]}]/.test(text)) return text;
  return ` ${text}`;
}

export function readRecognitionUpdate(
  results: SpeechRecognitionResultListLike,
  resultIndex: number,
): { finals: string[]; interim: string } {
  const finals: string[] = [];
  let interim = "";
  const start = Math.max(0, resultIndex);
  for (let index = start; index < results.length; index += 1) {
    const result = results[index];
    const transcript = result?.[0]?.transcript ?? "";
    if (!transcript) continue;
    if (result?.isFinal) finals.push(transcript);
    else interim += transcript;
  }
  return { finals, interim };
}

/** Maps a SpeechRecognition error. `null` means the session can continue. */
export function mapSpeechRecognitionError(
  error: string,
): DictationErrorCode | null {
  if (error === "aborted" || error === "no-speech") return null;
  if (error === "not-allowed" || error === "service-not-allowed") {
    return "not-allowed";
  }
  if (error === "audio-capture") return "audio-capture";
  if (error === "network") return "network";
  if (error === "language-not-supported") return "language-not-supported";
  return "failed";
}

export function bindSpeechDictationHandlers(
  next: SpeechDictationHandlers | null,
): void {
  handlers = next;
  if (!handlers) return;
  const finals = bufferedFinals;
  const interim = bufferedInterim;
  bufferedFinals = [];
  bufferedInterim = "";
  for (const text of finals) handlers.onFinal(text);
  if (interim) handlers.onInterim(interim);
}

export function isSpeechDictationRunning(): boolean {
  return activeSession?.wantListen === true;
}

export function startSpeechDictation(options: {
  language: string;
  host?: SpeechRecognitionHost | null;
}): boolean {
  if (activeSession?.wantListen) return true;

  const host = options.host ?? defaultHost();
  const Constructor = getSpeechRecognitionConstructor(host);
  if (!Constructor || !host) return false;

  activeSession = {
    recognition: null,
    language: options.language,
    host,
    wantListen: true,
  };
  bufferedFinals = [];
  bufferedInterim = "";

  try {
    beginRecognition();
    return true;
  } catch {
    stopSpeechDictation();
    return false;
  }
}

export function stopSpeechDictation(): void {
  const session = activeSession;
  if (!session) return;
  session.wantListen = false;
  const recognition = session.recognition;
  session.recognition = null;
  activeSession = null;
  if (recognition) {
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      recognition.stop();
    } catch {
      try {
        recognition.abort();
      } catch {
        // The browser already ended the session.
      }
    }
  }
  bufferedFinals = [];
  bufferedInterim = "";
  handlers?.onEnd();
}

function beginRecognition(): void {
  const session = activeSession;
  if (!session?.wantListen) return;
  const Constructor = getSpeechRecognitionConstructor(session.host);
  if (!Constructor) {
    emitError("unsupported");
    stopSpeechDictation();
    return;
  }

  const recognition = new Constructor();
  session.recognition = recognition;
  recognition.lang = session.language;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    if (!activeSession?.wantListen) return;
    const update = readRecognitionUpdate(event.results, event.resultIndex);
    for (const text of update.finals) emitFinal(text);
    emitInterim(update.interim);
  };

  recognition.onerror = (event) => {
    if (!activeSession?.wantListen) return;
    const code = mapSpeechRecognitionError(event.error);
    if (!code) return;
    emitError(code);
    stopSpeechDictation();
  };

  recognition.onend = () => {
    if (!activeSession?.wantListen) return;
    activeSession.recognition = null;
    try {
      beginRecognition();
    } catch {
      emitError("failed");
      stopSpeechDictation();
    }
  };

  recognition.start();
}

function emitFinal(text: string): void {
  if (handlers) handlers.onFinal(text);
  else bufferedFinals.push(text);
}

function emitInterim(text: string): void {
  bufferedInterim = text;
  handlers?.onInterim(text);
}

function emitError(code: DictationErrorCode): void {
  handlers?.onError(code);
}

function defaultHost(): SpeechRecognitionHost | null {
  if (typeof window === "undefined") return null;
  return window as unknown as SpeechRecognitionHost;
}

function defaultLanguages(): readonly string[] | undefined {
  if (typeof navigator === "undefined") return undefined;
  if (navigator.languages?.length) return [...navigator.languages];
  return undefined;
}

function defaultLanguage(): string | undefined {
  if (typeof navigator === "undefined") return undefined;
  return navigator.language || undefined;
}

function languagePrefix(tag: string): string {
  return tag.trim().toLowerCase().split("-")[0] ?? "";
}

function matchingRegionalTag(
  languages: readonly string[],
  prefix: "en" | "es",
): string | null {
  for (const language of languages) {
    const tag = language.trim();
    if (tag && languagePrefix(tag) === prefix) return tag;
  }
  return null;
}
