import { describe, expect, it } from "vitest";
import { deadlineFor, type Deadline } from "@/lib/schulomat/model";
const list: Deadline[] = [
  { state: "Bremen", level: "secondary", period: "08. Februar 2027", steps: "" },
  { state: "Schleswig-Holstein", level: "secondary", period: "03. März 2027", steps: "" },
  { state: "Bremen", level: "primary", period: "Grundschulfrist", steps: "" },
];
describe("Maintained secondary deadline visibility", () => {
  it("returns only the confirmed state's maintained secondary period", () => {
    expect(deadlineFor(list, "Bremen", "secondary")?.period).toBe("08. Februar 2027");
    expect(deadlineFor(list, "Schleswig-Holstein", "secondary")?.period).toBe("03. März 2027");
  });
  it("does not show primary deadlines", () => expect(deadlineFor(list, "Bremen", "primary")).toBeNull());
  it("shows no hint for missing or empty deadlines", () => {
    expect(deadlineFor(list, "Hamburg", "secondary")).toBeNull();
    expect(deadlineFor([{ state: "Bremen", level: "secondary", period: "  ", steps: "" }], "Bremen", "secondary")).toBeNull();
  });
  it("does not select a state before the starting location is confirmed", () => expect(deadlineFor(list, null, "secondary")).toBeNull());
});