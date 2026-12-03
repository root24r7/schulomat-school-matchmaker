CREATE TABLE public.registration_deadlines (
  state text NOT NULL,
  level text NOT NULL CHECK (level IN ('primary','secondary')),
  period text NOT NULL DEFAULT '',
  steps text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (state, level)
);
GRANT SELECT ON public.registration_deadlines TO anon, authenticated;
GRANT ALL ON public.registration_deadlines TO service_role;
ALTER TABLE public.registration_deadlines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Deadlines are public" ON public.registration_deadlines FOR SELECT TO anon, authenticated USING (true);
INSERT INTO public.registration_deadlines (state, level, period, steps) VALUES
('Bremen','secondary','Anmeldezeitraum meist Ende Januar bis Anfang Februar (Grundschulen oft schon im Januar). Wichtig: Gib alle 3 Wunschschulen an – ohne rechtzeitige Anmeldung erfolgt eine Zuteilung.',
 E'Infoabende/Tage der offenen Tür nutzen\nGemeinsam 1., 2. und 3. Wunschschule festlegen\nAnmeldeformular (über die Grundschule bzw. das Bildungsportal Bremen) fristgerecht abgeben\nAufnahmebescheid abwarten'),
('Bremen','primary','Anmeldezeitraum meist Ende Januar bis Anfang Februar (Grundschulen oft schon im Januar). Wichtig: Gib alle 3 Wunschschulen an – ohne rechtzeitige Anmeldung erfolgt eine Zuteilung.',
 E'Zuständige Bezirksschule prüfen (Einzugsgebiet)\nBei Wunsch auf eine andere Grundschule begründeten Ausnahmeantrag stellen\nAnmeldung fristgerecht im Januar bei der zuständigen Grundschule abgeben'),
('Niedersachsen','secondary','Anmeldezeitraum für weiterführende Schulen meist im Frühjahr (ca. April/Mai), für Grundschulen oft bereits im Frühjahr des Vorjahres – die genauen Tage legt deine Stadt/Gemeinde fest.',
 E'Zuständige Schulform / Einzugsgebiet (bei Grundschulen) prüfen\nBesichtigungstermine im Frühjahr nutzen\nAnmeldung direkt bei der gewählten Schule bzw. über das Online-Portal der Kommune innerhalb der örtlichen Frist abgeben'),
('Niedersachsen','primary','Anmeldezeitraum für weiterführende Schulen meist im Frühjahr (ca. April/Mai), für Grundschulen oft bereits im Frühjahr des Vorjahres – die genauen Tage legt deine Stadt/Gemeinde fest.',
 E'Zuständige Schulform / Einzugsgebiet (bei Grundschulen) prüfen\nBesichtigungstermine im Frühjahr nutzen\nAnmeldung direkt bei der gewählten Schule bzw. über das Online-Portal der Kommune innerhalb der örtlichen Frist abgeben');