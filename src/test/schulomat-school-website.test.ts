import { describe, expect, it } from "vitest";
import { applySchoolWebsiteEdit, publicWebsiteUrl, schoolWebsiteEditSchema, verifiedSchoolWebsite } from "@/lib/schulomat/school-website";
import { schoolSchema, schoolsToCsv, csvToSchools } from "@/lib/schulomat/model";
import { mergeImportedSchool } from "@/lib/schulomat/geocoding";

const url = "https://johannis.kshb.de/";
const school = schoolSchema.parse({ id: "test", name: "St.-Johannis-Schule", state: "Bremen", city: "Bremen", type: "Gymnasium", source: "CSV", upper: true, private: true, website_url: url });

describe("Only confirmed school websites", () => {
  it("hides an imported but unconfirmed URL", () => expect(verifiedSchoolWebsite(school)).toBeNull());
  it("shows the exact confirmed official URL", () => expect(verifiedSchoolWebsite({ ...school, website_verified_url: url })).toBe(url));
  it("does not reuse confirmation for a changed destination", () => expect(verifiedSchoolWebsite({ website_url: "https://www.sjs-bremen.de", website_verified_url: url })).toBeNull());
  it.each(["javascript:alert(1)", "https://user:pass@school.de", "http://localhost", "http://127.0.0.1", "invalid", "https://school.local"]) ("rejects unsafe or non-public URL %s", (value) => expect(publicWebsiteUrl(value)).toBeNull());
  it("requires a URL before confirming", () => expect(schoolWebsiteEditSchema.safeParse({ id: school.id, expectedUrl: url, url: "", confirmed: true }).success).toBe(false));
  it("saves only the exact manually confirmed URL", () => {
    const updated = applySchoolWebsiteEdit(school, { id: school.id, expectedUrl: url, url, confirmed: true });
    expect(updated.website_verified_url).toBe(url);
    expect(verifiedSchoolWebsite(updated)).toBe(url);
  });
  it("can revoke a confirmation without deleting the stored URL", () => {
    const updated = applySchoolWebsiteEdit({ ...school, website_verified_url: url }, { id: school.id, expectedUrl: url, url, confirmed: false });
    expect(updated.website_url).toBe(url); expect(verifiedSchoolWebsite(updated)).toBeNull();
  });
  it("rejects stale edits instead of overwriting a changed URL", () => expect(() => applySchoolWebsiteEdit(school, { id: school.id, expectedUrl: "https://old-school.de/", url, confirmed: true })).toThrow("inzwischen geändert"));
  it("keeps confirmation in a CSV round trip", () => {
    const result = csvToSchools(schoolsToCsv([{ ...school, website_verified_url: url }]), []);
    expect(result.errors).toEqual([]); expect(verifiedSchoolWebsite(result.schools[0] ?? {})).toBe(url);
  });
  it("revokes old confirmation when a CSV changes the URL", () => {
    const updated = mergeImportedSchool({ ...school, website_verified_url: url }, { ...school, website_url: "https://new-school.de/" });
    expect(updated.website_verified_url).toBeNull(); expect(verifiedSchoolWebsite(updated)).toBeNull();
  });
  it("keeps existing confirmation when a CSV does not change the URL", () => {
    expect(verifiedSchoolWebsite(mergeImportedSchool({ ...school, website_verified_url: url }, school))).toBe(url);
  });
});