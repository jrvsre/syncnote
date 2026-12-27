import { describe, expect, it } from "vitest";

import {
  pageSizeAvailable,
  paginate,
  paginationEnabled,
  suggestionMatches,
  validateSuggestionDraft,
} from "./suggestions";

describe("suggestion helpers", () => {
  const suggestion = {
    id: "1",
    topic: "Modo oscuro",
    body: "El contraste del editor se ve bajo",
    createdAt: "2026-12-26T00:00:00.000Z",
    senderEmail: null,
    senderUid: null,
  };

  it("matches a search against the topic or the description", () => {
    expect(suggestionMatches(suggestion, "oscuro")).toBe(true);
    expect(suggestionMatches(suggestion, "contraste")).toBe(true);
    expect(suggestionMatches(suggestion, "papelera")).toBe(false);
  });

  it("paginates and only enables a page size the list can fill", () => {
    expect(paginate(["a", "b", "c"], 1, 2)).toEqual(["c"]);
    expect(pageSizeAvailable(9, 10)).toBe(false);
    expect(pageSizeAvailable(10, 10)).toBe(true);
    expect(paginationEnabled(10, 10)).toBe(false);
    expect(paginationEnabled(11, 10)).toBe(true);
  });

  it("requires a topic and a description within the length limits", () => {
    expect(validateSuggestionDraft("Tema", "Detalle")).toBeNull();
    expect(validateSuggestionDraft(" ", "Detalle")).toBe("empty");
    expect(validateSuggestionDraft("a".repeat(81), "Detalle")).toBe("topicLong");
  });
});
