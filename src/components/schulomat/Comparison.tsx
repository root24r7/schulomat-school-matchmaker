import { QRCodeSVG } from "qrcode.react";
import {
  criteriaFor,
  PROFILE_DATA_NOTE,
  type Level,
  fastestRoute,
  modeLabels,
  type School,
  type Priorities,
} from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";
import { PAYPAL_TEXT } from "@/lib/schulomat/support";

export const APP_URL = "https://schulomat-school-matchmaker.lovable.app";
const BLANK = "________________";

/** Traffic-light dot: green = strongly met, yellow = partly, grey = not applicable; unknown stays empty. */
function featureCell(value: number | undefined, t: Translator) {
  if (value === undefined) return null;
  if (value >= 1.5) return { cls: "dot-green", text: t("Stark erfüllt") };
  if (value >= 1) return { cls: "dot-yellow", text: t("Teilweise") };
  return { cls: "dot-grey", text: t("Nicht zutreffend") };
}

/** Paper document: no links or web buttons, A4 landscape when printed. */
export function Comparison({
  schools,
  ranks = {},
  distances = {},
  selectedRadius,
  priorities,
  wishes,
  level,
  t,
  locale,
  favoritesOnly = false,
}: {
  level: Level;
  schools: School[];
  ranks?: Record<string, number>;
  distances?: Record<string, number>;
  selectedRadius?: number;
  priorities: Priorities;
  wishes: string[];
  t: Translator;
  locale: string;
  favoritesOnly?: boolean;
}) {
  const chosen = criteriaFor(level).filter((c) => (priorities[c.id]?.value ?? 0) > 0);
  const group = (title: string) => (
    <tr className="group-row">
      <th colSpan={schools.length + 2}>{t(title)}</th>
    </tr>
  );
  const textRow = (label: string, prio: string, get: (s: School) => string, localize = true) => (
    <tr key={label}>
      <th>{localize ? t(label) : label}</th>
      <td>{t(prio)}</td>
      {schools.map((s) => (
        <td key={s.id}>{get(s)}</td>
      ))}
    </tr>
  );
  return (
    <div className="print-sheet">
      <h2 className="mb-1 text-xl font-bold">
        {t(favoritesOnly ? "Schul-O-Mat · Eure Familien-Übersicht" : "Bewertungsbogen drucken / als PDF speichern").replace(/ \/.*$/, "")}
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">{t("Angaben bitte vor Ort prüfen.")}</p>
      {level === "secondary" && <p className="mb-3 text-[11px]">{t(PROFILE_DATA_NOTE)}</p>}
      {level === "primary" && (
        <p className="mb-3 text-[11px]">
          <strong>{t("Hinweis zum Schulbezirk:")}</strong>{" "}
          {t("Für Grundschulen gilt oft das Einzugsgebiet. Prüft vor der Anmeldung, welche Schule für eure Adresse zuständig ist.")}
        </p>
      )}
      <div className="mb-3 flex flex-wrap gap-3 text-[11px]">
        <span className="flex items-center gap-1"><i className="dot dot-green" />{t("Stark erfüllt")}</span>
        <span className="flex items-center gap-1"><i className="dot dot-yellow" />{t("Teilweise")}</span>
        <span className="flex items-center gap-1"><i className="dot dot-grey" />{t("Nicht zutreffend")}</span>
        <span>✎ {t("Platz für Notizen nach dem Besuch")}</span>
      </div>
      <div className="compare-scroll">
        <table className="compare-table">
          <thead>
            <tr>
              <th>{t("Kriterium")}</th>
              <th>{t("Eure Priorität")}</th>
              {schools.map((s) => (
                <th key={s.id}>
                  {ranks[s.id] && <span className="rank-badge mb-1">{t("Rang {rank}", { rank: (ranks[s.id] ?? 0) })}</span>}
                  <span className="block">{s.name}</span>
                  {distances[s.id] !== undefined && selectedRadius !== undefined && (distances[s.id] ?? 0) > selectedRadius && <small className="block font-normal">{t("Außerhalb eures gewählten Umkreises")}</small>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {group("Eure Kriterien")}
            {chosen.length === 0 && textRow("Keine Kriterien gewählt", "–", () => "–")}
            {chosen.map((c) => (
              <tr key={c.id}>
                <th>{t(c.label)}</th>
                <td>{t(priorities[c.id]?.value === 2 ? "Sehr wichtig" : "Etwas wichtig")}</td>
                {schools.map((s) => {
                  const cell = featureCell(s.features[c.id], t);
                  return (
                    <td key={s.id} className="note-cell">
                      {cell && (
                        <span className="flex items-center gap-1.5">
                          <i className={`dot ${cell.cls}`} />
                          {cell.text}
                        </span>
                      )}
                      {!cell && <span className="text-muted-foreground">{t("Keine Angabe")}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
            {group("Fakten-Check")}
            {schools.some((s) => distances[s.id] !== undefined) && textRow("Entfernung (Luftlinie)", "–", (s) => {
              const distance = distances[s.id];
              return distance === undefined ? "" : t("{distance} km Luftlinie", { distance: distance.toLocaleString(locale, { maximumFractionDigits: 1 }) });
            })}
            {textRow("Wegzeit", "–", (s) => {
              const r = fastestRoute(s, ["walk", "bike", "direct", "transit", "car"]);
              return r ? `${r.minutes} ${t("Min.")} · ${t(modeLabels[r.mode])}` : "";
            })}
            {schools.some((s) => s.students) &&
              textRow("Schüleranzahl", "–", (s) =>
                s.students ? `${t("ca.")} ${s.students.toLocaleString(locale)}` : "",
              )}
            {schools.some((s) => s.building.trim()) && textRow("Gebäudezustand", "–", (s) => s.building)}
            {schools.some((s) => s.special.trim()) && textRow("Besonderheiten", "–", (s) => s.special)}
            {group("Vor-Ort-Check")}
            {[...wishes.filter(Boolean), "Bauchgefühl"].map((w) =>
              textRow(w, "1–3 Sterne", () => BLANK, w === "Bauchgefühl"),
            )}
            {group("Eigene Kriterien")}
            {[1, 2, 3].map((n) => textRow(t("Eigenes Kriterium {n}", { n }), "1–3 Sterne", () => BLANK, false))}
            {textRow("Unsere Reihenfolge", "1.–3. Wunsch", () => BLANK)}
          </tbody>
        </table>
      </div>
      <div className="print-footer">
        <div className="flex items-center gap-3">
          <QRCodeSVG value={APP_URL} size={64} />
          <strong className="text-xs">{t("Schul-O-Mat selbst nutzen & weiterempfehlen")}</strong>
        </div>
        <p className="max-w-sm text-right text-xs">
          {t("Der Schul-O-Mat erspart dir rund 4,5 Stunden Recherche und 2 bis 3 Besichtigungen? Über mindestens 5 € für Kaffeekasse & Serverkosten freue ich mich:")}{" "}
          <strong>{PAYPAL_TEXT}</strong>
        </p>
      </div>
    </div>
  );
}
