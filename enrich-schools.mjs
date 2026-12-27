import fs from "node:fs";
import path from "node:path";

// .env einlesen
const envPath = path.resolve(process.cwd(), ".env");
for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Fehlt: SUPABASE_URL oder SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

// Positive Stichwörter
const RULES = {
  full_day: /ganztag|gebundene[nr]?\s+ganztag|offene[nr]?\s+ganztag|nachmittagsunterricht/i,
  accessibility: /barrierefrei|aufzug|rollstuhlgerecht|rampe|fahrstuhl/i,
  canteen: /mensa|mittagessen|schulküche|verpflegung|speiseplan|essensausgabe/i,
  care: /betreuung|hort|randzeiten|frühbetreuung|nachmittagsbetreuung|spätbetreuung/i,
  inclusion: /inklusion|inklusiv|sonderpädagog|förderbedarf|gemeinsames lernen/i,
  support: /sprachförderung|daz\b|deutsch als zweitsprache|leseförderung|lernförderung/i,
  practice: /berufsorientierung|praktikum|werkstatt|praxislernen|duale/i,
  mint: /\bmint\b|mathematik.*informatik|robotik|forschung|naturwissenschaft/i,
  music: /musik|orchester|chor\b|bläserklasse|band\b|instrument/i,
  theater: /theater|darstellendes spiel|bühne|schauspiel/i,
  art: /kunstprofil|kreativ|atelier|kunstraum|gestaltung/i,
  sport: /sportprofil|sportbetont|schwimmen|leichtathletik|bewegte schule/i,
  eco: /umweltschule|nachhaltigkeit|ökolog|klimaschutz|schulgarten/i,
  languages: /bilingual|englisch|französisch|spanisch|latein|russisch|fremdsprache/i,
};

// Ausdrückliche Verneinungen -> false
const NEG_RULES = {
  full_day: /kein[e]?\s+ganztag|nicht\s+als\s+ganztagsschule/i,
  accessibility: /nicht\s+barrierefrei|kein[e]?\s+aufzug|kein[e]?\s+fahrstuhl|leider\s+nicht\s+rollstuhlgerecht/i,
  canteen: /kein[e]?\s+(eigene\s+)?mensa|kein\s+mittagessen|keine\s+schulküche|ohne\s+mensa/i,
  care: /keine\s+betreuung|kein\s+hort|keine\s+nachmittagsbetreuung/i,
  inclusion: /keine\s+inklusion|nicht\s+inklusiv/i,
  support: /keine\s+sprachförderung|keine\s+lernförderung/i,
  practice: /kein\s+praxislernen/i,
  mint: /kein\s+mint/i,
  music: /kein\s+musikprofil/i,
  theater: /kein\s+theaterprofil/i,
  art: /kein\s+kunstprofil/i,
  sport: /kein\s+sportprofil/i,
  eco: /keine\s+umweltschule/i,
  languages: /kein[e]?\s+bilingual/i,
};

function detectBool(key, text) {
  if (NEG_RULES[key]?.test(text)) return false;
  if (RULES[key]?.test(text)) return true;
  return null;
}

async function fetchPageText(url) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "SchulOMatBot/1.0 (+lokale Recherche)" },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const html = await res.text();
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");
  } catch {
    return null;
  }
}

async function run() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/schools?select=id,school_name,website_url&order=id.asc`,
    { headers }
  );
  if (!res.ok) throw new Error(`Fehler beim Laden von schools: ${res.status}`);
  const schools = await res.json();
  console.log(`Gefunden: ${schools.length} Schulen.`);

  // Alle vorhandenen Kriterien inkl. Werte laden
  const critRes = await fetch(
    `${SUPABASE_URL}/rest/v1/school_criteria?select=*`,
    { headers }
  );
  const existing = await critRes.json();
  const bySchoolId = new Map(
    existing.filter((r) => r.school_id != null).map((r) => [Number(r.school_id), r])
  );

  const boolKeys = [
    "canteen", "care", "inclusion", "support", "practice",
    "mint", "music", "theater", "art", "sport", "eco",
  ];

  let updated = 0;
  let skippedComplete = 0;
  let skippedNoUrl = 0;
  let failedFetch = 0;

  for (const s of schools) {
    if (!s.website_url) {
      skippedNoUrl++;
      continue;
    }

    const row = bySchoolId.get(Number(s.id));

    // Prüfen, ob überhaupt noch leere (null/undefined) Felder offen sind
    const openBoolKeys = boolKeys.filter((k) => !row || row[k] == null);
    const needFullDay = !row || row.full_day == null;
    const needAccess = !row || row.accessibility == null;
    const needLang = !row || row.languages == null;

    if (openBoolKeys.length === 0 && !needFullDay && !needAccess && !needLang) {
      skippedComplete++;
      continue;
    }

    const text = await fetchPageText(s.website_url);
    if (!text) {
      console.log(`⚠️  [${s.id}] ${s.school_name}: Website nicht erreichbar`);
      failedFetch++;
      continue;
    }

    // Nur fehlende Felder ins Update packen – alle vorhandenen true-Werte bleiben unberührt!
    const patch = {
      status: "ki_entwurf",
    };
    let foundAnythingNew = false;

    if (needFullDay) {
      if (NEG_RULES.full_day.test(text)) { patch.full_day = 0; foundAnythingNew = true; }
      else if (RULES.full_day.test(text)) { patch.full_day = 2; foundAnythingNew = true; }
    }
    if (needAccess) {
      if (NEG_RULES.accessibility.test(text)) { patch.accessibility = 0; foundAnythingNew = true; }
      else if (RULES.accessibility.test(text)) { patch.accessibility = 1; foundAnythingNew = true; }
    }
    if (needLang) {
      if (NEG_RULES.languages.test(text)) { patch.languages = 0; foundAnythingNew = true; }
      else if (RULES.languages.test(text)) { patch.languages = 1; foundAnythingNew = true; }
    }

    for (const k of openBoolKeys) {
      const val = detectBool(k, text);
      if (val !== null) {
        patch[k] = val;
        foundAnythingNew = true;
      }
    }

    if (!row) {
      await fetch(`${SUPABASE_URL}/rest/v1/school_criteria`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          school_id: s.id,
          school_name: s.school_name,
          ...patch,
        }),
      });
      updated++;
      console.log(`➕ [${s.id}] ${s.school_name}: neu angelegt`);
    } else if (foundAnythingNew) {
      await fetch(`${SUPABASE_URL}/rest/v1/school_criteria?id=eq.${row.id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(patch),
      });
      updated++;
      console.log(`✅ [${s.id}] ${s.school_name}: neue Infos ergänzt (${Object.keys(patch).filter(k => k !== "status").join(", ")})`);
    }
  }

  console.log(
    `\nFertig! Aktualisiert: ${updated} | Bereits komplett: ${skippedComplete} | Ohne URL: ${skippedNoUrl} | Nicht erreichbar: ${failedFetch}`
  );
}

run().catch(console.error);