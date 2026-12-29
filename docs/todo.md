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
5. **Dictation on a computer (to study).** Consider a dictation button that
   writes into the open note. Before implementing it, study how
   the language is chosen: whether a visitor, for example from India, already dictates in
   their language because the system or browser interprets it that way, or whether it depends
   on how this is configured here (app language, document language, or the speech
   recognition API).

Noted on **2026-12-28**.

8. **Home from the logo and the Notes title.** Clicking the icon or
   the Notes title at the top left returns to the initial view
   “Your ideas, without noise.”, the same screen
   that appears when no note or folder is open. It is a
   quick way to clear whatever is open at that moment.
9. **Remember the last note.** Add a settings option
   to remember the last note. If it is selected, opening the site or
   reloading opens that last note. If it is unselected, the initial view
   “Your ideas, without noise.” is always shown, both on reload and
   when visiting the site. It stays unselected by default, matching the
   current behavior.
10. **Protection against abusive load (partial).** Password
    sign-up already asks to verify the email, and the rules close the cloud
    until then (ADR 0030). The client can start App Check; still
    missing are creating the key, watching metrics, and enforcing the block in the console
    (ADR 0031). Still pending are the per-note content cap, quotas
    in the rules, and a limit on repeated writes. Account quotas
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
