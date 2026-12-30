import { describe, expect, it } from "vitest";

import {
  applyMarksForEdit,
  buildTextSegments,
  clearMarksInRange,
  diffTextEdit,
  getActiveMarkTypes,
  getMarkTypesAtOffset,
  normalizeMarks,
  parseStoredMarks,
  reconcileMarksAfterTextChange,
  continueParagraphPrefixOnEnter,
  hasSubstantiveNoteText,
  indentParagraphs,
  outdentParagraphs,
  paragraphIndexesInRange,
  paragraphBulletsActive,
  paragraphChecklistsActive,
  removeParagraphPrefixOnBackspace,
  toggleMark,
  sliceMarks,
  toggleParagraphBullets,
  toggleParagraphChecklists,
  toggleParagraphChecklistChecked,
} from "./formatting";
import type { TextMark } from "./formatting";

const mark = (
  type: TextMark["type"],
  start: number,
  end: number,
): TextMark => ({ type, start, end });

describe("normalizeMarks", () => {
  it("clamps ranges to the text, drops empties and merges overlaps", () => {
    const result = normalizeMarks(
      [
        mark("bold", 5, 9),
        mark("bold", 0, 6),
        mark("italic", 10, 10),
        mark("underline", -4, 3),
        mark("highlight", 2, 50),
      ],
      12,
    );

    expect(result).toEqual([
      mark("underline", 0, 3),
      mark("bold", 0, 9),
      mark("highlight", 2, 12),
    ]);
  });

  it("merges adjacent ranges of the same type without touching others", () => {
    expect(
      normalizeMarks(
        [
          mark("code", 0, 3),
          mark("bold", 0, 3),
          mark("code", 3, 6),
          mark("italic", 2, 4),
        ],
        6,
      ),
    ).toEqual([
      mark("bold", 0, 3),
      mark("code", 0, 6),
      mark("italic", 2, 4),
    ]);
  });
});

describe("parseStoredMarks", () => {
  it("accepts legacy documents without marks and valid mark lists", () => {
    expect(parseStoredMarks(undefined, 10)).toEqual([]);
    expect(parseStoredMarks(null, 10)).toEqual([]);
    expect(parseStoredMarks([mark("bold", 0, 4)], 10)).toEqual([
      mark("bold", 0, 4),
    ]);
  });

  it("rejects malformed marks instead of trusting stored data", () => {
    expect(parseStoredMarks("bold", 10)).toBeNull();
    expect(parseStoredMarks([{ type: "strike", start: 0, end: 2 }], 10)).toBeNull();
    expect(parseStoredMarks([{ type: "bold", start: 0.5, end: 2 }], 10)).toBeNull();
    expect(parseStoredMarks([{ type: "bold", start: 0, end: 11 }], 10)).toBeNull();
    expect(parseStoredMarks([{ type: "bold", start: 3, end: 3 }], 10)).toBeNull();
  });
});

describe("toggleMark", () => {
  it("adds a mark across the whole selection and removes it when fully covered", () => {
    const added = toggleMark([], "bold", 2, 6);
    expect(added).toEqual([mark("bold", 2, 6)]);
    expect(toggleMark(added, "bold", 2, 6)).toEqual([]);
    expect(toggleMark(added, "italic", 0, 3)).toEqual([
      mark("italic", 0, 3),
      mark("bold", 2, 6),
    ]);
  });

  it("extends partially covered selections instead of removing them", () => {
    const marks = [mark("highlight", 2, 5)];
    expect(toggleMark(marks, "highlight", 3, 8)).toEqual([
      mark("highlight", 2, 8),
    ]);
  });

  it("splits a mark when removing it from the middle", () => {
    const marks = [mark("underline", 0, 10)];
    expect(toggleMark(marks, "underline", 3, 6)).toEqual([
      mark("underline", 0, 3),
      mark("underline", 6, 10),
    ]);
  });

  it("trims marks when toggling a covered edge or extends partial overlaps", () => {
    const marks = [mark("italic", 2, 8)];
    expect(toggleMark(marks, "italic", 2, 4)).toEqual([
      mark("italic", 4, 8),
    ]);
    expect(toggleMark(marks, "italic", 6, 10)).toEqual([
      mark("italic", 2, 10),
    ]);
    expect(toggleMark(marks, "italic", 0, 4)).toEqual([
      mark("italic", 0, 8),
    ]);
  });
});

