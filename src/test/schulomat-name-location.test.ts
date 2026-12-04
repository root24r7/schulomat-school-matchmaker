import { describe, expect, it } from "vitest";
import { childFeelingLabel, isVerifiedGermanAddress, isVerifiedGermanLocation, locationInputHint, locationQuerySchema, locationSearchParams, LOCATION_REQUIRED, shortAddressLabel } from "@/lib/schulomat/model";
import { languageOptions, translate } from "@/lib/schulomat/i18n";

const town = { display_name: "Bremen, Deutschland", addresstype: "city", addressdetails: { country_code: "de", city: "Bremen" } };
const street = { ...town, addressdetails: { ...town.addressdetails, road: "Am Wall", house_number: "201", postcode: "28195" } };

describe("Optional unchanged child name", () => {
  it("keeps an empty name neutral", () => expect(childFeelingLabel("  ", (text) => text)).toBe("Bauchgefühl des Kindes"));
  for (const name of ["Finn", "Max", "Alex", "Luz", "O’Neil", "فِن", "Jo Jo"]) {
    it(`preserves ${name} without nickname or possessive changes`, () => {
      for (const { id } of languageOptions) {
        expect(childFeelingLabel(` ${name} `, (text, values) => translate(id, text, values)).split(" · ")[0]).toBe(name);
      }
    });
  }
});
describe("German town and postcode starting points", () => {
  it("accepts Bremen without street or house number", () => expect(isVerifiedGermanLocation(town)).toBe(true));
  it("does not call a town centre a complete address", () => expect(isVerifiedGermanAddress(town)).toBe(false));
  it("accepts the 28195 postal area without street", () => expect(isVerifiedGermanLocation({ ...town, addresstype: "postcode", addressdetails: { country_code: "de", postcode: "28195" } })).toBe(true));
  it("keeps complete address searches", () => expect(isVerifiedGermanLocation(street)).toBe(true));
  it("rejects incomplete street hits without a house number", () => expect(isVerifiedGermanLocation({ ...street, addressdetails: { ...street.addressdetails, house_number: undefined } })).toBe(false));
  it("rejects places outside Germany", () => expect(isVerifiedGermanLocation({ ...town, addressdetails: { ...town.addressdetails, country_code: "nl" } })).toBe(false));
  it("rejects a whole state", () => expect(isVerifiedGermanLocation({ ...town, addresstype: "state" })).toBe(false));
  it("rejects arbitrary POIs rather than treating them as a town centre", () => expect(isVerifiedGermanLocation({ ...town, addresstype: "school" })).toBe(false));
  it("accepts a short existing town name such as Ulm", () => expect(locationQuerySchema.parse({ query: "Ulm" }).query).toBe("Ulm"));
  it("does not submit blank input", () => expect(locationQuerySchema.safeParse({ query: " " }).success).toBe(false));
  it("gives the friendly missing-input warning for empty input", () => expect(locationInputHint(" ")).toBe(LOCATION_REQUIRED));
  it("searches 28195 explicitly as a postal area", () => {
    const params = locationSearchParams("28195");
    expect(params.get("postalcode")).toBe("28195");
    expect(params.has("q")).toBe(false);
  });
  it("supports a postcode with town", () => {
    const params = locationSearchParams("28195 Bremen");
    expect(params.get("postalcode")).toBe("28195");
    expect(params.get("city")).toBe("Bremen");
  });
  it("keeps full addresses as explicit queries", () => expect(locationSearchParams("Am Wall 201, 28195 Bremen").get("q")).toBe("Am Wall 201, 28195 Bremen"));
  it("labels a town without stray commas or missing street fragments", () => expect(shortAddressLabel(town)).toBe("Bremen"));
  it("labels a postcode centre clearly", () => expect(shortAddressLabel({ ...town, addressdetails: { ...town.addressdetails, postcode: "28195" } })).toBe("28195 Bremen"));
});