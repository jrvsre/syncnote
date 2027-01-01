# Growth plan: retention, acquisition, and monetization

Product and business overview for SyncNote. It is a living document: each time
one of these items moves forward, update its status here in the same
change. Loose product pending items stay in `docs/todo.md` and technical
phases in `docs/roadmap.md`.

Created on **2026-12-27**. Last update: **2027-01-01**.

## Core idea

Charge when a small group shows that it comes back to use SyncNote. There is no
need to wait for thousands of users: if 100 people do not get
enough value to pay something, 10,000 will not either.

SyncNote already has a good entry point: guest mode lets people write without
signing up.

## How this is updated

- Each item has a stable identifier (`G1`, `G2`…) and lives in one of
  these sections: **In progress**, **Next**, **Pending**, **Done**, or
  **Discarded**.
- When starting an item, move it to **In progress**. When finishing it, move it to
  **Done** with the date and a summary of what landed.
- If it is discarded, move it to **Discarded** with the reason.
- Update the last-update date.
- Items marked *(business)* depend on actions outside the code.

## In progress

Nothing for now.

## Next

Nothing queued in code for this list. Acquisition outreach and willingness to
pay stay in Pending because they depend on business actions.

## Pending

### Acquisition

**G12. Choose a concrete audience.** *(business)* “Free online notes”
competes with Google Keep, Apple Notes, and Notion. Careful paste from
Slack points to people who work remotely and want a quick pad to
copy, organize, and paste formatted text again. Another option is
students who move from a computer to a phone. Try one for a few
weeks and talk to 10–15 of those users.

**G16. First 50–200 users.** *(business)* Post in communities of the
chosen niche, r/SideProject, r/productivity, or Indie Hackers, with a short
video of a note that appears instantly on the phone.

### Monetization

**G19. Test willingness to pay.** When a returning user hits the
limit, show a SyncNote Pro offer with a price and a button to
reserve it. If several click, charge for real.

**G20. Founder offer.** One-time payment or lifetime reduced price for the
first 50–100 users, with limited slots.

**G21. Billing infrastructure.**

- Confirm payment on the server: a Next.js route on Vercel or Cloud
  Functions, which requires the Firebase Blaze plan.
- Validate quotas on the server or in Firestore rules. Today they are validated
  in the browser.
- Review hosting: the Vercel Hobby plan is meant for non-commercial
  use.

**G22. SyncNote Pro.** Build only what the returning group is
willing to pay for. See the business ideas below.

## Done

**G1. Make saving cheaper.** Done on 2026-12-27 (ADR 0024). With a session,
editor changes are batched and saved after 1 second without typing, or at
most every 3 seconds. Validations reuse data from
realtime sync, the initial load reads each collection once, and
moving notes is saved in a single batch.

**G2. Expand the free quota.** Done on 2026-12-27 (ADR 0025). An account
allows 100 notes, 20 folders, and 100 notes in the trash, with no per-folder
cap. The guest keeps 2 notes to nudge account creation. The guest
notice states the real account quota.

**G3. Measure retention.** Done on 2026-12-27 (ADR 0026). Firebase
Analytics records the first note, account creation, edits on
later days, use in another browser, and limits reached, with no
note content. Still missing is confirming in GA4 that the events arrive after
deploy.

**G4. Metadata and share image.** Done on 2026-12-28. The title,
description, and `applicationName` are in English with the SyncNote name. There is
a 1200×630 Open Graph image with the logo and that same description.

**G5. Password recovery.** Done on 2026-12-28. On the sign-in
screen, “Forgot password?” asks for the email and Firebase Auth sends the
reset link. The success message is the same whether or not the account exists.

**G6. Installable PWA.** Done on 2026-12-28. SyncNote can be installed from
the browser: there is a manifest, 192 and 512 px icons, and a service worker that
caches the app shell. Account notes stay in the Firestore
cache; guest notes stay in this browser. The native Expo app is left
for Phase 4.

**G13. Initial language from the browser.** Done on 2026-12-28. On the first
visit, without `mynotes:language`, the interface uses Spanish if the browser asks
for `es` and English in any other case. If the person already chose a language, that
preference is kept.

**G7. Quick capture.** Done on 2026-12-29. `/new` opens a blank note.
The new-note shortcut is Ctrl+Alt+N (Cmd+Option+N on a Mac), because
browsers reserve Ctrl+N for a new window.