describe("clearMarksInRange", () => {
  it("removes every mark type inside the range and keeps the rest", () => {
    const marks = [
      mark("bold", 0, 10),
      mark("highlight", 2, 8),
      mark("code", 5, 12),
    ];

    expect(clearMarksInRange(marks, 0, 20)).toEqual([]);
    expect(clearMarksInRange(marks, 3, 6)).toEqual([
      mark("bold", 0, 3),
      mark("highlight", 2, 3),
      mark("highlight", 6, 8),
      mark("bold", 6, 10),
      mark("code", 6, 12),
    ]);
  });
});

describe("getActiveMarkTypes", () => {
  it("only reports marks that fully cover the selection", () => {
    const marks = [
      mark("bold", 0, 6),
      mark("italic", 2, 4),
      mark("highlight", 2, 4),
    ];
    expect(getActiveMarkTypes(marks, 2, 4)).toEqual([
      "bold",
      "italic",
      "highlight",
    ]);
    expect(getActiveMarkTypes(marks, 1, 5)).toEqual(["bold"]);
    expect(getActiveMarkTypes(marks, 4, 4)).toEqual([]);
  });
});

describe("getMarkTypesAtOffset", () => {
  it("reports marks that typing would inherit at a collapsed caret", () => {
    const marks = [mark("bold", 0, 4), mark("italic", 6, 8)];
    expect(getMarkTypesAtOffset(marks, 0)).toEqual(["bold"]);
    expect(getMarkTypesAtOffset(marks, 2)).toEqual(["bold"]);
    expect(getMarkTypesAtOffset(marks, 4)).toEqual(["bold"]);
    expect(getMarkTypesAtOffset(marks, 5)).toEqual([]);
    expect(getMarkTypesAtOffset(marks, 6)).toEqual(["italic"]);
    expect(getMarkTypesAtOffset(marks, 8)).toEqual(["italic"]);
    expect(getMarkTypesAtOffset([], 0)).toEqual([]);
  });
});

describe("applyMarksForEdit", () => {
  it("shifts marks after the insertion and extends marks around typed text", () => {
    const marks = [mark("bold", 0, 4), mark("italic", 6, 8)];

    // Insert at the boundary of bold: bold continues over typed text.
    expect(
      applyMarksForEdit(marks, { start: 4, end: 4, insertedLength: 2 }),
    ).toEqual([
      mark("bold", 0, 6),
      mark("italic", 8, 10),
    ]);

    // Insert inside an unformatted gap shifts only what comes after.
    expect(
      applyMarksForEdit(marks, { start: 5, end: 5, insertedLength: 1 }),
    ).toEqual([
      mark("bold", 0, 4),
      mark("italic", 7, 9),
    ]);
  });

  it("splits and merges marks around deleted text", () => {
    const marks = [mark("underline", 0, 10)];

    // Deleting from the middle keeps a single continuous mark.
    expect(
      applyMarksForEdit(marks, { start: 3, end: 6, insertedLength: 0 }),
    ).toEqual([mark("underline", 0, 7)]);

    // Deleting a boundary trims the mark.
    expect(
      applyMarksForEdit(marks, { start: 0, end: 3, insertedLength: 0 }),
    ).toEqual([mark("underline", 0, 7)]);
    expect(
      applyMarksForEdit(marks, { start: 8, end: 10, insertedLength: 0 }),
    ).toEqual([mark("underline", 0, 8)]);
  });

  it("keeps inherited formatting on replacement but strips it for plain paste", () => {
    const marks = [mark("bold", 0, 6)];

    expect(
      applyMarksForEdit(marks, {
        start: 2,
        end: 4,
        insertedLength: 3,
        inheritFormatting: true,
      }),
    ).toEqual([mark("bold", 0, 7)]);

    expect(
      applyMarksForEdit(marks, {
        start: 2,
        end: 4,
        insertedLength: 3,
        inheritFormatting: false,
      }),
    ).toEqual([
      mark("bold", 0, 2),
      mark("bold", 5, 7),
    ]);

    // Plain paste inside a mark splits it around unformatted pasted text.
    expect(
      applyMarksForEdit(marks, {
        start: 3,
        end: 3,
        insertedLength: 2,
        inheritFormatting: false,
      }),
    ).toEqual([
      mark("bold", 0, 3),
      mark("bold", 5, 8),
    ]);
  });

  it("drops marks completely inside the removed range", () => {
    const marks = [mark("italic", 2, 4), mark("code", 5, 9)];
    expect(
      applyMarksForEdit(marks, { start: 1, end: 6, insertedLength: 0 }),
    ).toEqual([mark("code", 1, 4)]);
  });

  it("applies explicit caret marks instead of inheriting from neighbours", () => {
    const marks = [mark("bold", 0, 4)];

    expect(
      applyMarksForEdit(marks, {
        start: 4,
        end: 4,
        insertedLength: 2,
        insertedMarkTypes: [],
      }),
    ).toEqual([mark("bold", 0, 4)]);

    expect(
      applyMarksForEdit([], {
        start: 0,
        end: 0,
        insertedLength: 3,
        insertedMarkTypes: ["bold", "italic"],
      }),
    ).toEqual([mark("bold", 0, 3), mark("italic", 0, 3)]);

    expect(
      applyMarksForEdit(marks, {
        start: 4,
        end: 4,
        insertedLength: 1,
        inheritFormatting: false,
        insertedMarkTypes: ["italic"],
      }),
    ).toEqual([mark("bold", 0, 4)]);
  });
});

