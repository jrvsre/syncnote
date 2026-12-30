import { expect, test, type Locator, type Page } from "@playwright/test";

async function dismissPrivacyNotice(page: Page) {
  const notice = page.getByRole("dialog", {
    name: "A quiet place for your notes",
  });
  if (await notice.isVisible()) {
    await page.getByRole("button", { name: "Start writing" }).click();
    await expect(notice).toHaveCount(0);
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("mynotes:language", "en");
  });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "New folder" })).toBeVisible();
  await dismissPrivacyNotice(page);
});

test("shows the welcome notice once and opens policies from settings", async ({
  page,
}) => {
  await page.evaluate(() => {
    window.localStorage.removeItem("mynotes:privacy-notice-seen");
  });
  await page.reload();
  const notice = page.getByRole("dialog", {
    name: "A quiet place for your notes",
  });
  await expect(notice).toBeVisible();
  await expect(
    notice.getByText("As a guest, your notes stay in this browser."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start writing" }).click();
  await expect(notice).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("button", { name: "New folder" })).toBeVisible();
  await expect(notice).toHaveCount(0);

  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("link", { name: "Policies" }).click();
  await expect(page.getByRole("heading", { name: "Policies" })).toBeVisible();
  await expect(page.getByText("How security is implemented")).toBeVisible();
});

test("loads the empty guest workspace", async ({ page }) => {
  await expect(
    page.getByRole("heading", { name: "Your ideas, without noise." }),
  ).toBeVisible();
  await expect(page.getByText("Outside folders")).toBeVisible();
  await expect(page.getByRole("button", { name: "New note" })).toBeVisible();
});

test("returns home from the Notes title", async ({ page }) => {
  await createNote(page, "Open note");
  await expect(page.getByRole("textbox", { name: "Note content" })).toBeVisible();

  await page.getByRole("button", { name: "Back to start" }).click();
  await expect(
    page.getByRole("heading", { name: "Your ideas, without noise." }),
  ).toBeVisible();
});

test("opens a blank note from /new", async ({ page }) => {
  await page.goto("/new");
  await expect(page.getByRole("textbox", { name: "Note content" })).toBeVisible();
});

test("searches and pins a note", async ({ page }) => {
  await createNote(page, "Alpha note");
  await page.getByRole("button", { name: "Back to start" }).click();
  await createNote(page, "Beta note");

  await page.getByRole("searchbox", { name: "Search notes" }).fill("Alpha");
  await expect(noteButton(page, "Alpha note")).toBeVisible();
  await expect(noteButton(page, "Beta note")).toHaveCount(0);

  await page.getByRole("searchbox", { name: "Search notes" }).fill("");
  await page.getByRole("button", { name: "Pin note: Alpha note" }).first().click();
  await expect(page.getByText("Pinned")).toBeVisible();
});

test("creates a note and keeps it after reload", async ({ page }) => {
  await createNote(page, "Shopping list");
  await expect(noteButton(page, "Shopping list")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: "New folder" })).toBeVisible();
  await expect(noteButton(page, "Shopping list")).toBeVisible();
});

test("creates a folder and keeps the outside-folders section visible", async ({
  page,
}) => {
  await createNote(page, "Loose idea");
  await createFolder(page, "Work");

  await expect(page.getByText("Outside folders")).toBeVisible();
  await expect(noteButton(page, "Loose idea")).toBeVisible();
  await expect(folderButton(page, "Work")).toBeVisible();
});

test("moves a note into a folder and back out", async ({ page }) => {
  await createNote(page, "Move me");
  await createFolder(page, "Work");

  await dragTo(page, noteButton(page, "Move me"), folderButton(page, "Work"));
  await expect(folderButton(page, "Work")).toContainText("1");

  const outsideFolders = page
    .getByRole("navigation", { name: "Folders and notes" })
    .getByText("Outside folders");
  await dragTo(page, noteButton(page, "Move me"), outsideFolders);
  await expect(noteButton(page, "Move me")).toBeVisible();
  await expect(folderButton(page, "Work")).not.toContainText("1");
});

test("keeps the dictation language chosen in settings", async ({ page }) => {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Dictation" }).click();
  await expect(
    page.getByRole("group", { name: "Choose the dictation language" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Spanish" }).click();
  await expect(page.getByRole("button", { name: /Dictation/ })).toContainText(
    "Spanish",
  );

  await page.reload();
  await expect(page.getByRole("button", { name: "New folder" })).toBeVisible();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("button", { name: /Dictation/ })).toContainText(
    "Spanish",
  );
});

test("sends a note to the trash and restores it", async ({ page }) => {
  await createNote(page, "Temp note");
  await noteButton(page, "Temp note").click();
  await page.getByRole("button", { name: "Delete note" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Delete this note?" })).toBeVisible();
  await dialog.getByRole("button", { name: "Delete note" }).click();

  await expect(noteButton(page, "Temp note")).toHaveCount(0);
  await page.getByRole("button", { name: "Restore note: Temp note" }).click();
  await expect(noteButton(page, "Temp note")).toBeVisible();
});

function noteButton(page: Page, title: string) {
  return page.getByRole("button", { name: `Note: ${title}`, exact: true });
}

function folderButton(page: Page, name: string) {
  return page.locator(`button[title="${name}"]`);
}

async function createNote(page: Page, title: string) {
  await page.locator('button[aria-label="New note"]').click();
  const editor = page.getByRole("textbox", { name: "Note content" });
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.type(title);
  await expect(noteButton(page, title)).toBeVisible();
}

async function createFolder(page: Page, name: string) {
  await page.getByRole("button", { name: "New folder" }).click();
  const input = page.getByRole("textbox", { name: "Folder name" });
  await expect(input).toBeVisible();
  await input.fill(name);
  await input.press("Enter");
  await expect(folderButton(page, name)).toBeVisible();
}

async function dragTo(page: Page, source: Locator, target: Locator) {
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) {
    throw new Error("Could not measure drag source or target.");
  }

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2, {
    steps: 4,
  });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
}
