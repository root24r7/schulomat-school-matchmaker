import { QRCodeSVG } from "qrcode.react";
import {
  criteriaFor,
  type Level,
  eventLabel,
  fastestRoute,
  modeLabels,
  type School,
  type Priorities,
} from "@/lib/schulomat/model";

export const APP_URL = "https://schulomat-school-matchmaker.lovable.app";
const BLANK = "________________";

function featureCell(value: number | undefined) {
  if (value === undefined) return { cls: "match-open", text: "" };
  if (value >= 2) return { cls: "match-2", text: "Volltreffer" };
  if (value >= 1.5) return { cls: "match-1", text: "Gut erfüllt" };
  if (value >= 1) return { cls: "match-partial", text: "Teilweise" };
  return { cls: "match-0", text: "Passt nicht" };
}

/** Paper document: no links or web buttons, A4 landscape when printed. */
export function Comparison({
  schools,
  priorities,
  wishes,
  level,
}: {
  level: Level;
  schools: School[];
  priorities: Priorities;
  wishes: string[];
}) {
  const hasOpen = schools.some((s) => eventLabel(s.tag_der_offenen_tuer));
  const hasEvening = schools.some((s) => eventLabel(s.elterninfoabend));
  const chosen = criteriaFor(level).filter((c) => (priorities[c.id]?.value ?? 0) > 0);
  const group = (title: string) => (
    <tr className="group-row">
      <th colSpan={schools.length + 2}>{title}</th>
    </tr>
  );
  const textRow = (label: string, prio: string, get: (s: School) => string) => (
    <tr key={label}>
      <th>{label}</th>
      <td>{prio}</td>
      {schools.map((s) => (
        <td key={s.id}>{get(s)}</td>
      ))}
    </tr>
  );
  return (
    <div className="print-sheet">
      <h2 className="mb-1 text-xl font-bold">Schul-O-Mat · Euer Schulvergleich</h2>
      <p className="mb-3 text-xs text-muted-foreground">Angaben bitte vor Ort prüfen.</p>
      {level === "primary" && (
        <p className="mb-3 text-[11px]">
          <strong>Hinweis zum Schulbezirk:</strong> Für Grundschulen gilt oft das Einzugsgebiet.
          Prüft vor der Anmeldung, welche Schule für eure Adresse zuständig ist.
        </p>
      )}
      <div className="mb-3 flex flex-wrap gap-3 text-[11px]">
        <span className="legend match-2">Volltreffer</span>
        <span className="legend match-1">Gut erfüllt</span>
        <span className="legend match-partial">Teilweise</span>
        <span className="legend match-0">Passt nicht</span>
      </div>
      <div className="compare-scroll">
        <table className="compare-table">
          <thead>
            <tr>
              <th>Kriterium</th>
              <th>Eure Priorität</th>
              {schools.map((s) => (
                <th key={s.id}>{s.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {hasOpen || hasEvening ? group("Besichtigungstermine") : null}
            {hasOpen &&
              textRow("Tag der offenen Tür", "–", (s) => eventLabel(s.tag_der_offenen_tuer) ?? "")}
            {hasEvening &&
              textRow("Elterninfoabend", "–", (s) => eventLabel(s.elterninfoabend) ?? "")}
            {group("Eure Kriterien")}
            {chosen.length === 0 && textRow("Keine Kriterien gewählt", "–", () => "–")}
            {chosen.map((c) => (
              <tr key={c.id}>
                <th>{c.label}</th>
                <td>{priorities[c.id]?.value === 2 ? "Sehr wichtig" : "Etwas wichtig"}</td>
                {schools.map((s) => {
                  const cell = featureCell(s.features[c.id]);
                  return (
                    <td key={s.id} className={cell.cls}>
                      {cell.text}
                    </td>
                  );
                })}
              </tr>
            ))}
            {group("Fakten-Check")}
            {textRow("Wegzeit", "–", (s) => {
              const r = fastestRoute(s, ["walk", "bike", "direct", "transit", "car"]);
              return r ? `${r.minutes} Min. · ${modeLabels[r.mode]}` : "";
            })}
            {schools.some((s) => s.students) &&
              textRow("Schüleranzahl", "–", (s) =>
                s.students ? `ca. ${s.students.toLocaleString("de-DE")}` : "",
              )}
            {schools.some((s) => s.building.trim()) &&
              textRow("Gebäudezustand", "–", (s) => s.building)}
            {schools.some((s) => s.special.trim()) &&
              textRow("Besonderheiten", "–", (s) => s.special)}
            {group("Vor-Ort-Check")}
            {[...wishes.filter(Boolean), "Bauchgefühl"].map((w) =>
              textRow(w, "1–3 Sterne", () => BLANK),
            )}
            {textRow("Unsere Reihenfolge", "1.–3. Wunsch", () => BLANK)}
          </tbody>
        </table>
      </div>
      <div className="print-footer">
        <div className="flex items-center gap-3">
          <QRCodeSVG value={APP_URL} size={64} />
          <strong className="text-xs">Schul-O-Mat selbst nutzen & weiterempfehlen</strong>
        </div>
        <p className="max-w-sm text-right text-xs">
          Der Schul-O-Mat hat dir rund 2,5 Stunden Recherche erspart? Über 2 € für Kaffeekasse &
          Serverkosten freue ich mich: <strong>paypal.me/Root24r7/2</strong>
        </p>
      </div>
    </div>
  );
}
