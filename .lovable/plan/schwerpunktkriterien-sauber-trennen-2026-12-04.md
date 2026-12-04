# Schwerpunktkriterien sauber trennen

## Ergebnis der Prüfung
- Aktuell gibt es bei weiterführenden Schulen nur **„Sport, Musik & kreative Schwerpunkte“** (`profile`). Die CSV-Spalte `sport_musik_kreativ` liefert diesen gemeinsamen Wert.
- Im aktuellen Katalog mit **3.446 Schulen** besitzen **1.071** einen gemeinsamen Profilwert: **1.000 × teilweise (1)** und **71 × stark erfüllt (2)**. Daraus lässt sich nicht erkennen, welcher Schwerpunkt gemeint ist.
- **MINT, Musik und Theater haben keine eigenen Auswahlkriterien und keine eigenen numerischen Werte im Katalog.** Ein alter Test erwähnt `mint`, aber die aktuelle Auswahl und CSV-Prüfung führen es nicht als gültiges Kriterium.
- Freitext aus `besonderheiten` wird als `special` gespeichert. Darin erwähnen **49 Schulen MINT, 55 Musik und 6 Theater**. Diese Erwähnungen sind keine verifizierten Profilbewertungen: Musikangebote, Bläserklassen und ein Musik-Zug sind beispielsweise nicht gleichbedeutend.
- `criterion_details.sport_musik_kreativ` enthält bei **1.079 Schulen** Angaben, derzeit ausschließlich Zahlen als Text (`1`, `2`, `1.0`, `2.0`). Acht davon haben keinen numerischen `profile`-Wert, weil Dezimaltexte nicht als Bewertung übernommen werden.
- Prioritäten beeinflussen aktuell die gewichtete Bewertung, die Begründungen auf Schulkarten und die Vergleichsampeln; sie sind **keine Ausschlussfilter**. Die tatsächliche Ergebnisreihenfolge richtet sich aktuell nach Entfernung, nicht nach dieser Bewertung.

## Vorgeschlagene Aufteilung
Den Sammelpunkt bei weiterführenden Schulen durch fünf unabhängige Punkte ersetzen:
1. **MINT – Mathematik, Informatik, Naturwissenschaften & Technik**
2. **Musik**
3. **Theater & darstellendes Spiel**
4. **Kunst & kreatives Gestalten**
5. **Sport**

Damit bleiben Sport und sonstige kreative Angebote erhalten, ohne dass sie automatisch als Musik oder Theater gelten. Sprachen und Nachhaltigkeit bleiben unverändert; der Grundschul-Kriteriensatz bleibt ebenfalls unverändert. Bei weiterführenden Schulen entstehen dadurch 13 statt bisher 9 Kriterien.

## Sichere Datenzuordnung
- Neue CSV-Spalten `schwerpunkt_mint`, `schwerpunkt_musik`, `schwerpunkt_theater`, `schwerpunkt_kunst`, `schwerpunkt_sport` verwenden dieselbe eindeutige Bewertung: **0 = ausdrücklich nicht vorhanden, 1 = teilweise/Angebot, 2 = ausgeprägter Schwerpunkt**, alternativ die bereits unterstützten Ja/Nein/Teilweise-Werte.
- Fehlende Werte bleiben unbekannt. Keine Übertragung eines alten Sammelwerts auf einzelne Schwerpunkte; keine automatische Bewertung durch Stichwortsuche in Besonderheiten, Schulnamen oder Schulformen.
- Alte Sammelwerte und Besonderheiten bleiben gespeichert und alte CSV-Dateien bleiben importierbar. Der alte Sammelwert wird nicht mehr für die neuen Kriterien verwendet. Ohne ergänzte Daten werden entsprechend keine neuen Schwerpunkte behauptet.

## Auswahl, Filter und Ergebnisse
- Für jeden neuen Punkt die vorhandene Prioritätsauswahl **Egal / Etwas wichtig / Sehr wichtig** nutzen; diese bleibt eine Gewichtung, kein versteckter Ausschluss.
- Zusätzlich einen ausdrücklich optionalen Filter **„Nur Schulen mit dokumentiertem Angebot“** mit den fünf auswählbaren Schwerpunkten anbieten. Ohne Auswahl wird nichts ausgeschlossen. Bei mehreren ausgewählten Schwerpunkten muss für jeden ein eindeutiger positiver Wert (1 oder 2) vorliegen; unbekannte Angaben erfüllen diesen Filter nicht.
- Den Unterschied zwischen Angebot und ausgeprägtem Schwerpunkt sowie die Datenlücken kurz erklären. Freitext wird nicht als Bestätigung ausgegeben.
- Filter auch während der Radius-Erweiterung unverändert anwenden; bestehende Regeln für Schulstufe, Abitur, Privatschulen, Wegzeit und Merkliste erhalten. Bewusst hinzugefügte Wunschschulen weiterhin getrennt behandeln.
- Neue Kriterien in Matching, Kartenbegründungen, Vergleich und Ausdruck integrieren. Die bestehende entfernungsbasierte Rangfolge bleibt unverändert.
- Alle neuen Auswahltexte, Filter und Hinweise vollständig in **DE, EN, AR, TR, UK und RU** übersetzen.

## Technische Umsetzung und Prüfung nach Freigabe
- Felder im bestehenden Schul-JSON erweitern, keine Änderung der Schuldaten-Tabelle und keine automatische Umschreibung bestehender Katalogeinträge.
- Separate Tests für jedes Schwerpunktfeld, CSV-Rückwärtskompatibilität, unbekannte Daten, unabhängige Gewichtung, kombinierte Filter und unveränderte Radius-Regeln.
- Auswahl, Filter, Ergebnisansicht und Ausdruck im Browser prüfen, einschließlich Mobilansicht und Arabisch.

**Bis zur Freigabe bleiben App und Schuldaten unverändert.**
