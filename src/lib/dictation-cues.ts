/**
 * Short editor cues for desktop dictation.
 *
 * The start cue plays when recording begins. The cancel cue plays once
 * when that session ends, whether the person presses the microphone again,
 * types in the note, pastes, or leaves the editor.
 */

export type DictationCueKind = "start" | "cancel";

interface CueNote {
  frequency: number;
  offset: number;
  duration: number;
}

const CUE_NOTES: Record<DictationCueKind, readonly CueNote[]> = {
  start: [
    { frequency: 740, offset: 0, duration: 0.07 },
    { frequency: 988, offset: 0.08, duration: 0.09 },
  ],
  cancel: [
    { frequency: 620, offset: 0, duration: 0.07 },
    { frequency: 392, offset: 0.08, duration: 0.1 },
  ],
};

const CUE_GAIN = 0.07;
const ATTACK_SECONDS = 0.012;

let cueSessionActive = false;
let audioContext: AudioContext | null = null;

/** Marks a dictation session as live and plays the start cue. */
export function playDictationStartCue(): void {
  cueSessionActive = true;
  playCue("start");
}

/**
 * Plays the cancel cue if a start cue already ran for this session.
 * Later stops of the same session stay silent.
 */
export function playDictationCancelCue(): void {
  if (!cueSessionActive) return;
  cueSessionActive = false;
  playCue("cancel");
}

export function isDictationCueSessionActive(): boolean {
  return cueSessionActive;
}

function playCue(kind: DictationCueKind): void {
  try {
    const context = getAudioContext();
    if (!context) return;
    const now = context.currentTime;
    for (const note of CUE_NOTES[kind]) {
      scheduleNote(context, now, note);
    }
  } catch {
    // Audio is best-effort: a blocked or missing output must not stop dictation.
  }
}

function scheduleNote(
  context: AudioContext,
  now: number,
  note: CueNote,
): void {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const startAt = now + note.offset;
  const endAt = startAt + note.duration;

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(note.frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(CUE_GAIN, startAt + ATTACK_SECONDS);
  gain.gain.exponentialRampToValueAtTime(0.0001, endAt);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(endAt + 0.02);
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Constructor = audioContextConstructor();
  if (!Constructor) return null;
  if (!audioContext || audioContext.state === "closed") {
    audioContext = new Constructor();
  }
  if (audioContext.state === "suspended") {
    void audioContext.resume();
  }
  return audioContext;
}

function audioContextConstructor(): (new () => AudioContext) | null {
  const host = window as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return host.AudioContext ?? host.webkitAudioContext ?? null;
}
