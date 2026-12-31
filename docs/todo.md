# Todo

Pending backlog. Living list of things to do or to study; it will keep
being updated. The phase plan lives in `docs/roadmap.md` and the retention,
acquisition, and monetization plan lives in `docs/growth-plan.md`.

When an item is closed, mark it done or remove it. If it is discarded,
say so here.

## Pending

Noted on **2026-12-26**.

4. **Sticky notes (to study).** Consider sticky-style notes that can be
   dragged across the screen and resized, visible even when
   switching folders or notes, so a reminder stays more present.

Noted on **2026-12-28**.

10. **Protection against abusive load (partial).** Password
    sign-up already asks to verify the email, and the rules close the cloud
    until then (ADR 0030). The client can start App Check; still
    missing are creating the key, watching metrics, and enforcing the block in the console
    (ADR 0031). A note body is capped at 20,000 characters in the domain,
    the repositories, and `firestore.rules` (ADR 0032). Still pending are
    quotas in the rules and a limit on repeated writes. Account quotas
    (100 notes, 20 folders, and 100 in the trash) are still validated on the
    client.

## Done

Closed on **2026-12-26**.

1. **Guest and account avatar.** The guest shows a person
   silhouette. With a session, the circle shows a single initial: the first letter
   of the name or, if there is no name, of the email.
2. **Tab title.** The `<title>` is
   `SyncNote — Free Online Notes Taker — Notepad Online`.
3. **Empty-state hint.** “You can also use the button or press
   Ctrl+N” was removed.
6. **Indentation without automatic bullets.** `Tab` and the indent button indent
   the text without `• `. Bullets come only from the format menu (ADR 0015).
7. **More visible guest quota.** The folder and note bars fill
   with use and pulse when the quota is reached.

Closed on **2026-12-29**.

8. **Home from the logo and the Notes title.** Clicking the icon or
   the Notes title returns to “Your ideas, without noise.”
9. **Remember the last note.** Settings can reopen the last note on
   visit or reload. The option stays off by default.
11. **Per-note content cap.** A note body is limited to 20,000
    characters (ADR 0032).
12. **Dictation on a computer.** A microphone button in the editor
    writes speech into the open note on desktop. Recognition uses the
    browser language, not the interface language, unless Settings
    chooses English or Spanish. The microphone shows a listening state
    while dictation is on. Ctrl+Alt+X starts or stops dictation
    (ADR 0033). A short sound plays when recording starts and another
    when dictation stops (ADR 0036).
