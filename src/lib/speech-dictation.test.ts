import { afterEach, describe, expect, it, vi } from "vitest";

import {
  bindSpeechDictationHandlers,
  dictationLanguageFrom,
  isDictationShortcut,
  isModifierOnlyKey,
  isSpeechDictationRunning,
  isSpeechDictationSupported,
  mapSpeechRecognitionError,
  prepareDictatedInsert,
  readBrowserDictationLanguage,
  readDictationLanguagePreference,
  readRecognitionUpdate,
  resolveDictationRecognitionLanguage,
  startSpeechDictation,
  stopSpeechDictation,
} from "./speech-dictation";
import type {
  SpeechRecognitionEventLike,
  SpeechRecognitionHost,
  SpeechRecognitionLike,
} from "./speech-dictation";

class FakeRecognition implements SpeechRecognitionLike {
  static instances: FakeRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  started = false;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;

  constructor() {
    FakeRecognition.instances.push(this);
  }

  start() {
    this.started = true;
  }

  stop() {
    this.started = false;
    this.onend?.();
  }

  abort() {
    this.started = false;
  }
}

afterEach(() => {
  stopSpeechDictation();
  bindSpeechDictationHandlers(null);
  FakeRecognition.instances = [];
  vi.unstubAllGlobals();
});

