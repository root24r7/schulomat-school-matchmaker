import { describe, expect, it } from "vitest";
import { SUPPORT_AMOUNT_EUR, PAYPAL_TEXT, PAYPAL_URL, paypalUrl } from "@/lib/schulomat/support";
import { SCHOOL_DATA_STAND, dataStandLabel } from "@/lib/schulomat/data-stand";
import { locales, translate, type Language } from "@/lib/schulomat/i18n";

const languages: Language[] = ["de", "en", "ar", "tr", "uk", "ru"];

describe("Unterstützungsbetrag", () => {
  it("verwendet 5 € für die Kaffeekasse und unveränderte Länderbeträge", () => {
    expect(SUPPORT_AMOUNT_EUR).toBe(5);
    expect(PAYPAL_URL).toBe("https://www.paypal.com/paypalme/Root24r7/5");
    expect(PAYPAL_TEXT).toBe("paypal.me/Root24r7/5");
    expect(paypalUrl(10)).toBe("https://www.paypal.com/paypalme/Root24r7/10");
    expect(paypalUrl(20)).toBe("https://www.paypal.com/paypalme/Root24r7/20");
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
