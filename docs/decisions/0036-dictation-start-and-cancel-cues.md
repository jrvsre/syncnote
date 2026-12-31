# 0036 — Start and cancel cues for desktop dictation

- **Status:** accepted
- **Date:** 2026-12-31

## Context

Desktop dictation already shows a listening state on the microphone
(ADR 0033). That state can lag behind the click, and dictation can end
in more than one way: pressing the microphone again, typing in the note,
pasting, cutting, pressing Escape, or leaving the editor. A short sound
makes the start and the stop obvious without looking at the button.

## Decision

When dictation starts recording, the editor plays a short rising cue.
When that session ends, it plays a short falling cue. The cancel cue
runs once per session, for every stop path, including typing where
dictation was inserting text. The cues are synthesized in the browser
with the Web Audio API, so the app does not ship audio files. If audio
is blocked or missing, dictation still starts and stops as before.

## Consequences

- No note field, storage key, or Firestore rule changes.
- The cues stay in `src/lib/dictation-cues.ts` and are triggered from
  the editor, not from the speech recognition session itself.
- A failed start does not play either cue.