describe("reconcileMarksAfterTextChange", () => {
  it("computes the minimal edit between two plain texts", () => {
    expect(diffTextEdit("note title", "note wide title")).toEqual({
      start: 5,
      end: 5,
      insertedLength: 5,
    });
    expect(diffTextEdit("note title", "note title!")).toEqual({
      start: 10,
      end: 10,
      insertedLength: 1,
    });
    expect(diffTextEdit("abc", "abc")).toEqual({
      start: 3,
      end: 3,
      insertedLength: 0,
    });
  });

  it("keeps marks aligned when typing at a boundary and erasing", () => {
    const marks = [mark("highlight", 5, 10)];
    const typed = reconcileMarksAfterTextChange(marks, "note title", "note wide title");
    expect(typed).toEqual([mark("highlight", 5, 15)]);

    const typedAtEnd = reconcileMarksAfterTextChange(marks, "note title", "note title!");
    expect(typedAtEnd).toEqual([mark("highlight", 5, 11)]);

    const typedBefore = reconcileMarksAfterTextChange(marks, "note title", "noXXte title");
    expect(typedBefore).toEqual([mark("highlight", 7, 12)]);

    const erased = reconcileMarksAfterTextChange(
      typedBefore,
      "noXXte title",
      "note title",
    );
    expect(erased).toEqual([mark("highlight", 5, 10)]);
  });

  it("honours explicit caret marks when reconciling typed text", () => {
    expect(
      reconcileMarksAfterTextChange([], "note", "note!", {
        insertedMarkTypes: ["bold"],
      }),
    ).toEqual([mark("bold", 4, 5)]);
  });
});

describe("buildTextSegments", () => {
  it("splits content into segments with the exact active marks", () => {
    const segments = buildTextSegments("Note title", [
      mark("bold", 0, 4),
      mark("italic", 5, 10),
      mark("highlight", 5, 10),
    ]);

    expect(segments).toEqual([
      { text: "Note", marks: ["bold"] },
      { text: " ", marks: [] },
      { text: "title", marks: ["italic", "highlight"] },
    ]);
    expect(segments.map((segment) => segment.text).join("")).toBe("Note title");
  });

  it("returns no segments for empty content and merges equal neighbours", () => {
    expect(buildTextSegments("", [mark("bold", 0, 3)])).toEqual([]);
    expect(
      buildTextSegments("abc", [mark("code", 0, 1), mark("code", 1, 2)]),
    ).toEqual([
      { text: "ab", marks: ["code"] },
      { text: "c", marks: [] },
    ]);
  });
});

