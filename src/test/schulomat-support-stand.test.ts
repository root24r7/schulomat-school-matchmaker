import { describe, expect, it } from "vitest";
import { MINIMUM_SUPPORT_EUR, PAYPAL_TEXT, PAYPAL_URL, paypalUrl } from "@/lib/schulomat/support";
import { SCHOOL_DATA_STAND, dataStandLabel } from "@/lib/schulomat/data-stand";
import { locales, translate, type Language } from "@/lib/schulomat/i18n";

const languages: Language[] = ["de", "en", "ar", "tr", "uk", "ru"];

describe("Unterstützungsbetrag", () => {
  it("bittet überall um mindestens 5 €", () => {
    expect(MINIMUM_SUPPORT_EUR).toBe(5);
    expect(PAYPAL_URL).toBe("https://www.paypal.com/paypalme/Root24r7/5");
    expect(PAYPAL_TEXT).toBe("paypal.me/Root24r7/5");
    expect(paypalUrl(10)).toBe("https://www.paypal.com/paypalme/Root24r7/10");
    expect(paypalUrl(20)).toBe("https://www.paypal.com/paypalme/Root24r7/20");
  });

  it("zeigt den Mindestbetrag in allen sechs Sprachen", () => {
    for (const language of languages) {
      const button = translate(language, "ab 5 € über PayPal senden");
      const footer = translate(language, "ab 5 € für die Kaffeekasse");
      const support = translate(
        language,
        "Der Schul-O-Mat erspart dir im Schnitt rund 4,5 Stunden mühsame Online-Recherche und 2 bis 3 unnötige Besichtigungstermine. Wenn dir die Übersicht geholfen hat, freue ich mich über mindestens 5 € für die Kaffeekasse & Serverkosten.",
      );
      const print = translate(
        language,
        "Der Schul-O-Mat erspart dir rund 4,5 Stunden Recherche und 2 bis 3 Besichtigungen? Über mindestens 5 € für Kaffeekasse & Serverkosten freue ich mich:",
      );
      expect(button).toContain("5");
      expect(footer).toContain("5");
      expect(support).toContain("5");
      expect(print).toContain("5");
      // Kein einziger Hinweis mehr auf den alten 2-€-Betrag.
      for (const text of [button, footer, support, print]) expect(text).not.toMatch(/(^|[^\d,])2 ?€/);
    }
  });

  it("nennt den PayPal-Link in der Datenschutzerklärung mit 5 €", () => {
    const note = translate(
      "de",
      "Beim Klick auf Schul-Websites, Google-Maps-Routen oder den freiwilligen Unterstützungs-Link zu PayPal (paypal.me/Root24r7/5) gelten die Datenschutzbestimmungen des jeweiligen Anbieters.",
    );
    expect(note).toContain("paypal.me/Root24r7/5");
    expect(note).not.toContain("Root24r7/2");
  });
});

describe("Stand der Schuldaten", () => {
  it("zeigt nur die Jahreszahl, solange kein Monat hinterlegt ist", () => {
    expect(SCHOOL_DATA_STAND.month).toBe(0);
    expect(dataStandLabel("de-DE")).toBe("2026");
    expect(dataStandLabel("en-GB")).toBe("2026");
  });

  it("schreibt den Monat in der gewählten Sprache aus", () => {
    const stand = { year: 2026, month: 3 };
    expect(dataStandLabel("de-DE", stand)).toBe("März 2026");
    expect(dataStandLabel("en-GB", stand)).toBe("March 2026");
    expect(dataStandLabel("tr-TR", stand)).toBe("Mart 2026");
  });

  it("übersetzt den Hinweistext in alle sechs Sprachen", () => {
    for (const language of languages) {
      const text = translate(language, "Stand der Schuldaten: {stand}", {
        stand: dataStandLabel(locales[language]),
      });
      expect(text).toContain("2026");
      expect(text).not.toContain("{stand}");
    }
    expect(translate("en", "Stand der Schuldaten: {stand}", { stand: "2026" })).toBe(
      "School data as of 2026",
    );
  });
});
