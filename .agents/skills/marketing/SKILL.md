---
name: marketing
description: Write a ready-to-paste SyncNote social post in a professional marketing voice. Use when asked to use the marketing skill, promote the last merge, announce specific product changes, or draft a new post for today when no feature is named.
---

# Marketing

Write one social post that a professional product marketer would publish for SyncNote. The person asking will copy that post and paste it on social networks, so the copy itself is the deliverable.

## When to use it

- "Use the marketing skill for the last merge"
- "Usa la skill marketing para el ultimo merge"
- "Use the marketing skill for these changes" plus a list of features
- "Use the marketing skill for a new post"
- "A post for today"
- Any request to promote SyncNote, a shipped change, or a named feature

This skill is not for deploy checklists. Those belong to `release-deploy-notes`.

## Language

The post is always in English.

Write the post in another language only when the person asking explicitly requests that language (for example "in Spanish" or "en español"). A Spanish request to run the skill does not change the post language.

## What to promote

1. If the request names features or changes, promote those. Confirm they exist in the live product or in the merge being announced. Do not invent capabilities.
2. If the request is about the last merge, inspect that merge and promote the user-visible product changes. Skip docs, tests, skills, refactors, and internal rules unless they change something a person using the app would notice.
3. If the request asks for a new post, a post for today, or marketing copy with no feature named, choose one strong product angle and write an evergreen promotional post. Pick a different angle from a generic "notes app" slogan. Useful angles include: write without signing up, a quiet editor, folders and search, sync across devices, dictation on a computer, formatting that survives paste, installable app, privacy of account notes, dark mode, or coming back to a pinned note.
4. If the last merge has no user-visible product change, say so in one short sentence, then still deliver an evergreen post.

### How to inspect the last merge

1. Fetch remote state: `git fetch origin master`.
2. Find the latest merge on `origin/master` with `git log origin/master --merges -1`. In this repository that is usually a `release` pull request merged into `master`.
3. Read the merge commit, the commits it brought in, and the user-visible behavior. Use the pull request description when it helps.
4. Promote only what that merge actually shipped.

If `release` has commits that are not on `master` and the person asks for the last merge, still use the latest merge already on `master`. Use the unmerged `release` diff only when they ask to promote the upcoming release.

## Voice

Write as an in-house product marketer for a small, honest notes app. The reader should feel invited to try the product, not shouted at.

- Lead with the news or the benefit, then the proof in one or two concrete details.
- Use plain language. Prefer "write", "find a note", "open it on your phone" over internal names, stack, or architecture.
- Sound confident and specific. Avoid hype, fake urgency, and empty superlatives ("revolutionary", "game-changing", "best notes app", "you won't believe").
- Keep the product promise: a quiet place to write, with less clutter than a document suite.
- Speak to the person using the app. Guest mode is a real invitation: they can try SyncNote without creating an account.
- Mention the free account only when it helps the post (more room, sync). Do not pitch a paid plan. SyncNote is free to use today and shows no ads.
- Privacy is a trust detail, not a slogan. If you mention it, stay accurate: guests keep notes in the browser; account notes are encrypted on the device before they sync, and the vault passphrase is separate from the sign-in password.
- Dictation is a computer feature in the web app. Phones already offer dictation on the keyboard. Say that clearly when the post is about dictation.

## Post shape

One primary post, ready to paste. Length can be a short announcement or a slightly longer caption; choose what fits the news.

A typical post:

1. A first line that can stand alone in a feed.
2. One to three short lines with the benefit and one concrete detail.
3. A clear invitation to try it.
4. The product URL on its own line: `https://syncnote-live.vercel.app`
5. Two to four relevant hashtags, such as `#SyncNote` `#notes` `#productivity` `#writing`.

Light emoji is fine when it helps scanning. Do not stack emoji or write in all caps.

Do not include a headline like "Suggested post", a character count, a thread, or alternate versions unless the person asked for variants. Do not wrap the post in quotation marks.

## Accuracy

Product facts to stay faithful to:

- Name: SyncNote
- URL: `https://syncnote-live.vercel.app`
- Positioning: a fast, lightweight notepad without distractions. Capture ideas and organize them in folders.
- Guests can start writing in the browser with no account. Guest notes stay in that browser.
- An account syncs notes across devices after the email is confirmed.
- The editor is plain text with optional inline formatting, lists, checklists, search, pinned notes, light and dark theme, and Spanish or English interface.
- SyncNote can be installed from the browser.
- Desktop web dictation is available in the editor.
- Do not claim mobile native apps, sharing links, paid plans, ads, or features that are not in the product.

If a requested claim is not true yet, promote what is true and omit the rest.

## Response

Put the post in a single fenced text block so it can be copied as-is. Inside the fence, include only the paste-ready copy.

Outside the fence, at most one short sentence in the language of the request. If the last merge had nothing user-visible, that sentence can say so. Otherwise the post can stand alone.

Example of the kind of first line that fits a feature launch:

```text
SyncNote now supports dictation in the desktop web app.

Open a note, tap the microphone, and speak. Your words land in the editor so you can keep writing without breaking stride.

Try it: https://syncnote-live.vercel.app

#SyncNote #notes #productivity #dictation
```

The example is a tone sample, not a required template. Adapt the structure to the news, the evergreen angle, or the platform-neutral caption that will actually be pasted.