describe("paragraph bullets and indent", () => {
  it("adds a bullet to the caret paragraph and to each selected paragraph", () => {
    const caret = toggleParagraphBullets("one\ntwo", [], 1, 1);
    expect(caret.content).toBe("• one\ntwo");
    expect(caret.active).toBe(true);

    const both = toggleParagraphBullets("one\ntwo", [], 0, 7);
    expect(both.content).toBe("• one\n• two");
    expect(both.content.split("\n")).toEqual(["• one", "• two"]);
    expect(paragraphBulletsActive(both.content, 0, both.content.length)).toBe(
      true,
    );
  });

  it("does not let one dot cover two paragraphs", () => {
    const result = toggleParagraphBullets("alpha\nbeta", [], 0, 10);
    expect(result.content.startsWith("• alpha\n• beta")).toBe(true);
    expect(result.content.includes("• alpha\nbeta")).toBe(false);
  });

  it("removes the dots when every affected paragraph is already bulleted", () => {
    const result = toggleParagraphBullets("• one\n• two", [], 0, 11);
    expect(result.content).toBe("one\ntwo");
    expect(result.active).toBe(false);
  });

  it("bullets a mixed selection instead of clearing the paragraphs that already have a dot", () => {
    const result = toggleParagraphBullets("• one\ntwo", [], 0, 9);
    expect(result.content).toBe("• one\n• two");
  });

  it("keeps inline marks on the paragraph text when the dot is inserted", () => {
    const result = toggleParagraphBullets("note", [mark("bold", 0, 4)], 0, 4);
    expect(result.content).toBe("• note");
    expect(result.marks).toEqual([mark("bold", 2, 6)]);
  });

  it("treats a trailing newline as its own empty paragraph", () => {
    expect(paragraphIndexesInRange("one\n", 4, 4)).toEqual([1]);
    const result = toggleParagraphBullets("one\n", [], 4, 4);
    expect(result.content).toBe("one\n• ");
  });

  it("continues the bullet on Enter and exits from an empty bulleted paragraph", () => {
    const continued = continueParagraphPrefixOnEnter("• one", [], 5);
    expect(continued?.content).toBe("• one\n• ");
    expect(continued?.start).toBe("• one\n• ".length);

    const exited = continueParagraphPrefixOnEnter("• one\n• ", [], 8);
    expect(exited?.content).toBe("• one\n");
    expect(exited?.active).toBe(false);
  });

  it("removes the dot when backspacing right after it", () => {
    const result = removeParagraphPrefixOnBackspace("• note", [], 2);
    expect(result?.content).toBe("note");
    expect(result?.start).toBe(0);
    expect(removeParagraphPrefixOnBackspace("• note", [], 3)).toBeNull();
  });

  it("indents with a leading tab and does not add bullets", () => {
    const indented = indentParagraphs("one\ntwo", [], 0, 7);
    expect(indented.content).toBe("\tone\n\ttwo");
    expect(indented.content.includes("•")).toBe(false);

    const nested = indentParagraphs(
      indented.content,
      [],
      0,
      indented.content.length,
    );
    expect(nested.content).toBe("\t\tone\n\t\ttwo");

    const outdented = outdentParagraphs(
      nested.content,
      [],
      0,
      nested.content.length,
    );
    expect(outdented.content).toBe("\tone\n\ttwo");
  });

  it("keeps indent when toggling bullets and inserts the bullet after the tabs", () => {
    const indented = indentParagraphs("note", [], 0, 4);
    const bulleted = toggleParagraphBullets(
      indented.content,
      [],
      0,
      indented.content.length,
    );
    expect(bulleted.content).toBe("\t• note");
    const cleared = toggleParagraphBullets(
      bulleted.content,
      [],
      0,
      bulleted.content.length,
    );
    expect(cleared.content).toBe("\tnote");
  });

  it("continues indent on Enter and outdents an empty indented paragraph", () => {
    const continued = continueParagraphPrefixOnEnter("\tone", [], 4);
    expect(continued?.content).toBe("\tone\n\t");

    const exited = continueParagraphPrefixOnEnter("\tone\n\t", [], 6);
    expect(exited?.content).toBe("\tone\n");
  });

  it("removes one indent tab when backspacing at the start of the text", () => {
    const result = removeParagraphPrefixOnBackspace("\tnote", [], 1);
    expect(result?.content).toBe("note");
    expect(result?.start).toBe(0);
  });

  it("slices marks to the copied range", () => {
    expect(sliceMarks([mark("code", 2, 8), mark("bold", 0, 3)], 2, 6)).toEqual([
      mark("bold", 0, 1),
      mark("code", 0, 4),
    ]);
  });

  it("does not treat a prefix-only draft as substantive text", () => {
    expect(hasSubstantiveNoteText("• ")).toBe(false);
    expect(hasSubstantiveNoteText("• \n• ")).toBe(false);
    expect(hasSubstantiveNoteText("\t")).toBe(false);
    expect(hasSubstantiveNoteText("\t• ")).toBe(false);
    expect(hasSubstantiveNoteText("☐ ")).toBe(false);
    expect(hasSubstantiveNoteText("☑ ")).toBe(false);
    expect(hasSubstantiveNoteText("\t☐ ")).toBe(false);
    expect(hasSubstantiveNoteText("• note")).toBe(true);
    expect(hasSubstantiveNoteText("☐ note")).toBe(true);
    expect(hasSubstantiveNoteText("\tnote")).toBe(true);
  });
});

