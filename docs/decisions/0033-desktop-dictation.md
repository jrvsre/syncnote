# 0033 — Desktop dictation in the note editor

- **Status:** accepted
- **Date:** 2026-12-29

## Context

On a phone, the system keyboard already offers dictation. On a computer
that path is clumsier, so a microphone button in the editor is useful.
Speech recognition needs a language. The app UI is only English or
Spanish, and `document.documentElement.lang` follows that choice. A
visitor whose browser is Hindi, for example, would be forced into
English if dictation used the interface language.

## Decision

Desktop browsers that expose `SpeechRecognition` or
`webkitSpeechRecognition` get a Dictate button in the note editor top
bar. Phones hide the button. Ctrl+Alt+X (Cmd+Option+X on a Mac) starts
or stops dictation while a note is open. Chrome does not reserve that
combination, and Ctrl, Alt, and X sit together on the left of the
keyboard. Holding Control or Alt keeps dictation running until the
letter arrives, so the same shortcut can start it and stop it.
The recognized text is inserted at the
caret as plain text and inherits the active typing marks.

Recognition language defaults to the first `navigator.languages` tag,
else `navigator.language`, else `en-US`. It does not follow the saved
app language. Settings can override dictation to English or Spanish,
and that choice is saved in `mynotes:dictation-language`. English uses
the browser’s English tag when there is one, otherwise `en-US`. Spanish
uses the browser’s Spanish tag when there is one, otherwise `es-ES`.

The microphone button shows a listening state as soon as dictation
starts: a red control, expanding rings, and a Listening label. That
state clears as soon as dictation stops. The in-app indicator does not
wait for the browser microphone icon, which can lag by about a second.

If the API is missing, the microphone is denied, or recognition fails,
the editor shows a toast. Chrome often ends a session after silence, so
listening restarts until the person stops it.

## Consequences

- No backend, note field, or Firestore rule changes: dictation only
  edits the same plain body and `marks`.
- The 20,000-character cap still applies.
- Audio may be sent to the browser vendor’s speech service, and Chrome
  typically needs a network unless on-device recognition is used.
- Firefox desktop support depends on the browser version; older
  versions show the unavailable toast.
