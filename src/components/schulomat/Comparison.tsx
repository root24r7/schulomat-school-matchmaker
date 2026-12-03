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
import type { Translator } from "@/lib/schulomat/i18n";

export const APP_URL = "https://schulomat-school-matchmaker.lovable.app";
const BLANK = "________________";

function featureCell(value: number | undefined, t: Translator) {
  if (value === undefined) return { cls: "match-open", text: "" };
  if (value >= 2) return { cls: "match-2", text: t("Volltreffer") };
  if (value >= 1.5) return { cls: "match-1", text: t("Gut erfüllt") };
  if (value >= 1) return { cls: "match-partial", text: t("Teilweise") };
  return { cls: "match-0", text: t("Passt nicht") };
}

/** Paper document: no links or web buttons, A4 landscape when printed. */
export function Comparison({
  schools,
  priorities,
  wishes,
  level,
  t,
  locale,
  favoritesOnly = false,
}: {
  level: Level;
  schools: School[];
  priorities: Priorities;
  wishes: string[];
  t: Translator;
  locale: string;
  favoritesOnly?: boolean;
}) {
  const dateLabel = (value: string | null) => eventLabel(value, undefined, locale);
  const hasOpen = schools.some((s) => dateLabel(s.tag_der_offenen_tuer));
  const hasEvening = schools.some((s) => dateLabel(s.elterninfoabend));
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
        {t(favoritesOnly ? "Schul-O-Mat · Eure Familien-Übersicht" : "Schul-O-Mat · Euer Schulvergleich")}
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">{t("Angaben bitte vor Ort prüfen.")}</p>
      {level === "primary" && (
        <p className="mb-3 text-[11px]">
          <strong>{t("Hinweis zum Schulbezirk:")}</strong>{" "}
          {t("Für Grundschulen gilt oft das Einzugsgebiet. Prüft vor der Anmeldung, welche Schule für eure Adresse zuständig ist.")}
        </p>
      )}
      <div className="mb-3 flex flex-wrap gap-3 text-[11px]">
        <span className="legend match-2">{t("Volltreffer")}</span>
        <span className="legend match-1">{t("Gut erfüllt")}</span>
        <span className="legend match-partial">{t("Teilweise")}</span>
        <span className="legend match-0">{t("Passt nicht")}</span>
      </div>
      <div className="compare-scroll">
        <table className="compare-table">
          <thead>
            <tr>
              <th>{t("Kriterium")}</th>
              <th>{t("Eure Priorität")}</th>
              {schools.map((s) => (
                <th key={s.id}>{s.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {hasOpen || hasEvening ? group("Besichtigungstermine") : null}
            {hasOpen && textRow("Tag der offenen Tür", "–", (s) => dateLabel(s.tag_der_offenen_tuer) ?? "")}
            {hasEvening && textRow("Elterninfoabend", "–", (s) => dateLabel(s.elterninfoabend) ?? "")}
            {group("Eure Kriterien")}
            {chosen.length === 0 && textRow("Keine Kriterien gewählt", "–", () => "–")}
            {chosen.map((c) => (
              <tr key={c.id}>
                <th>{t(c.label)}</th>
                <td>{t(priorities[c.id]?.value === 2 ? "Sehr wichtig" : "Etwas wichtig")}</td>
                {schools.map((s) => {
                  const cell = featureCell(s.features[c.id], t);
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
          {t("Der Schul-O-Mat erspart dir rund 4,5 Stunden Recherche und 2 bis 3 Besichtigungen? Über 2 € für Kaffeekasse & Serverkosten freue ich mich:")}{" "}
          <strong>paypal.me/Root24r7/2</strong>
        </p>
      </div>
    </div>
  );
}
