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
    expect(t("en", "privacyPolicies")).toBe("Policies");
    expect(t("es", "privacyPolicies")).toBe("Políticas");
    expect(t("en", "welcomeTitle")).toBe("A quiet place for your notes");
    expect(t("es", "welcomeTitle")).toBe("Un lugar tranquilo para tus notas");
    expect(t("en", "toastVaultRecoveryCopied")).toBe(
      "Recovery key copied to the clipboard.",
    );
    expect(t("es", "toastVaultRecoveryCopied")).toBe(
      "Clave de recuperación copiada al portapapeles.",
    );
    expect(t("en", "rememberLastNoteHintOn")).toBe(
      "If this is on, opening or reloading the site returns you to the last note you had open.",
    );
    expect(t("es", "rememberLastNoteHintOff")).toBe(
      "Si está desactivada, el sitio empieza en la vista de inicio.",
    );
    expect(t("en", "policiesSecurityBody")).toContain("The database stores");
    expect(t("es", "policiesSecurityBody")).toContain("La base de datos guarda");
    expect(t("en", "policiesSecurityBody")).not.toMatch(/Firestore|Firebase|Vercel/);
    expect(t("es", "privacyNoticeCanVerifyPassword")).not.toMatch(
      /Firestore|Firebase|localStorage/,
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
