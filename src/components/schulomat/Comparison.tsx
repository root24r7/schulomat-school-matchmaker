import { QRCodeSVG } from "qrcode.react";
import {
  criteriaFor,
  PROFILE_DATA_NOTE,
  type Level,
  printCriterion,
  criterionStateLabels,
  DISTANCE_NOTE,
  ownVisitCriteria,
  childFeelingLabel,
  LOCATION_CENTER_NOTE,
  type School,
  type Priorities,
} from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";
import { PAYPAL_TEXT, TIME_SAVING_TEXT, COFFEE_TEXT } from "@/lib/schulomat/support";
import { CriterionDots } from "./CriterionDots";

export const APP_URL = "https://schulomat-school-matchmaker.lovable.app";
const BLANK = "________________";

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
  childName = "",
  approximateLocation = false,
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
  childName?: string;
  approximateLocation?: boolean;
}) {
  const chosen = criteriaFor(level).filter((c) => (priorities[c.id]?.value ?? 0) > 0);
  const ownCriteria = ownVisitCriteria(wishes);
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
      <div className="print-heading">
      <h2 className="mb-1 text-xl font-bold">
        {t(favoritesOnly ? "Schul-O-Mat · Eure Familien-Übersicht" : "Bewertungsbogen drucken / als PDF speichern").replace(/ \/.*$/, "")}
      </h2>
      <p className="print-origin">Schul-O-Mat · schulomat.ruthluebke.de</p>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">{t("Angaben bitte vor Ort prüfen.")}</p>
      {level === "secondary" && <p className="mb-3 text-[11px]">{t(PROFILE_DATA_NOTE)}</p>}
      {level === "primary" && (
        <p className="mb-3 text-[11px]">
          <strong>{t("Hinweis zum Schulbezirk:")}</strong>{" "}
          {t("Prüft beim Schulamt, welche Grundschule zuständig ist.")}
        </p>
      )}
      <p className="mb-3 text-[11px]">{t(DISTANCE_NOTE)}</p>
      {approximateLocation && <p className="mb-3 text-[11px]">{t(LOCATION_CENTER_NOTE)}</p>}
      <div className="mb-3 flex flex-wrap gap-2 text-[11px]">
        {(["strong", "partial", "unknown", "unmet"] as const).map((state) => (
          <span key={state} className={`criterion-field criterion-${state} inline-flex items-center gap-2`}><CriterionDots state={state} />{t(criterionStateLabels[state])}</span>
        ))}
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
                  const { state, selfFill } = printCriterion(s.features[c.id]);
                  return (
                    <td key={s.id} className={`note-cell criterion-${state}`}>
                      {selfFill ? (
                        <div className="criterion-self-fill">
                          <CriterionDots state={state} />
                          <span>{t("Vor Ort ergänzen:")}</span>
                          <span className="criterion-write-line" aria-hidden="true" />
                        </div>
                      ) : (
                        <><CriterionDots state={state} />{" "}{t(criterionStateLabels[state])}</>
                      )}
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
            {schools.some((s) => s.students) &&
              textRow("Schüleranzahl", "–", (s) =>
                s.students ? `${t("ca.")} ${s.students.toLocaleString(locale)}` : "",
              )}
            {schools.some((s) => s.building.trim()) && textRow("Gebäudezustand", "–", (s) => s.building)}
            {schools.some((s) => s.special.trim()) && textRow("Besonderheiten", "–", (s) => s.special)}
            {group("Vor-Ort-Check")}
            {textRow("Schulweg / Anfahrt vor Ort prüfen", "–", () => BLANK)}
            {textRow(childFeelingLabel(childName, t), "1–3 Sterne", () => BLANK, false)}
            {ownCriteria.length > 0 && group("Eigene Kriterien")}
            {ownCriteria.map((wish) =>
              textRow(wish, "1–3 Sterne", () => BLANK, false),
            )}
            {textRow("Unsere Reihenfolge", "1.–3. Wunsch", () => BLANK)}
          </tbody>
        </table>
      </div>
      <div className="print-footer">
        <div className="flex items-center gap-3">
          <QRCodeSVG value={APP_URL} size={64} />
          <strong className="text-xs">{t("Schulomat weiterempfehlen")}</strong>
        </div>
        <p className="max-w-sm text-right text-xs">
          {t(TIME_SAVING_TEXT)}<br />
          {t(COFFEE_TEXT)}{" "}
          <strong>{PAYPAL_TEXT}</strong>
        </p>
      </div>
    </div>
  );
}
