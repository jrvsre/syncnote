import { describe, expect, it } from "vitest";

import {
  DEFAULT_LOCALE,
  detectBrowserLocale,
  resolveLocale,
  t,
} from "./i18n";

describe("i18n", () => {
  it("defaults to English and interpolates variables", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(t("en", "unfiled")).toBe("Outside folders");
    expect(t("es", "unfiled")).toBe("Fuera de carpetas");
    expect(t("en", "trashDays", { count: 3, unit: "days" })).toBe("3 days");
    expect(t("en", "signOutConfirmTitle")).toBe("Sign out?");
    expect(t("es", "signOutConfirmTitle")).toBe("¿Cerrar sesión?");
    expect(t("es", "signOutBack")).toBe("Volver");
    expect(t("en", "signOutBackToSettings")).toBe("Back to settings");
    expect(t("en", "dictationListening")).toBe("Listening");
    expect(t("es", "dictationListening")).toBe("Escuchando");
    expect(t("en", "dictationLanguageMenu")).toBe("Dictation language");
    expect(t("es", "dictationLanguageMenu")).toBe("Idioma de dictado");
    expect(t("en", "privacyPolicies")).toBe("Privacy");
    expect(t("es", "privacyPolicies")).toBe("Privacidad");
    expect(t("en", "privacyNoticeCanVerifyTitle")).toBe(
      "What the code lets you check",
    );
    expect(t("es", "privacyNoticeCanVerifyTitle")).toBe(
      "Qué sí permite comprobar el código",
    );
  });

  it("uses the first supported browser language when nothing is saved", () => {
    expect(detectBrowserLocale(["es-CO", "en"])).toBe("es");
    expect(detectBrowserLocale(["en-US", "es"])).toBe("en");
    expect(detectBrowserLocale(["fr-FR", "es-MX"])).toBe("es");
    expect(detectBrowserLocale(["fr-FR"])).toBe("en");
    expect(detectBrowserLocale([])).toBe("en");
  });

  it("keeps a saved language ahead of the browser language", () => {
    expect(resolveLocale("en", ["es-CO"])).toBe("en");
    expect(resolveLocale("es", ["en-US"])).toBe("es");
    expect(resolveLocale(null, ["es-CO"])).toBe("es");
    expect(resolveLocale("fr", ["en-GB"])).toBe("en");
  });
});
