import { describe, expect, it } from "vitest";
import {
  defaultFilters,
  isVerifiedGermanAddress,
  schoolSchema,
  shortAddressLabel,
  sortByDistance,
} from "@/lib/schulomat/model";
import { languageOptions, translate } from "@/lib/schulomat/i18n";
import { DISTRICT_NOTE, SUPPORT_TEXT } from "@/components/schulomat/SchoolWizard";

const address = {
  display_name: "Hempenweg 26, 28197 Bremen, Deutschland",
  addressdetails: {
    country_code: "de",
    road: "Hempenweg",
    house_number: "26",
    postcode: "28197",
    city: "Bremen",
  },
};

describe("Runde 6 – verifizierte Adresse", () => {
  it("accepts a complete German street address", () => {
    expect(isVerifiedGermanAddress(address)).toBe(true);
    expect(shortAddressLabel(address)).toBe("Hempenweg 26, 28197 Bremen");
  });
  it("rejects an address without a house number", () => {
    expect(
      isVerifiedGermanAddress({
        ...address,
        addressdetails: { ...address.addressdetails, house_number: undefined },
      }),
    ).toBe(false);
  });
  it("rejects an address outside Germany", () => {
    expect(
      isVerifiedGermanAddress({
        ...address,
        addressdetails: { ...address.addressdetails, country_code: "nl" },
      }),
    ).toBe(false);
  });
});

describe("Runde 6 – Entfernung und Abitur", () => {
  const mk = (id: string, lat: number | null, lng: number | null) =>
    schoolSchema.parse({
      id,
      name: `Schule ${id}`,
      state: "Bremen",
      city: "Bremen",
      type: "Oberschule",
      upper: true,
      private: false,
      source: "Test",
      lat,
      lng,
    });
  it("sorts strictly by distance from the confirmed address, with unknown locations last", () => {
    const far = mk("far", 53.2, 8.9);
    const near = mk("near", 53.08, 8.8);
    const unknown = mk("unknown", null, null);
    expect(
      sortByDistance([far, unknown, near], { lat: 53.075, lng: 8.807 }).map((s) => s.id),
    ).toEqual(["near", "far", "unknown"]);
  });
  it("uses Egal as the initial Abitur answer", () => {
    expect(defaultFilters.goal).toBe("all");
  });
});

describe("Runde 6 – Sprachen", () => {
  it("offers exactly the six requested languages", () => {
    expect(languageOptions.map((language) => language.id)).toEqual([
      "de",
      "en",
      "ar",
      "tr",
      "uk",
      "ru",
    ]);
  });
  it.each(["en", "ar", "tr", "uk", "ru"] as const)(
    "translates questions, criteria, district note, transit hint, support and print in %s",
    (language) => {
      const samples = [
        "Soll Abitur an der Schule möglich sein?",
        "Ökologische Schule & Nachhaltigkeit",
        DISTRICT_NOTE,
        "(Richtwert morgens 08:00 Uhr)",
        SUPPORT_TEXT,
        "Schul-O-Mat · Euer Schulvergleich",
      ];
      for (const sample of samples) {
        expect(translate(language, sample)).not.toBe(sample);
      }
    },
  );
});