**G8. Search and pinned notes.** Done on 2026-12-29. The sidebar can
search note titles and bodies, including with Ctrl+K. A pin keeps a note
in a short list at the top of the sidebar.

**G9. Task lists.** Done on 2026-12-30 (ADR 0035). The format menu can turn
paragraphs into checklists. A click on the box checks the item and strikes
through the rest of that paragraph.

**G10. Export.** Done on 2027-01-01 (ADR 0041). Settings can download the
library as text or Markdown, and an open note can be exported on its own.

**G11. Review inactivity deletion.** Done on 2027-01-01 (ADR 0042). After 10
months the app warns. After 12 months the next visit asks whether to keep,
export, or delete the cloud notes. An administrator can still remove a
long-inactive account.

**G14. University or company emails.** Done on 2027-01-01 (ADR 0044). Email
and password sign-up accepts any valid email domain.

**G15. Own domain.** Done on 2027-01-01 (ADR 0040). The public site is
`https://syncnote.click`. Metadata, sitemap, and the legacy Vercel host
point there.

**G17. Intent SEO.** Done on 2027-01-01. `/online-notepad` and
`/online-notepad-no-sign-up` lead to the editor. `robots.txt` and
`sitemap.xml` list the public pages.

**G18. Share a note with a read-only link.** Done on 2027-01-01 (ADR 0043, ADR 0046).
An account can copy a read-only link to the note as it is at that moment.
The visitor can read the copy and create their own note. The copy lasts
three days and is then deleted. Sharing again creates a new link.

## Discarded

- **Ads.** They contradict the promise of writing without distractions and
  yield little with a small audience.

## Metrics

The most useful signal is how many users come back to write in their second and
fourth week. As an initial reference, aim for at least 20–25% of
people who create an account still writing in the fourth week. With few
users, the important thing is that this curve stabilizes.

| Event | When it is recorded |
| --- | --- |
| `first_note_written` | First note created in an empty library, once per browser. |
| `sign_up` | First session of a newly created account. |
| `return_note_edit` | Once a day, when writing on a day after sign-up (or after the guest’s first writing day). Includes `days_since_start` and `week_since_start`. |
| `second_device` | Sign-in in a new browser with an account that already had data. It is an approximation. |
| `limit_reached` | Each time a quota is reached, with the limit code. |

To see them: Firebase Console → Analytics, or Google Analytics 4. It is useful
to register `user_type` and `limit_code` as custom dimensions,
`week_since_start` as a custom metric or dimension, and mark
`return_note_edit` as a key event.

## Business ideas

1. **Freemium with SyncNote Pro.** It is the model that fits best. The free
   plan covers normal use and Pro adds unlimited notes and folders,
   version history, a 30-day trash, themes, images, and notes
   protected with a password. Trial price: 3–5 USD a month, with an annual
   discount.
2. **Founder offer.** One-time payment or lifetime reduced price for the
   first 50–100 users. It validates quickly and brings early revenue. Limit
   the slots so the project does not carry indefinite costs from too many accounts.
3. **Optional AI features.** Summarize a note, turn it into a task
   list, correct the text, or search by meaning. They have a per-use cost,
   so they would sit inside Pro with a monthly quota. They must be optional and
   discreet to keep the minimalist character.
4. **Specialization for a niche.** If a concrete group is the one that
   returns most, Pro can adapt to it. Remote work: meeting templates,
   reusable snippets, and formatted export to Slack or email.
   Students: organization by subject and summaries.
5. **Plan for small teams.** Shared folders and joint editing,
   charged per person. It is the option with the most revenue potential and the most
   complex. Today, if two devices edit the same note at once, the
   last change wins, so edit conflicts would need to be solved first.

## Suggested order

1. ~~Make saving cheaper, expand the free quota, and measure retention.~~
   (G1–G3)
2. ~~Fix the metadata, add password recovery, and make the
   app installable.~~ (G4–G6)
3. ~~Initial language from the browser.~~ Bring users from a single niche and
   talk with the ones who return. (G12, G16). In code, G9–G11, G14, G15,
   G17, and G18 are done.
4. Offer Pro to that group with a founder offer and build only what
   they are willing to pay for. (G19–G22)
