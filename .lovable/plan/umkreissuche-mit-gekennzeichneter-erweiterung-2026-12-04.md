# Umkreissuche mit gekennzeichneter Erweiterung

## Aktuell
- Die Entfernung wird bereits aus den Koordinaten der bestätigten Wohnadresse und der Schule berechnet: Luftlinie auf der Erdoberfläche, nicht Straßenstrecke oder Fahrzeit.
- Zur Wahl stehen derzeit 3, 5, 10, 20 und 30 km; Standard ist 10 km.
- Der gewählte Radius ist bisher strikt: Es gibt keine automatische Erweiterung, nur einen Hinweis bei weniger als drei Treffern.
- Nach Adressbestätigung wird bereits ein großzügiger geografischer Rahmen von etwa 45 km geladen; der gesamte Schulkatalog bleibt außerhalb des Browsers.

## Geplante Änderung
1. **Auswahl:** 10, 20 oder 30 km; Standard **20 km**.
2. **Automatische Erweiterung nur bei null passenden Treffern:** Die Suche prüft nacheinander die nächstgrößeren Grenzen **20 → 30 → 45 km** und stoppt bei der ersten Grenze mit passenden Schulen. Beispiel: Bei gewählten 20 km zunächst 30 km, dann 45 km. Bei mindestens einem passenden Treffer im gewählten Radius bleibt dieser unverändert.
3. **Passende Schulen:** Schulstufe, Abiturwunsch, Privatschulwahl und maximale Wegzeit bleiben verbindlich. Es wird nur die Entfernungsgrenze erweitert. Wegzeiten für die Erweiterung werden bedarfsgerecht über die bestehenden Dienste ermittelt; fehlende Zeiten werden nicht erfunden. Solange Daten oder Wegzeiten noch laden, erscheint kein endgültiger Leerstandshinweis.
4. **Transparenz:** Die gewählte Entfernung bleibt sichtbar und unverändert. Ein Hinweis nennt gewählten und erweiterten Radius. Schulvorschläge außerhalb der ursprünglichen Grenze erhalten ihre Entfernung als Luftlinie und die Kennzeichnung „Außerhalb eures gewählten Umkreises“ – auch im Vergleich und Ausdruck.
5. **Grenze:** Gibt es auch bis 45 km keine passenden Schulen, bleibt die Ergebnisliste leer, mit entsprechendem Hinweis. Keine unbegrenzte Suche und keine Demo-Schulen.
6. **Merkliste:** Der bestehende strikte Filter der Merkliste bleibt erhalten; die automatische Erweiterung betrifft die allgemeinen Vorschläge. Bewusst hinzugefügte Wunschschulen bleiben möglich und werden bei Bedarf ebenfalls als außerhalb des Radius gekennzeichnet.
7. **Sprachen:** Alle neuen Hinweise und Bezeichnungen auf Deutsch, Englisch, Arabisch, Türkisch, Ukrainisch und Russisch.

## Technische Umsetzung und Prüfung
- Die vorhandene Haversine-Berechnung (`distanceKm`) weiterverwenden; keine Google Maps API und keine zusätzliche Speicherung von Wohnadressen.
- Die Erweiterung als reine, separat getestete Auswahllogik umsetzen; Auswahlradius und tatsächlich verwendeten Suchradius getrennt halten.
- Bestehende regionale Abfragen beibehalten und prüfen, dass ihr Rahmen die volle 45-km-Grenze abdeckt.
- Routenberechnung für zusätzliche Entfernungsstufen nur bei Bedarf ergänzen; vorhandene Begrenzungen und den Schutz bestätigter Schulkoordinaten erhalten.
- Tests für 20-km-Standard, die drei Auswahlwerte, keine Erweiterung bei Treffern, beide Erweiterungsstufen, 45-km-Abbruch, unveränderte Eignungsfilter und fehlende Koordinaten ergänzen; anschließend Ergebnisse und Kennzeichnungen im Browser und Ausdruck prüfen.

Die Terminbereinigung aus der vorherigen Übersicht ist nicht Teil dieser Änderung.
