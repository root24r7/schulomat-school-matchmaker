# Schuldaten nachvollziehbar pflegen

## Gleicher Ablauf für alle Bundesländer
Alle 16 Bundesländer einschließlich Berlin, Bremen, Niedersachsen und Schleswig-Holstein verwenden dieselbe Vorlage und denselben Parser. Im Verwaltungsbereich zuerst den vorhandenen Datenpool sichern. Eine vorhandene `schul_id` aktualisiert genau diese Schule; neue Schulen benötigen eine eigene eindeutige Kennung. Adresse, Koordinaten und bestätigte Website bleiben bei leeren Update-Feldern erhalten.

## Getrennte Bewertungen
| CSV-Spalte | Internes Kriterium |
|---|---|
| schwerpunkt_mint / mint_freundlich | mint (derselbe Wert, kein zweites Kriterium) |
| schwerpunkt_musik | music |
| schwerpunkt_theater | theater |
| schwerpunkt_kunst | art |
| schwerpunkt_sport | sport |
| ganztag_lernzeiten / gs_betreuung_hort | fullDay / care (je Schulstufe) |
| mensa_essen / gs_gesunde_verpflegung | canteen / healthyFood (je Schulstufe) |
| inklusion_status | inclusion |
| barrierefreiheit_status | accessibility |

Nur belegte Einzelwerte eintragen. Verworfene Essenswünsche, Schulweg- und Schwerpunkt-Sammelfelder werden nicht importiert, gespeichert oder exportiert. Unbekannte CSV-Spalten werden mit Hinweis ignoriert; nicht aktive JSON-Kriterien werden entfernt. Beschreibungstexte werden nicht zu Bewertungen umgedeutet.

- `2`, `2.0`, `2,0`, `ja`, `stark`, `stark erfüllt`: Wert 2.
- `1`, `1.0`, `1,0`, `teilweise`: Wert 1.
- `0`, `0.0`, `nein`: Wert 0, ausdrücklich nicht erfüllt.
- Leer: kein erfundener Wert; bei einem Update bleibt eine vorher vorhandene Angabe erhalten.
- `Keine Angabe`, `neutral`, `unbekannt`: keine Bewertung; ausdrücklich eingetragen entfernt dies die betreffende bisherige Kriterienbewertung.

In Ergebnis, Vergleich und Bewertungsbogen zählen 1 und 2 gleich als **erfüllt**: einheitliches Grün mit einem gefüllten Punkt (●). Es gibt keine Teil-/Voll-Trefferstufen. 0 bleibt **nicht erfüllt** (○); fehlende Angaben bleiben **Keine Angabe**, ohne Symbol und mit Platz zum Ergänzen. Die ursprünglichen CSV-Werte bleiben beim Export und Reimport erhalten. Jeder ausgewählte Wunsch zählt gleich; die Luftlinie entscheidet zuerst, nur bei gleicher angezeigter Entfernung (0,1 km) entscheiden erfüllte Wünsche. Besuchsnotizen verändern die Sortierung nicht.

Eine ausgefüllte Kriterien-Einzelspalte hat Vorrang vor einem abweichenden Wert im `features`-JSON. Die Vorschau meldet solche Konflikte. Deshalb kann ein Schwerpunkt direkt in seiner Einzelspalte korrigiert werden. Der Export behält getrennte Bewertungen und Beschreibungstexte.

## Normalisierung und Prüfung
Bundeslandnamen werden ohne Unterschiede bei Groß-/Kleinschreibung erkannt. `Grundschule` / `primary` werden zu `grundschule`; `weiterführend`, `weiterfuehrend`, `weiterführende Schule` / `secondary` werden zu `weiterfuehrend`. Schulnamen und Schulformen bleiben die angegebenen Texte, statt neue Angaben abzuleiten.

Semikolon ist das Exportformat. Komma, Tabulator und senkrechter Strich werden beim Lesen erkannt und in der Vorschau genannt. Kaputte Anführungszeichen, unterschiedliche Feldanzahlen, doppelte Überschriften, fehlende Pflichtangaben, ungültige Koordinaten und numerische Bewertungen außerhalb 0–2 stoppen die Bestätigung. Unbekannte Spalten werden als Hinweis aufgelistet und nicht gespeichert. Nicht-numerische Kriterienbeschreibungen bleiben Beschreibung, ohne Bewertung.

## Sicher importieren
1. CSV hochladen: noch keine Änderung am Katalog.
2. Fehler, Hinweise und die ersten Einträge prüfen.
3. Bei Bedarf den CSV-Text im Korrekturfeld ändern und die Vorschau aktualisieren.
4. Erst eine fehlerfreie Vorschau ausdrücklich bestätigen.
5. Der Import schreibt in kleinen Paketen. Die Verwaltung zeigt hinzugefügte und aktualisierte Schulen.

`csv_fields` ist ausschließlich Transportmetadatum für den Import und wird vor Speicherung entfernt; es verhindert, dass Standardwerte leere optionale Felder überschreiben. Keine Vorschau oder Korrektur schreibt automatisch Schuldaten.

## MINT-Aktualisierungen ohne Duplikate
Für vorhandene Schulen genügt eine MINT-CSV mit `schul_id;mint_freundlich;zuletzt_geprueft` oder `name;city;mint_freundlich;zuletzt_geprueft`. Name und Ort werden ohne Groß-/Kleinschreibung und zusätzliche Leerzeichen verglichen, nicht unscharf erraten. Eine Namens-/Ort-Zuordnung übernimmt die vorhandene ID und ändert ausschließlich MINT und das angegebene Prüfdatum; mehrdeutige Namen benötigen die ID. Unbekannte Schulen brauchen weiterhin alle Pflichtspalten. Neue IDs mit bereits vorhandenem Name + Ort erzeugen bei einer MINT-Aktualisierung keine zweite Schule.

