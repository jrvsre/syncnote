---
name: release-deploy-notes
description: Summarize what will deploy when merging the release branch into master, in short bullets focused on what changed and how to validate it in the UI. Use when asked what will deploy, what this release includes, what goes to production when merging release, or what should be validated on deploy.
---

# Release deploy notes

Answer only with what would reach production when merging `release` into `master`.

## When to use it

- "Tell me what will deploy"
- "What will we deploy in this release"
- "What will deploy after merging release"
- "What should we validate on deploy"

## Steps

1. Fetch remote state: `git fetch origin master release`.
2. Compare `origin/master...origin/release`. If `release` does not exist on the remote, use the local `release` branch. If there is no difference, say so in one sentence: nothing is pending deploy.
3. Read the diff, the commits, and, if helpful, the description of the open `release` to `master` pull request.
4. Group by behavior visible to the person using the app. Do not list files, commits, or internal refactors.
5. Skip documentation, tests, skills, and repository rules, unless deploy needs an action outside the UI (for example republishing `firestore.rules` or adding an environment variable). In that case, one bullet at the end.

## Response

Write in the language of the question. Default to English.

Start with one line: `Merging release will deploy:`

Then one short bullet per change. Each bullet says what changed and how to validate it:

- Password recovery from sign-in will deploy. Validate: open Sign in, press Forgot password, request the link, and see the success message.
- The new account note limit, from 100 to 120, will deploy. Validate: while signed in, create notes up to the new cap and see that the warning appears at 120, not at 100.
- A new Settings option called Edit profile will deploy. Validate: open the account menu, enter Settings, and confirm that Edit profile is there and saves the change.

Writing rules:

- Short bullets. One or two sentences.
- Say where to look in the UI and which action confirms the change.
- If a change is not visible on screen, say where to validate it (for example the browser menu to install the app, or Firebase Console for the rules).
- Do not invent changes that are not in the diff between `master` and `release`.
- Do not add a long explanation, test plan, or file list.
