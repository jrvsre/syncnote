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
bar. Phones hide the button. The recognized text is inserted at the
caret as plain text and inherits the active typing marks.

Recognition language is the first `navigator.languages` tag, else
`navigator.language`, else `en-US`. It does not follow the saved app
language.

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