`mint_freundlich` und `schwerpunkt_mint` werden beide exportiert und beziehen sich auf `features.mint`. Sind beide ausgefüllt, müssen ihre Bewertungen übereinstimmen; widersprüchliche Werte blockieren den Import. Leere Zellen ändern bestehende Werte nicht, ausdrücklich `Keine Angabe` entfernt die MINT-Bewertung.

Listen mit `schul_name`, `stadt`, `bundesland`, `quelle` werden wie `name`, `city`, `state`, `source` gelesen. `stand_jahr` bleibt zusammen mit der Quelle als MINT-Beleg erhalten; daraus wird kein erfundenes Prüfdatum. Abweichende Namensvarianten benötigen eine bestätigte Zuordnung zur vorhandenen ID. Nicht eindeutige oder unbekannte Schulen werden nicht automatisch angelegt.

## Welche Auswahlpunkte erscheinen?
Inklusion und Barrierefreiheit verwenden dieselben Statusfelder in allen Bundesländern und beiden Schulstufen. `barrierefreiheit_hinweis` ist ein optionaler, belegter Kurzhinweis (maximal 500 Zeichen), kein Ersatz für einen Status. Er erscheint bei der Barrierefreiheit in Karte und Bogen.

In `barrierefreiheit_status` sind neben 0/1/2 und ja/nein ausdrücklich `barrierefrei`, `teilweise barrierefrei`, `Aufzug`, `Fahrstuhl`, `rollstuhlgerechtes WC`, `Rampe` oder `Rampen` erlaubt. Belegte Teil-Barrierefreiheit wird als positiver Treffer behandelt, ohne andere Grün-/Punktestufe. Negative, geplante oder unklare Beschreibungen werden nicht automatisch positiv gewertet. Allgemeine Gebäude-/Schultexte und ein Hinweis allein erzeugen niemals einen Treffer. `inklusion_status` akzeptiert außerdem `inklusiv`, `Inklusionsschule`, `inklusiver Unterricht` oder `gemeinsames Lernen`; der Schultyp allein bestätigt keine Inklusion.

Vorhandene Schulen lassen sich mit `schul_id;inklusion_status;barrierefreiheit_status;barrierefreiheit_hinweis` aktualisieren. Ohne ID ist nur eindeutiger Name + Ort (mit Bundeslandprüfung) erlaubt; dabei ändern sich ausschließlich die ausdrücklich gelieferten Kriterien/Hinweise. Leere Statusfelder bewahren vorhandene Angaben; `Keine Angabe` entfernt die jeweilige Bewertung. Unbekannte Namen ohne vollständige Stammdaten erzeugen keine neuen Schulen. Die Verwaltung zeigt vorhandene Angaben je Bundesland; eine ausdrückliche Null zählt als Information, nicht als positiver Treffer.

Die Auswahl zeigt je bestätigtem Bundesland und Schulstufe nur Kriterien, zu denen mindestens ein ausdrücklicher positiver Wert 1 oder 2 im gesamten Landesbestand vorhanden ist. Das gilt für alle Kriterien, einschließlich MINT/Musik/Theater/Kunst/Sport. Fehlende Angaben, Beschreibungstexte und Sammelwerte zählen nicht. Eine reine Negativangabe bleibt als „Nicht erfüllt“ gespeichert, macht ein Kriterium aber nicht auswählbar. Ein neuer Import wird ohne neue Programmänderung berücksichtigt; beim Länderwechsel werden nicht verfügbare Wünsche zurückgesetzt.

## Feste Feldnamen und gemeinsame Eingabespalten
Die bestehenden Feldnamen oben bleiben unverändert. Zusätzlich werden `ganztag` und `mensa` beim Import je Schulstufe in das bestehende Ganztag-/Mensa-Feld übernommen; `inklusiver_schwerpunkt` wird als `inklusion_status` gelesen. Der Export verwendet weiterhin die bestehenden Feldnamen. Grundschule und weiterführende Schule werden nur über `schulstufe` getrennt, ohne feste Klassenangaben oder Sonderfilter für Berlin.

Pflichtangaben: `schul_id` (oder `id`), `name`, `state`, `city`, `type` (oder `schulform`), `source`. Weitere unterstützte Stammdaten: `schulstufe`, `stadtteil`, `adresse`, `plz`, `upper`/`abitur_moeglich`, `private`, `traegerschaft`, `students`/`schueleranzahl`, `size`, `building`/`gebaeudezustand`, `special`/`besonderheiten`, `website_url`, `website_verified_url`, `zuletzt_geprueft`, `lat`, `lng`.

Weitere aktive Kriterien: `gebaeude_ausstattung`, `individuelle_foerderung`, `berufsorientierung_praxis`, `sprachen_austausch`, `oekologisch_nachhaltig`, `gs_offenes_lernen`, `gs_schulhof_groesse`; außerdem `features` und `criterion_details` ausschließlich für aktive Felder.

## Entfernung statt Wegzeitdaten
Nur die lokal berechnete Luftlinie und der Fahrrad-Richtwert bis einschließlich 5 km werden angezeigt. Google Maps erhält Start-/Schulkoordinaten erst beim Öffnen des Links, ohne vorgegebenes Verkehrsmittel oder Uhrzeit. Alte Wegzeit- und Verbindungsfelder werden nicht mehr gespeichert; keine Haltestellensuche oder Live-Routenprüfung. Die Pflege öffentlicher Schulkoordinaten bleibt davon unabhängig.
