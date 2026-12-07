import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Translator } from "@/lib/schulomat/i18n";

export type WizardInfo = "about" | "legal" | "privacy";

/** About, Impressum and Datenschutz stay dialogs only, so the home page remains the single indexable URL. */
export function WizardInfoDialog({ modal, onClose, t }: { modal: WizardInfo | null; onClose: () => void; t: Translator }) {
  return (
  <Dialog
    open={modal !== null}
    onOpenChange={(open) => {
      if (!open) onClose();
    }}
  >
    <DialogContent
      className="no-print max-h-[85vh] w-[calc(100%-32px)] overflow-auto rounded-lg"
    >
      <DialogTitle>
        {t(
          modal === "legal"
              ? "Impressum"
              : modal === "privacy"
                ? "Datenschutz"
                : "Über Schul-O-Mat",
        )}
      </DialogTitle>
      <DialogDescription>
        {t(
          modal === "legal"
              ? "Angaben gemäß § 5 DDG."
              : modal === "privacy"
                ? "Wie wir mit euren Angaben umgehen."
                : "Eine Orientierung für eure gemeinsame Schulwahl.",
        )}
      </DialogDescription>
      {modal === "legal" ? (
        <div className="space-y-4 text-sm leading-relaxed">
          <p>
            <strong>{t("Verantwortlich:")}</strong>
            <br />
            Ruth Lübke
            <br />
            Hempenweg 26
            <br />
            28197 Bremen
          </p>
          <p>
            <strong>{t("Kontakt:")}</strong>
            <br />
            {t("E-Mail:")} lastwagen23@gmail.com
          </p>
          <p>
            <strong>{t("Streitbeilegung:")}</strong>
            <br />
            {t("Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.")}
          </p>
        </div>
      ) : modal === "privacy" ? (
        <div className="space-y-4 text-sm leading-relaxed">
          <p>
            <strong>{t("Verantwortlich:")}</strong> Ruth Lübke, Hempenweg 26, 28197 Bremen, {t("E-Mail:")} lastwagen23@gmail.com
          </p>
          <p>
            <strong>{t("1. Eure Eingaben bleiben bei euch.")}</strong>{" "}
            {t("Adresse und Auswahl bleiben nur für diesen Besuch im Browser. Nur bis zu 4 gemerkte Schul-IDs bleiben gespeichert.")}
          </p>
          <p>
            <strong>{t("2. Adresse und Entfernung.")}</strong>{" "}
            {t("OpenStreetMap (Nominatim) prüft eure Adresse. Die Luftlinie wird im Browser berechnet; wir speichern eure Adresse nicht.")}
            {" "}{t("Die Karte lädt Kartenbilder von OpenStreetMap; dabei werden eure IP-Adresse und der Kartenausschnitt übertragen.")}
            {" "}{t("Öffentliche Schulstandorte und ihr Prüfstatus werden gespeichert.")}
          </p>
          <p>
            <strong>{t("3. Externe Links.")}</strong>{" "}
            {t("Für Schul-Websites und „5 € für die Kaffeekasse senden“ (paypal.me/Root24r7/5) gilt der Datenschutz des jeweiligen Anbieters.")}
          </p>
          <p>
            <strong>{t("4. Meldungen.")}</strong>{" "}
            {t("Schulmeldungen und die Absender-E-Mail werden für Rückfragen gespeichert und per E-Mail weitergeleitet.")}
          </p>
          <p>
            <strong>{t("5. Technik.")}</strong>{" "}
            {t("Die öffentlichen Schuldaten liegen in Lovable Cloud. Beim Aufruf der Seite verarbeitet das Hosting technisch notwendige Verbindungsdaten (z. B. IP-Adresse). Schriftarten werden von Google Fonts geladen.")}
          </p>
          <p>
            <strong>{t("6. Eure Rechte.")}</strong>{" "}
            {t("Ihr habt das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung und Widerspruch sowie auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde, z. B. der Landesbeauftragten für Datenschutz Bremen.")}
          </p>
          <p>
            <a
              className="text-primary underline"
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("Adressdaten © OpenStreetMap-Mitwirkende")}
            </a>
          </p>
        </div>
      ) : (
        <div className="space-y-4 text-sm leading-relaxed">
          <p>
            {t("Der Schul-O-Mat hilft Familien, eine passende Grundschule oder weiterführende Schule zu finden – beim regulären Schulübergang, nach einem Umzug oder bei einem Schulwechsel zwischendurch.")}
          </p>
          <p>
            {t("Vergleicht Schulen nach euren Wünschen.")}
          </p>
          <p>
            {t("Der Schulkatalog enthält ausschließlich die über die Schuldaten-Verwaltung importierten CSV-Daten.")}
          </p>
          <p>
            {t("Nur vorhandene Angaben zählen. Fehlende Angaben senken die Bewertung nicht.")}
          </p>
          <p>
            {t("Prüft die Angaben bei der Schule. Der Vergleich garantiert keinen Schulplatz.")}
          </p>
        </div>
      )}
    </DialogContent>
  </Dialog>
  );
}
