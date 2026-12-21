-- 1. Flexibler Kriterien-Katalog (neue Filter = einfach eine neue Zeile einfügen!)
create table if not exists public.criteria (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,          -- z. B. 'barrierefrei', 'vegetarische_mensa'
  label text not null,               -- z. B. 'Barrierefreier Zugang'
  category text not null,            -- z. B. 'Ausstattung', 'Verpflegung'
  created_at timestamptz not null default now()
);

-- 2. Verknüpfung Schule <-> Kriterium inkl. KI-Beleg & Status
create table if not exists public.school_criteria (
  id uuid primary key default gen_random_uuid(),
  school_id text not null references public.schools(id) on delete cascade,
  criterion_id uuid not null references public.criteria(id) on delete cascade,
  value boolean,                     -- true = ja, false = nein, null = unbekannt
  evidence_quote text,               -- Zitat von der Schul-Website als Beleg
  source_url text,                   -- Quelle zum Nachprüfen
  status text not null default 'ki_entwurf', -- 'ki_entwurf' oder 'bestaetigt'
  updated_at timestamptz not null default now(),
  unique (school_id, criterion_id)
);

create index if not exists school_criteria_criterion_id_idx on public.school_criteria (criterion_id);

-- 3. Bundesland-Regeln (Bremen als Start)
create table if not exists public.state_rules (
  state text primary key,            -- z. B. 'HB', 'HH', 'BE'
  grundschule_prinzip text,          -- z. B. 'einzugsgebiet'
  empfehlung_bindend boolean,        -- Bremen: false
  anzahl_wuensche int,               -- Bremen: 3
  hinweis_text text
);

-- Zugriffsrechte: öffentlich nur lesen, Schreiben nur serverseitig
grant select on public.criteria, public.school_criteria, public.state_rules to anon, authenticated;
grant all on public.criteria, public.school_criteria, public.state_rules to service_role;

-- 4. RLS aktivieren & öffentlichen Lesezugriff erlauben (genau wie bei public.schools)
alter table public.criteria enable row level security;
alter table public.school_criteria enable row level security;
alter table public.state_rules enable row level security;

create policy "Public read criteria" on public.criteria for select to anon, authenticated using (true);
create policy "Public read school_criteria" on public.school_criteria for select to anon, authenticated using (true);
create policy "Public read state_rules" on public.state_rules for select to anon, authenticated using (true);

-- 5. Start-Daten: erste Kriterien & Bremen-Regeln
insert into public.criteria (key, label, category) values
  ('besonders_beliebt', 'Besonders beliebt', 'Aufnahme'),
  ('barrierefrei', 'Barrierefreier Zugang', 'Ausstattung'),
  ('vegetarische_mensa', 'Vegetarische Mensa', 'Verpflegung')
on conflict (key) do nothing;

insert into public.state_rules (state, grundschule_prinzip, empfehlung_bindend, anzahl_wuensche, hinweis_text) values
  ('HB', 'einzugsgebiet', false, 3, 'Grundschulen werden nach Wohnort zugewiesen. Für weiterführende Schulen wird eine Wunschliste mit 3 Schulen abgegeben.')
on conflict (state) do nothing;