describe("speech dictation", () => {
  it("uses the first browser language tag, not a later fallback", () => {
    expect(dictationLanguageFrom(["hi-IN", "en-US"])).toBe("hi-IN");
    expect(dictationLanguageFrom(["  es-CO  "])).toBe("es-CO");
    expect(dictationLanguageFrom(["", "fr-FR"])).toBe("fr-FR");
    expect(dictationLanguageFrom([])).toBe("en-US");
  });

  it("matches the dictation shortcut and ignores typing keys", () => {
    const shortcut = {
      ctrlKey: true,
      metaKey: false,
      altKey: true,
      shiftKey: false,
      key: "x",
    };
    expect(isDictationShortcut(shortcut)).toBe(true);
    expect(isDictationShortcut({ ...shortcut, key: "X" })).toBe(true);
    expect(
      isDictationShortcut({ ...shortcut, ctrlKey: false, metaKey: true }),
    ).toBe(true);
    expect(isDictationShortcut({ ...shortcut, altKey: false })).toBe(false);
    expect(isDictationShortcut({ ...shortcut, shiftKey: true })).toBe(false);
    expect(isDictationShortcut({ ...shortcut, key: "c" })).toBe(false);
    expect(isDictationShortcut({ ...shortcut, key: "»" })).toBe(false);
    expect(isDictationShortcut({ ...shortcut, repeat: true })).toBe(false);
  });

  it("treats modifier keydowns as holds, not typing", () => {
    expect(isModifierOnlyKey("Control")).toBe(true);
    expect(isModifierOnlyKey("Alt")).toBe(true);
    expect(isModifierOnlyKey("AltGraph")).toBe(true);
    expect(isModifierOnlyKey("Meta")).toBe(true);
    expect(isModifierOnlyKey("Shift")).toBe(true);
    expect(isModifierOnlyKey("x")).toBe(false);
    expect(isModifierOnlyKey("Escape")).toBe(false);
  });

  it("reads navigator languages for dictation", () => {
    expect(readBrowserDictationLanguage(["pt-BR", "en"], "en-US")).toBe("pt-BR");
    expect(readBrowserDictationLanguage([], "ja-JP")).toBe("ja-JP");
    expect(readBrowserDictationLanguage(undefined, undefined)).toBe("en-US");
  });

  it("keeps the browser language unless English or Spanish is chosen", () => {
    expect(
      resolveDictationRecognitionLanguage("browser", ["hi-IN", "en-US"]),
    ).toBe("hi-IN");
    expect(resolveDictationRecognitionLanguage("en", ["es-CO", "en"])).toBe(
      "en",
    );
    expect(resolveDictationRecognitionLanguage("en", ["fr-FR"])).toBe("en-US");
    expect(resolveDictationRecognitionLanguage("en", ["en-GB", "es"])).toBe(
      "en-GB",
    );
    expect(resolveDictationRecognitionLanguage("es", ["en-US"])).toBe("es-ES");
    expect(resolveDictationRecognitionLanguage("es", ["es-CO", "en"])).toBe(
      "es-CO",
    );
  });

  it("defaults dictation language to the browser when nothing is saved", () => {
    expect(readDictationLanguagePreference()).toBe("browser");
  });

  it("detects the prefixed or standard constructor", () => {
    expect(isSpeechDictationSupported({})).toBe(false);
    expect(
      isSpeechDictationSupported({
        webkitSpeechRecognition: FakeRecognition,
      }),
    ).toBe(true);
    expect(
      isSpeechDictationSupported({ SpeechRecognition: FakeRecognition }),
    ).toBe(true);
  });

  it("adds a space between words and keeps punctuation attached", () => {
    expect(prepareDictatedInsert("", "Hello")).toBe("Hello");
    expect(prepareDictatedInsert("Hello", "world")).toBe(" world");
    expect(prepareDictatedInsert("Hello ", "world")).toBe("world");
    expect(prepareDictatedInsert("Hello\n", "world")).toBe("world");
    expect(prepareDictatedInsert("Hello", ", friend")).toBe(", friend");
    expect(prepareDictatedInsert("Hello", "   ")).toBe("");
  });

  it("reads final and interim transcripts from a result event", () => {
    const results = {
      length: 2,
      0: { isFinal: true, length: 1, 0: { transcript: "Hello" } },
      1: { isFinal: false, length: 1, 0: { transcript: " wor" } },
    };
    expect(readRecognitionUpdate(results, 0)).toEqual({
      finals: ["Hello"],
      interim: " wor",
    });
    expect(readRecognitionUpdate(results, 1)).toEqual({
      finals: [],
      interim: " wor",
    });
  });

  it("ignores silence and abort errors", () => {
    expect(mapSpeechRecognitionError("no-speech")).toBeNull();
    expect(mapSpeechRecognitionError("aborted")).toBeNull();
    expect(mapSpeechRecognitionError("not-allowed")).toBe("not-allowed");
    expect(mapSpeechRecognitionError("service-not-allowed")).toBe("not-allowed");
    expect(mapSpeechRecognitionError("audio-capture")).toBe("audio-capture");
    expect(mapSpeechRecognitionError("network")).toBe("network");
    expect(mapSpeechRecognitionError("language-not-supported")).toBe(
      "language-not-supported",
    );
    expect(mapSpeechRecognitionError("boom")).toBe("failed");
  });

  it("starts recognition in the requested language and restarts after silence", () => {
    const host: SpeechRecognitionHost = {
      SpeechRecognition: FakeRecognition,
    };
    const finals: string[] = [];
    const interim: string[] = [];
    bindSpeechDictationHandlers({
      onFinal: (text) => finals.push(text),
      onInterim: (text) => interim.push(text),
      onError: () => {},
      onEnd: () => {},
    });

    expect(startSpeechDictation({ language: "hi-IN", host })).toBe(true);
    expect(isSpeechDictationRunning()).toBe(true);
    const first = FakeRecognition.instances[0];
    expect(first?.lang).toBe("hi-IN");
    expect(first?.continuous).toBe(true);
    expect(first?.interimResults).toBe(true);

    first?.onresult?.({
      resultIndex: 0,
      results: {
        length: 1,
        0: { isFinal: false, length: 1, 0: { transcript: "namaste" } },
      },
    });
    first?.onresult?.({
      resultIndex: 0,
      results: {
        length: 1,
        0: { isFinal: true, length: 1, 0: { transcript: "namaste" } },
      },
    });
    expect(interim).toEqual(["namaste", ""]);
    expect(finals).toEqual(["namaste"]);

    first?.onend?.();
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(isSpeechDictationRunning()).toBe(true);

    stopSpeechDictation();
    expect(isSpeechDictationRunning()).toBe(false);
  });

  it("stops and reports a denied microphone", () => {
    const host: SpeechRecognitionHost = {
      webkitSpeechRecognition: FakeRecognition,
    };
    const errors: string[] = [];
    bindSpeechDictationHandlers({
      onFinal: () => {},
      onInterim: () => {},
      onError: (code) => errors.push(code),
      onEnd: () => {},
    });

    expect(startSpeechDictation({ language: "en-US", host })).toBe(true);
    FakeRecognition.instances[0]?.onerror?.({ error: "not-allowed" });
    expect(errors).toEqual(["not-allowed"]);
    expect(isSpeechDictationRunning()).toBe(false);
  });

  it("returns false when the browser has no recognition API", () => {
    expect(startSpeechDictation({ language: "en-US", host: {} })).toBe(false);
    expect(isSpeechDictationRunning()).toBe(false);
  });

  it("buffers results until the editor binds again", () => {
    const host: SpeechRecognitionHost = {
      SpeechRecognition: FakeRecognition,
    };
    expect(startSpeechDictation({ language: "en-US", host })).toBe(true);
    FakeRecognition.instances[0]?.onresult?.({
      resultIndex: 0,
      results: {
        length: 1,
        0: { isFinal: true, length: 1, 0: { transcript: "later" } },
      },
    });

    const finals: string[] = [];
    bindSpeechDictationHandlers({
      onFinal: (text) => finals.push(text),
      onInterim: () => {},
      onError: () => {},
      onEnd: () => {},
    });
    expect(finals).toEqual(["later"]);
  });
});
