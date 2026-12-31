import { afterEach, describe, expect, it, vi } from "vitest";

import {
  isDictationCueSessionActive,
  playDictationCancelCue,
  playDictationStartCue,
} from "./dictation-cues";

class FakeOscillator {
  type = "";
  frequency = {
    setValueAtTime: vi.fn(),
  };
  connect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

class FakeGain {
  gain = {
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
  connect = vi.fn();
}

class FakeAudioContext {
  static current: FakeAudioContext | null = null;
  state: AudioContextState = "running";
  currentTime = 0;
  destination = {};
  oscillators: FakeOscillator[] = [];
  resume = vi.fn(async () => {
    this.state = "running";
  });

  constructor() {
    FakeAudioContext.current = this;
  }

  createOscillator() {
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    return oscillator;
  }

  createGain() {
    return new FakeGain();
  }
}

afterEach(() => {
  playDictationCancelCue();
  if (FakeAudioContext.current) {
    FakeAudioContext.current.oscillators = [];
  }
  vi.unstubAllGlobals();
});

describe("dictation cues", () => {
  it("plays a rising start cue and a falling cancel cue", () => {
    stubAudio();

    playDictationStartCue();
    expect(isDictationCueSessionActive()).toBe(true);
    expect(frequencies()).toEqual([740, 988]);

    playDictationCancelCue();
    expect(isDictationCueSessionActive()).toBe(false);
    expect(frequencies()).toEqual([740, 988, 620, 392]);
  });

  it("plays the cancel cue only once per started session", () => {
    stubAudio();

    playDictationCancelCue();
    expect(frequencies()).toEqual([]);

    playDictationStartCue();
    playDictationCancelCue();
    playDictationCancelCue();
    expect(frequencies()).toEqual([740, 988, 620, 392]);
  });

  it("stays silent when the browser has no audio output", () => {
    vi.stubGlobal("window", {});
    expect(() => playDictationStartCue()).not.toThrow();
    expect(() => playDictationCancelCue()).not.toThrow();
    expect(isDictationCueSessionActive()).toBe(false);
  });
});

function stubAudio() {
  vi.stubGlobal("window", {
    AudioContext: FakeAudioContext,
  });
}

function frequencies(): number[] {
  return (FakeAudioContext.current?.oscillators ?? []).map(
    (oscillator) => oscillator.frequency.setValueAtTime.mock.calls[0]?.[0],
  );
}
