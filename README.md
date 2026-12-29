# Schul-O-Mat Bremen

Eine interaktive Web-App, die Eltern in Bremen hilft, passende Grundschulen und weiterführende Schulen nach Standort, Radius und individuellen Kriterien zu finden und auf einer Karte zu vergleichen.

🔗 **Live-Demo:** [[https://schulomat.ruthluebke.de](https://schulomat.ruthluebke.de)](https://schulomat.ruthluebke.de](https://schulomat.ruthluebke.de))

---

## Das Problem & die Lösung

Eltern stehen bei der Schulwahl vor einem unübersichtlichen Verzeichnis mit über 200 Schulen und verstreuten PDF- oder Web-Informationen. Der **Schul-O-Mat** bündelt alle Bremer Schulen an einem Ort, reichert sie automatisiert mit strukturierten Kriterien an und macht sie filterbar, vergleichbar und als Bewertungsbogen druckbar (inkl. Mehrsprachigkeit).

---

## Architektur & Tech-Stack

- **Frontend / Framework:** React, TypeScript, TanStack Start / Vite, Tailwind CSS

- **Hosting & Edge:** Cloudflare Workers mit Custom Domain Routing `schulomat.ruthluebke.de`) und DNS-Verwaltung über Cloudflare

- **Datenbank & Backend:** Supabase (PostgreSQL) mit Row Level Security (RLS) und RPC-Funktionen `schools_in_area`, `catalog_state_counts`, `catalog_criterion_availability`)

- **Daten-Pipeline & Automatisierung:**

  - **n8n** + **[Serper.dev](http://Serper.dev) API** zum automatisierten Auffinden offizieller Schul-Websites

  - **Node.js-Skripte** `geocode-schools.mjs` mit Nominatim/OpenStreetMap, `enrich-schools.mjs`) zur Anreicherung von Geodaten und Schul-Kriterien

  - **OpenAI API `gpt-4o-mini`)** mit **Structured Outputs (JSON-Schema)** zur Extraktion von Kriterien ohne Halluzinationen

---

## Besondere technische Entscheidungen

1. **Three-State-Datenlogik `true` / `false` / `NULL`):**

   Nicht jede Schulwebsite nennt jedes Kriterium (z. B. Mensa oder Barrierefreiheit). Wenn eine Information fehlt, speichert das System ehrlich `NULL` (*„Keine Angabe“*) statt fälschlicherweise `false` (*„Nicht vorhanden“*).

2. **Idempotente Workflows:**

   Daten-Anreicherungen nutzen `Upsert`- bzw. Abgleichs-Logik auf `school_id`, sodass Workflows mehrfach ausgeführt werden können, ohne Duplikate zu erzeugen.

3. **Unabhängigkeit vom Baukasten (No Vendor Lock-in):**

   Das Projekt wurde ursprünglich prototypisch gestartet und anschließend bewusst auf eine eigene Infrastruktur (GitHub → Cloudflare Workers → eigenes Supabase) migriert, inkl. Bereinigung von Baukasten-Abhängigkeiten.

4. **Sicherheit & Trennung von Keys:**

   Öffentliche Client-Aufrufe nutzen ausschließlich den durch RLS geschützten Publishable-Key; Schreibzugriffe für Daten-Pipelines laufen lokal über den `service_role`-Key (nie im Frontend, nie in Git).

---

## Lokale Entwicklung

```bash

# 1. Repository klonen

git clone [https://github.com/root24r7/schulomat-school-matchmaker.git](https://github.com/root24r7/schulomat-school-matchmaker.git)

cd schulomat-school-matchmaker

# 2. Abhängigkeiten installieren

npm install

# 3. Umgebungsvariablen anlegen (.env)

# SUPABASE_URL=[https://dein-projekt.supabase.co](https://dein-projekt.supabase.co)

# SUPABASE_PUBLISHABLE_KEY=dein_publishable_key

# VITE_SUPABASE_URL=[https://dein-projekt.supabase.co](https://dein-projekt.supabase.co)

# VITE_SUPABASE_PUBLISHABLE_KEY=dein_publishable_key

# 4. Entwicklungsserver starten

npm run dev
