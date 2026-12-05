/** Only explicit entries in the dedicated status column qualify, never general school text. */
export function documentedAccessValue(column: string, value: string): number | undefined {
  const text = value.trim().toLocaleLowerCase("de").replace(/[^\S\n]+/g, " ");
  if (column === "inklusion_status") {
    if (["inklusiv", "inklusion", "inklusionsschule", "inklusiver unterricht", "gemeinsames lernen"].includes(text)) return 2;
    if (["nicht inklusiv", "keine inklusion"].includes(text)) return 0;
  }
  if (column !== "barrierefreiheit_status") return undefined;
  if (["barrierefrei", "vollständig barrierefrei"].includes(text)) return 2;
  if (["nicht barrierefrei", "keine barrierefreiheit"].includes(text)) return 0;
  const partialEvidence = new Set([
    "teilweise barrierefrei", "teilweise barrierefreiheit", "teilweise umgesetzt", "teilweise mitgedacht",
    "aufzug", "aufzug vorhanden", "fahrstuhl", "fahrstuhl vorhanden",
    "rollstuhlgerechtes wc", "rollstuhlgerechte toilette", "wc rollstuhlgerecht",
    "rampe", "rampen", "rampe vorhanden", "rampen vorhanden",
  ]);
  const entries = text.replaceAll("/", ",").split(/[,;\n]+|\s+und\s+/).map((entry) => entry.trim());
  return entries.length > 0 && entries.every((entry) => partialEvidence.has(entry)) ? 1 : undefined;
}