describe("paragraph checklists", () => {
  it("adds a checklist to the caret paragraph and to each selected paragraph", () => {
    const caret = toggleParagraphChecklists("one\ntwo", [], 1, 1);
    expect(caret.content).toBe("☐ one\ntwo");
    expect(caret.active).toBe(true);

    const both = toggleParagraphChecklists("one\ntwo", [], 0, 7);
    expect(both.content).toBe("☐ one\n☐ two");
    expect(paragraphChecklistsActive(both.content, 0, both.content.length)).toBe(
      true,
    );
  });

  it("does not let one box cover two paragraphs", () => {
    const result = toggleParagraphChecklists("alpha\nbeta", [], 0, 10);
    expect(result.content.startsWith("☐ alpha\n☐ beta")).toBe(true);
    expect(result.content.includes("☐ alpha\nbeta")).toBe(false);
  });

  it("removes the boxes when every affected paragraph is already a checklist", () => {
    const result = toggleParagraphChecklists("☐ one\n☑ two", [], 0, 11);
    expect(result.content).toBe("one\ntwo");
    expect(result.active).toBe(false);
  });

  it("checks a mixed selection instead of clearing the paragraphs that already have a box", () => {
    const result = toggleParagraphChecklists("☐ one\ntwo", [], 0, 9);
    expect(result.content).toBe("☐ one\n☐ two");
  });

  it("keeps inline marks on the paragraph text when the box is inserted", () => {
    const result = toggleParagraphChecklists("note", [mark("bold", 0, 4)], 0, 4);
    expect(result.content).toBe("☐ note");
    expect(result.marks).toEqual([mark("bold", 2, 6)]);
  });

  it("replaces a bullet with a checklist and a checklist with a bullet", () => {
    const checked = toggleParagraphChecklists("• note", [], 0, 6);
    expect(checked.content).toBe("☐ note");
    const bulleted = toggleParagraphBullets(checked.content, [], 0, 6);
    expect(bulleted.content).toBe("• note");
  });

  it("toggles the checked prefix without moving the paragraph text", () => {
    const checked = toggleParagraphChecklistChecked("☐ milk", [], 0);
    expect(checked?.content).toBe("☑ milk");
    expect(checked?.active).toBe(true);

    const unchecked = toggleParagraphChecklistChecked("☑ milk", [], 2);
    expect(unchecked?.content).toBe("☐ milk");
    expect(toggleParagraphChecklistChecked("milk", [], 0)).toBeNull();
  });

  it("continues a checked item as an unchecked checklist and exits from an empty box", () => {
    const continued = continueParagraphPrefixOnEnter("☑ milk", [], 6);
    expect(continued?.content).toBe("☑ milk\n☐ ");
    expect(continued?.start).toBe("☑ milk\n☐ ".length);

    const exited = continueParagraphPrefixOnEnter("☑ milk\n☐ ", [], 9);
    expect(exited?.content).toBe("☑ milk\n");
    expect(exited?.active).toBe(false);
  });

  it("removes the box when backspacing right after it", () => {
    const result = removeParagraphPrefixOnBackspace("☐ note", [], 2);
    expect(result?.content).toBe("note");
    expect(result?.start).toBe(0);
    expect(removeParagraphPrefixOnBackspace("☐ note", [], 3)).toBeNull();
  });

  it("keeps indent when toggling checklists and inserts the box after the tabs", () => {
    const indented = indentParagraphs("note", [], 0, 4);
    const checked = toggleParagraphChecklists(
      indented.content,
      [],
      0,
      indented.content.length,
    );
    expect(checked.content).toBe("\t☐ note");
    const cleared = toggleParagraphChecklists(
      checked.content,
      [],
      0,
      checked.content.length,
    );
    expect(cleared.content).toBe("\tnote");
  });
});
