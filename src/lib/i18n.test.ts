import { describe, expect, it } from "vitest";

import { DEFAULT_LOCALE, t } from "./i18n";

describe("i18n", () => {
  it("defaults to English and interpolates variables", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(t("en", "unfiled")).toBe("No folder");
    expect(t("es", "unfiled")).toBe("Sin carpeta");
    expect(t("en", "trashDays", { count: 3, unit: "days" })).toBe("3 days");
    expect(t("en", "signOutConfirmTitle")).toBe("Sign out?");
    expect(t("es", "signOutConfirmTitle")).toBe("¿Cerrar sesión?");
    expect(t("es", "signOutBack")).toBe("Volver");
    expect(t("en", "signOutBackToSettings")).toBe("Back to settings");
  });
});
