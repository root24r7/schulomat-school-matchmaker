import Papa from "papaparse";
/** Established CSV parser: handles quoting/newlines and reports malformed input, never silently repairing it. */
export function readCsv(text: string) {
  const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), { skipEmptyLines: "greedy", delimitersToGuess: [";", ",", "\t", "|"] });
  const errors = parsed.errors.filter((error) => error.code !== "UndetectableDelimiter")
    .map((error) => `Zeile ${(error.row ?? 0) + 1}: CSV-Format fehlerhaft (${error.code}). Anführungszeichen und Trennzeichen prüfen.`);
  const warnings: string[] = [];
  if (parsed.meta.delimiter !== ";") warnings.push(`Trennzeichen erkannt: ${parsed.meta.delimiter === "," ? "Komma" : parsed.meta.delimiter === "\t" ? "Tabulator" : parsed.meta.delimiter || "unbekannt"}. Vorschau vor dem Import prüfen.`);
  return { rows: parsed.data, errors, warnings };
}
export function missingCriterionText(value: string) {
  return ["", "keine angabe", "neutral", "unbekannt", "n/a", "–", "-"].includes(value.trim().toLocaleLowerCase("de"));
}
