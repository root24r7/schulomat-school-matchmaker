import { createClient } from "@supabase/supabase-js";
import "dotenv/config";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Fehlende SUPABASE_URL oder SUPABASE-Key in der .env!");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function geocode(school) {
  const queries = [
    `${school.school_name}, ${school.stadtteil || ""}, Bremen, Deutschland`,
    `${school.school_name}, Bremen, Deutschland`,
    `${school.stadtteil || "Mitte"}, Bremen, Deutschland`,
  ];

  for (const q of queries) {
    const url =
      "https://nominatim.openstreetmap.org/search?" +
      new URLSearchParams({
        q,
        format: "json",
        limit: "1",
        countrycodes: "de",
      });

    const res = await fetch(url, {
      headers: {
        "User-Agent": "Schul-O-Mat-Bremen/1.0 (https://schulomat.ruthluebke.de)",
      },
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return {
          lat: Number(data[0].lat),
          lng: Number(data[0].lon),
          query: q,
        };
      }
    }
    await sleep(1100);
  }
  return null;
}

const { data: schools, error } = await supabase
  .from("schools")
  .select("id, school_name, stadtteil, lat, lng")
  .order("id");

if (error) {
  console.error("Fehler beim Laden:", error);
  process.exit(1);
}

console.log(`Starte Geocoding für ${schools.length} Schulen...`);
let updated = 0;

for (const school of schools) {
  if (school.lat && school.lng) {
    continue; // schon vorhanden
  }

  const hit = await geocode(school);
  if (hit) {
    const { error: upErr } = await supabase
      .from("schools")
      .update({ lat: hit.lat, lng: hit.lng })
      .eq("id", school.id);

    if (upErr) {
      console.error(`Fehler bei ID ${school.id} (${school.school_name}):`, upErr.message);
    } else {
      updated++;
      console.log(`✅ [${updated}] ${school.school_name} → ${hit.lat.toFixed(4)}, ${hit.lng.toFixed(4)}`);
    }
  } else {
    console.warn(`⚠️ Nicht gefunden: ${school.school_name}`);
  }

  // OpenStreetMap erlaubt max. 1 Anfrage pro Sekunde
  await sleep(1100);
}

console.log(`Fertig! ${updated} Schulen mit echten Koordinaten aktualisiert.`);