import { QRCodeSVG } from "qrcode.react";
import { criteria, matchScore, type School, type Priorities } from "@/lib/schulomat/model";
export function Comparison({
  schools,
  priorities,
  wishes,
  ratings,
  shareUrl,
}: {
  schools: School[];
  priorities: Priorities;
  wishes: string[];
  ratings: Record<string, Record<string, number>>;
  shareUrl: string;
}) {
  return (
    <div className="print-sheet">
      <h2 className="mb-2 text-xl font-bold">Schulomat · Euer Schulvergleich</h2>
      <p className="mb-5 text-xs text-muted-foreground">
        Beispieldaten und offene Angaben bitte vor Ort prüfen. Fehlende Angaben sind keine negative
        Bewertung.
      </p>
      <div className="overflow-x-auto">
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
            {criteria
              .filter((c) => (priorities[c.id]?.value ?? 0) > 0)
              .map((c) => (
                <tr key={c.id}>
                  <th>{c.label}</th>
                  <td>{priorities[c.id]?.value === 2 ? "Sehr wichtig" : "Etwas wichtig"}</td>
                  {schools.map((s) => {
                    const value = s.features[c.id];
                    return (
                      <td
                        key={s.id}
                        className={
                          value === 2 ? "match-2" : value === 1 ? "match-partial" : "match-0"
                        }
                      >
                        {value === undefined
                          ? "Noch offen"
                          : value === 2
                            ? "Volltreffer"
                            : value === 1
                              ? "Teilweise"
                              : "Passt nicht"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            {[
              [
                "Schüleranzahl",
                (s: School) =>
                  s.students
                    ? `ca. ${s.students.toLocaleString("de-DE")} · ${s.size}`
                    : "Noch offen",
              ],
              ["Gebäudezustand", (s: School) => s.building],
              ["Besonderheiten", (s: School) => s.special],
            ].map(([label, get]) => (
              <tr key={String(label)}>
                <th>{String(label)}</th>
                <td>–</td>
                {schools.map((s) => (
                  <td key={s.id}>{typeof get === "function" ? get(s) : ""}</td>
                ))}
              </tr>
            ))}
            <tr>
              <th>Übereinstimmung</th>
              <td>Gewichtet</td>
              {schools.map((s) => (
                <td key={s.id}>{matchScore(s, priorities, ratings[s.id]).percent ?? "–"} %</td>
              ))}
            </tr>
            {[...wishes.filter(Boolean), "Bauchgefühl"].map((w) => (
              <tr key={w}>
                <th>{w}</th>
                <td>Vor Ort · 1–3 Sterne</td>
                {schools.map((s) => (
                  <td key={s.id}>
                    {ratings[s.id]?.[w] ? `${ratings[s.id]?.[w]} / 3` : "________________"}
                  </td>
                ))}
              </tr>
            ))}
            {["Erstwunsch", "Zweitwunsch", "Drittwunsch"].map((w) => (
              <tr key={w}>
                <th>{w}</th>
                <td>Unsere Reihenfolge</td>
                {schools.map((s) => (
                  <td key={s.id}>________________</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-6 flex items-center gap-4">
        <QRCodeSVG value={shareUrl} size={70} />
        <div className="text-xs">
          <strong>Schulomat weiterempfehlen</strong>
          <p className="mt-1 text-muted-foreground">
            Der QR-Code teilt nur die App, keine Adresse oder Bewertung.
          </p>
        </div>
      </div>
    </div>
  );
}
