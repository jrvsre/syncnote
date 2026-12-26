import { describe, expect, it } from "vitest";

import {
  parseClipboardHtml,
  readClipboardPayload,
  serializeClipboardHtml,
} from "./clipboard-formatting";

describe("clipboard formatting", () => {
  it("serializes supported marks as semantic HTML Slack can read", () => {
    const html = serializeClipboardHtml('can look back', [
      { type: "code", start: 4, end: 8 },
    ]);
    expect(html).toBe("can <code>look</code> back");
  });

  it("round-trips bold, italic, underline, highlight and code", () => {
    const content = "Hola mundo";
    const marks = [
      { type: "bold" as const, start: 0, end: 4 },
      { type: "italic" as const, start: 5, end: 10 },
      { type: "underline" as const, start: 5, end: 10 },
      { type: "highlight" as const, start: 5, end: 10 },
      { type: "code" as const, start: 5, end: 10 },
    ];
    const parsed = parseClipboardHtml(serializeClipboardHtml(content, marks));
    expect(parsed).toEqual({ content, marks });
  });

  it("reads Slack inline code from the filename, not from a nearby word", () => {
    const parsed = parseClipboardHtml(
      'so you can look back. Evidence: <code>ec6-test-member-home-card-available-cta.png</code>',
    );
    expect(parsed?.content).toBe(
      "so you can look back. Evidence: ec6-test-member-home-card-available-cta.png",
    );
    const fileStart = parsed!.content.indexOf("ec6-test");
    expect(parsed?.marks).toEqual([
      { type: "code", start: fileStart, end: parsed!.content.length },
    ]);
  });

  it("reads code from our own note span and from monospace styles", () => {
    expect(
      parseClipboardHtml('can <span class="note-code">look</span> back')?.marks,
    ).toEqual([{ type: "code", start: 4, end: 8 }]);
    expect(
      parseClipboardHtml(
        'can <span style="font-family: ui-monospace, Menlo, monospace">look</span> back',
      )?.marks,
    ).toEqual([{ type: "code", start: 4, end: 8 }]);
  });

  it("keeps line breaks and ignores scripts", () => {
    const parsed = parseClipboardHtml(
      "uno<br>dos<div>tres</div><script>alert(1)</script>",
    );
    expect(parsed?.content).toBe("uno\ndos\ntres");
    expect(parsed?.marks).toEqual([]);
  });

  it("falls back to plain text when HTML has no readable content", () => {
    expect(readClipboardPayload("", "solo texto")).toEqual({
      content: "solo texto",
      marks: [],
    });
  });
});
