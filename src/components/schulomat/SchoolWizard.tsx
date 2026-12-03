import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  GraduationCap,
  MapPin,
  ArrowRight,
  ArrowLeft,
  Check,
  ShieldCheck,
  SlidersHorizontal,
  Heart,
  Search,
  Info,
  TrainFront,
  Footprints,
  Bike,
  Car,
  BookOpen,
  Wrench,
  Layers,
  Plus,
  X,
  Clock3,
  Users,
  Sparkles,
  Building2,
  CalendarDays,
  ExternalLink,
  Star,
  Printer,
  Coffee,
  CircleHelp,
  LockKeyhole,
  ChevronDown,
  Leaf,
  CheckCircle2,
  ListChecks,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { schoolsQuery } from "@/lib/schulomat/queries";
import { searchAddress, nearestStop, type AddressResult } from "@/lib/schulomat/functions";
import {
  appendWish,
  criteria,
  criterionGroups,
  defaultFilters,
  initialPriorities,
  setPriority,
  eligible,
  fastestRoute,
  matchScore,
  mapsLink,
  schoolSchema,
  states,
  modeLabels,
  type School,
  type Mode,
  type Goal,
  type Grade,
} from "@/lib/schulomat/model";
import { Comparison } from "./Comparison";
import schoolImage from "@/assets/schulalltag.jpg.asset.json";

const goals: { id: Goal; name: string; detail: string; icon: typeof GraduationCap }[] = [
  { id: "abitur", name: "Abitur", detail: "G8 / G9 · mit eigener Oberstufe", icon: GraduationCap },
  { id: "middle", name: "Mittlere Reife", detail: "Realschulabschluss", icon: BookOpen },
  { id: "practice", name: "Praxis & Beruf", detail: "Lernen mit praktischem Fokus", icon: Wrench },
  { id: "all", name: "Alle Abschlüsse", detail: "Unter einem Dach", icon: Layers },
];
const modeIcons: Record<Mode, typeof Bike> = {
  walk: Footprints,
  bike: Bike,
  direct: TrainFront,
  transit: TrainFront,
  car: Car,
};
function Section({
  icon: Icon,
  title,
  optional,
  children,
}: {
  icon: typeof MapPin;
  title: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="form-section">
      <div className="section-heading">
        <Icon />
        <h2>{title}</h2>
        {optional && <span>Optional</span>}
      </div>
      {children}
    </section>
  );
}
function Stars({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="rating-row">
      <span>{label}</span>
      <div className="flex shrink-0">
        {[1, 2, 3].map((n) => (
          <Button
            key={n}
            variant="ghost"
            size="icon"
            aria-label={`${label}: ${n} ${n === 1 ? "Stern" : "Sterne"}`}
            aria-pressed={value === n}
            onClick={() => onChange(value === n ? 0 : n)}
          >
            <Star className={value >= n ? "star-active" : "text-muted-foreground"} />
          </Button>
        ))}
      </div>
    </div>
  );
}

export function SchoolWizard() {
  const { data: catalog } = useSuspenseQuery(schoolsQuery);
  const [step, setStep] = useState(1);
  const [filters, setFilters] = useState(() => ({ ...defaultFilters }));
  const [priorities, updatePriorities] = useState(initialPriorities);
  const [wishes, setWishes] = useState([""]);
  const [ratings, setRatings] = useState<Record<string, Record<string, number>>>({});
  const [safeBike, setSafeBike] = useState(false);
  const [address, setAddress] = useState("");
  const [addressResult, setAddressResult] = useState<AddressResult | null>(null);
  const [addressOptions, setAddressOptions] = useState<AddressResult[]>([]);
  const [addressLoading, setAddressLoading] = useState(false);
  const [addressError, setAddressError] = useState("");
  const [stop, setStop] = useState<{ name: string; distance: number } | null>(null);
  const [stopStatus, setStopStatus] = useState("");
  const [schoolSearch, setSchoolSearch] = useState("");
  const [customSchools, setCustomSchools] = useState<School[]>([]);
  const [customName, setCustomName] = useState("");
  const [customTime, setCustomTime] = useState("15");
  const [customUpper, setCustomUpper] = useState(false);
  const [customPrivate, setCustomPrivate] = useState(false);
  const [customDialog, setCustomDialog] = useState(false);
  const [customError, setCustomError] = useState("");
  const [modal, setModal] = useState<"about" | "legal" | "privacy" | "compare" | null>(null);
  const [shareUrl, setShareUrl] = useState(
    "https://id-preview--490fcafc-b27c-45f6-8a84-02fefe9e6a17.lovable.app",
  );
  useEffect(() => {
    setShareUrl(window.location.origin);
  }, []);
  const schools = useMemo(() => [...catalog, ...customSchools], [catalog, customSchools]);
  const matching = useMemo(
    () =>
      schools
        .filter((s) => eligible(s, filters))
        .sort(
          (a, b) =>
            (matchScore(b, priorities, ratings[b.id]).percent ?? 0) -
            (matchScore(a, priorities, ratings[a.id]).percent ?? 0),
        ),
    [schools, filters, priorities, ratings],
  );
  const weighted = criteria.filter((c) => (priorities[c.id]?.value ?? 0) > 0).length;
  const reviewed = Object.values(priorities).filter((p) => p.reviewed).length;
  const searchResults = schools
    .filter(
      (s) =>
        schoolSearch.trim().length > 1 &&
        s.name.toLocaleLowerCase("de").includes(schoolSearch.toLocaleLowerCase("de")) &&
        !filters.pinned.includes(s.id),
    )
    .slice(0, 8);
  function move(next: number) {
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function toggleMode(mode: Mode) {
    setFilters((f) => ({
      ...f,
      modes: f.modes.includes(mode) ? f.modes.filter((m) => m !== mode) : [...f.modes, mode],
    }));
  }
  function pin(id: string) {
    setFilters((f) => ({ ...f, pinned: [...f.pinned, id] }));
    setSchoolSearch("");
  }
  async function findAddress() {
    setAddressError("");
    setAddressOptions([]);
    if (address.trim().length < 5) {
      setAddressError("Bitte Straße, Hausnummer und Ort eingeben.");
      return;
    }
    setAddressLoading(true);
    try {
      const result = await searchAddress({ data: { query: address } });
      setAddressOptions(result);
      if (!result.length) setAddressError("Keine Adresse gefunden. Bitte ergänze PLZ und Ort.");
    } catch (error) {
      setAddressError(
        error instanceof Error ? error.message : "Die Adresssuche ist gerade nicht verfügbar.",
      );
    } finally {
      setAddressLoading(false);
    }
  }
  async function chooseAddress(result: AddressResult) {
    setAddressResult(result);
    setAddress(result.display_name);
    setAddressOptions([]);
    setStop(null);
    setStopStatus("Nächste Haltestelle wird gesucht …");
    try {
      const found = await nearestStop({
        data: { lat: Number(result.lat), lon: Number(result.lon) },
      });
      setStop(found);
      setStopStatus(found ? "" : "Keine benannte Haltestelle im Umkreis von 500 m gefunden.");
    } catch {
      setStopStatus(
        "Haltestellen konnten gerade nicht geladen werden. Die Adresse ist trotzdem ausgewählt.",
      );
    }
  }
  function addCustom() {
    const minutes = Number(customTime);
    if (!customName.trim() || !Number.isFinite(minutes) || minutes < 1 || minutes > 180) {
      setCustomError("Bitte einen Namen und eine Wegzeit von 1 bis 180 Minuten eingeben.");
      return;
    }
    const id = `custom-${Date.now()}`;
    const school = schoolSchema.parse({
      id,
      name: customName.trim(),
      state: filters.state,
      city: "Eigene Schule",
      type: "Selbst ergänzt",
      upper: customUpper,
      private: customPrivate,
      times: Object.fromEntries(filters.modes.map((m) => [m, minutes])),
      source: "Eigene Angabe",
      custom: true,
    });
    setCustomSchools((s) => [...s, school]);
    pin(id);
    setCustomDialog(false);
    setCustomName("");
    setCustomError("");
  }
  function rate(schoolId: string, key: string, value: number) {
    setRatings((r) => {
      const next = { ...r[schoolId] };
      if (value === 0) delete next[key];
      else next[key] = value;
      return { ...r, [schoolId]: next };
    });
  }
  const headings =
    step === 1
      ? [
          "EURE AUSWAHL",
          "Welche Schule passt zu euch?",
          "Zuerst schauen wir, wo ihr sucht und was zu eurem Alltag passt.",
        ]
      : step === 2
        ? [
            "EURE PRIORITÄTEN",
            "Was ist euch wirklich wichtig?",
            "Jede Familie ist anders. Legt gemeinsam fest, worauf es euch ankommt.",
          ]
        : [
            "EUER SCHULVERGLEICH",
            "Diese Schulen kommen infrage.",
            "Vergleicht eure Möglichkeiten – und nehmt eure Fragen mit zum Schulbesuch.",
          ];
  return (
    <>
      <header className="app-header no-print">
        <div className="page-width flex h-full items-center justify-between">
          <a href="/" className="brand" aria-label="Schulomat Startseite">
            <span className="brand-icon">
              <GraduationCap size={25} />
            </span>
            schulomat<span className="text-primary">.</span>
          </a>
          <div className="flex items-center gap-6">
            <span className="header-tag flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck size={16} className="text-primary" />
              Kostenlos & ohne Anmeldung
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Über Schulomat"
              title="Über Schulomat"
              onClick={() => setModal("about")}
            >
              <CircleHelp size={20} />
            </Button>
          </div>
        </div>
      </header>
      <main className="page-width">
        <nav aria-label="Fortschritt" className="stepper no-print">
          {[
            { n: 1, label: "Eure Ausgangslage", hint: "Ort, Schulform & Schulweg", icon: MapPin },
            {
              n: 2,
              label: "Eure Prioritäten",
              hint: "Was euch wichtig ist",
              icon: SlidersHorizontal,
            },
            {
              n: 3,
              label: "Euer Schulvergleich",
              hint: "Passende Schulen entdecken",
              icon: GraduationCap,
            },
          ].map((item) => (
            <Button
              key={item.n}
              variant="ghost"
              className="step-button"
              data-active={step === item.n}
              data-done={step > item.n}
              aria-current={step === item.n ? "step" : undefined}
              disabled={item.n > step}
              onClick={() => move(item.n)}
            >
              <span className="step-number">{step > item.n ? <Check size={16} /> : item.n}</span>
              <span>
                <span className="step-label">{item.label}</span>
                <span className="step-hint block">{item.hint}</span>
              </span>
            </Button>
          ))}
        </nav>
        <div className="intro no-print">
          <div className="eyebrow">
            <Leaf size={14} />
            <span>
              Schritt {step} von 3 · {headings[0]}
            </span>
          </div>
          <h1>{headings[1]}</h1>
          <p>{headings[2]}</p>
        </div>
        {step < 3 ? (
          <div className="workspace step-content no-print" key={step}>
            <div>
              {step === 1 ? (
                <>
                  <Section icon={MapPin} title="Wo und für welche Klasse sucht ihr?">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="state" className="field-label">
                          Dein Bundesland
                        </label>
                        <div className="relative">
                          <select
                            id="state"
                            className="field appearance-none pr-8"
                            value={filters.state}
                            onChange={(e) => setFilters((f) => ({ ...f, state: e.target.value }))}
                          >
                            {states.map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                          <ChevronDown
                            size={16}
                            className="pointer-events-none absolute right-3 top-4 text-muted-foreground"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="grade" className="field-label">
                          Für welche Klasse sucht ihr?
                        </label>
                        <div className="relative">
                          <select
                            id="grade"
                            className="field appearance-none pr-8"
                            value={filters.grade}
                            onChange={(e) =>
                              setFilters((f) => ({ ...f, grade: e.target.value as Grade }))
                            }
                          >
                            <option value="five">Einstieg Klasse 5</option>
                            <option value="middle">Mittelstufe (Klasse 6–10)</option>
                            <option value="upper">Oberstufe (Abitur)</option>
                          </select>
                          <ChevronDown
                            size={16}
                            className="pointer-events-none absolute right-3 top-4 text-muted-foreground"
                          />
                        </div>
                      </div>
                    </div>
                    <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed">
                      <Checkbox
                        checked={filters.neighbors}
                        onCheckedChange={(v) =>
                          setFilters((f) => ({ ...f, neighbors: v === true }))
                        }
                        className="mt-0.5"
                      />
                      Auch Schulen im Nachbar-Bundesland im gewählten Umkreis anzeigen
                    </label>
                  </Section>
                  <Section icon={Building2} title="Wo startet euer Schulweg?">
                    <label htmlFor="address" className="field-label">
                      Eure Wohnadresse
                    </label>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void findAddress();
                      }}
                      className="flex gap-2"
                    >
                      <div className="relative min-w-0 flex-1">
                        <MapPin
                          size={17}
                          className="absolute left-3 top-3.5 text-muted-foreground"
                        />
                        <input
                          id="address"
                          className="field pl-10"
                          placeholder="Straße, Hausnummer, PLZ und Ort"
                          autoComplete="off"
                          value={address}
                          onChange={(e) => {
                            setAddress(e.target.value);
                            setAddressResult(null);
                            setStop(null);
                            setStopStatus("");
                          }}
                        />
                      </div>
                      <Button
                        type="submit"
                        variant="outline"
                        className="h-[46px]"
                        aria-label="Adresse suchen"
                        disabled={addressLoading}
                      >
                        <Search />
                        {addressLoading ? (
                          "Suche …"
                        ) : (
                          <span className="hidden sm:inline">Suchen</span>
                        )}
                      </Button>
                    </form>
                    {addressOptions.length > 0 && (
                      <div className="mt-2 divide-y rounded-md border border-border bg-card">
                        {addressOptions.map((o) => (
                          <Button
                            key={o.place_id}
                            variant="ghost"
                            className="h-auto w-full justify-start whitespace-normal px-3 py-3 text-left text-xs"
                            onClick={() => void chooseAddress(o)}
                          >
                            <MapPin />
                            {o.display_name}
                          </Button>
                        ))}
                      </div>
                    )}
                    {addressError && (
                      <p role="alert" className="mt-2 text-xs text-destructive">
                        {addressError}
                      </p>
                    )}
                    {addressResult && (
                      <div className="mt-3 rounded-md bg-secondary px-3 py-2 text-xs text-primary">
                        <CheckCircle2 size={15} className="mr-1 inline" />
                        Adresse ausgewählt
                        {stop && (
                          <>
                            {" "}
                            · Nächste Haltestelle: <strong>{stop.name}</strong> (ca. {stop.distance}{" "}
                            m Luftlinie)
                          </>
                        )}
                      </div>
                    )}
                    {stopStatus && <p className="field-note">{stopStatus}</p>}
                    <p className="field-note">
                      <LockKeyhole />
                      Deine Adresse wird nur zur Berechnung deines Schulwegs genutzt und nicht
                      gespeichert.
                    </p>
                  </Section>
                  <Section icon={GraduationCap} title="Welcher Abschluss soll möglich sein?">
                    <div className="grid grid-cols-2 gap-3">
                      {goals.map((goal) => (
                        <Button
                          key={goal.id}
                          variant="choice"
                          data-selected={filters.goal === goal.id}
                          aria-pressed={filters.goal === goal.id}
                          onClick={() => setFilters((f) => ({ ...f, goal: goal.id }))}
                        >
                          <goal.icon />
                          <span>
                            <strong>{goal.name}</strong>
                            <small>{goal.detail}</small>
                          </span>
                          {filters.goal === goal.id && <CheckCircle2 className="selection-check" />}
                        </Button>
                      ))}
                    </div>
                    {filters.goal === "abitur" && (
                      <p className="field-note">
                        <Info />
                        Nur Schulen mit bestätigter eigener Oberstufe werden angezeigt.
                      </p>
                    )}
                    <div className="switch-row">
                      <div>
                        <label htmlFor="private" className="field-label mb-1">
                          Privatschulen / freie Schulen einbeziehen?
                        </label>
                        <p className="text-xs text-muted-foreground">
                          Standardmäßig vergleichen wir öffentliche Schulen.
                        </p>
                      </div>
                      <Switch
                        id="private"
                        checked={filters.private}
                        onCheckedChange={(v) => setFilters((f) => ({ ...f, private: v }))}
                      />
                    </div>
                  </Section>
                  <Section icon={Bike} title="Wie kommt ihr zur Schule?">
                    <p className="mb-3 text-xs text-muted-foreground">
                      Ihr könnt mehrere Verkehrsmittel auswählen.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(Object.keys(modeLabels) as Mode[]).map((mode) => {
                        const Icon = modeIcons[mode];
                        return (
                          <Button
                            key={mode}
                            variant="transport"
                            data-selected={filters.modes.includes(mode)}
                            aria-pressed={filters.modes.includes(mode)}
                            onClick={() => toggleMode(mode)}
                          >
                            <Icon />
                            {modeLabels[mode]}
                            {filters.modes.includes(mode) && <Check size={13} />}
                          </Button>
                        );
                      })}
                    </div>
                    {filters.modes.includes("bike") && (
                      <label className="mt-4 flex items-center gap-2 text-xs">
                        <Switch checked={safeBike} onCheckedChange={setSafeBike} />
                        Sichere / flache Radwege bevorzugen
                      </label>
                    )}
                    {safeBike && (
                      <p className="field-note">
                        Die Sicherheit und Steigung sind noch nicht geprüft. Bitte die Radroute vor
                        Ort testen.
                      </p>
                    )}
                    <div className="mb-4 mt-6 flex items-center justify-between">
                      <label htmlFor="maxTime" className="text-sm font-medium">
                        Maximale Wegzeit
                      </label>
                      <span className="rounded-md bg-secondary px-3 py-1.5 text-sm font-semibold text-primary">
                        {filters.maxTime} Minuten
                      </span>
                    </div>
                    <Slider
                      id="maxTime"
                      aria-label="Maximale Wegzeit"
                      value={[filters.maxTime]}
                      min={10}
                      max={45}
                      step={1}
                      onValueChange={(v) => setFilters((f) => ({ ...f, maxTime: v[0] ?? 25 }))}
                    />
                    <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                      <span>10 Minuten</span>
                      <span>45 Minuten</span>
                    </div>
                  </Section>
                  <Section icon={Plus} title="Eine bestimmte Schule mit vergleichen" optional>
                    <div className="relative">
                      <Search size={17} className="absolute left-3 top-3.5 text-muted-foreground" />
                      <input
                        className="field pl-10"
                        aria-label="Bestimmte Schule gezielt mit vergleichen"
                        placeholder="Schulname eingeben …"
                        value={schoolSearch}
                        onChange={(e) => setSchoolSearch(e.target.value)}
                      />
                    </div>
                    {searchResults.length > 0 && (
                      <div className="mt-2 divide-y rounded-md border border-border bg-card">
                        {searchResults.map((s) => (
                          <Button
                            key={s.id}
                            variant="ghost"
                            className="h-auto w-full justify-between whitespace-normal py-3 text-left text-xs"
                            onClick={() => pin(s.id)}
                          >
                            <span>
                              {s.name}
                              <small className="block text-muted-foreground">{s.city}</small>
                            </span>
                            <Plus />
                          </Button>
                        ))}
                      </div>
                    )}
                    {schoolSearch.length > 1 && !searchResults.length && (
                      <p className="field-note">Keine weitere hinterlegte Schule gefunden.</p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {filters.pinned.map((id) => {
                        const school = schools.find((s) => s.id === id);
                        return school ? (
                          <span
                            key={id}
                            className="flex items-center gap-1 rounded-md bg-secondary pl-3 text-xs text-primary"
                          >
                            {school.name}
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`${school.name} entfernen`}
                              onClick={() =>
                                setFilters((f) => ({
                                  ...f,
                                  pinned: f.pinned.filter((p) => p !== id),
                                }))
                              }
                            >
                              <X size={12} />
                            </Button>
                          </span>
                        ) : null;
                      })}
                    </div>
                    <Button
                      variant="link"
                      className="mt-1 h-auto px-0 py-2 text-xs"
                      onClick={() => setCustomDialog(true)}
                    >
                      <Plus />
                      Eigene Schule hinzufügen
                    </Button>
                    <p className="field-note">
                      Angepinnte Schulen bleiben trotz Wegzeit im Vergleich. Privatschul- und
                      Oberstufenfilter gelten weiterhin.
                    </p>
                  </Section>
                  <div className="form-actions">
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock3 size={14} />
                      Etwa 5 Minuten für eure Auswahl
                    </span>
                    <Button
                      className="next-button"
                      size="lg"
                      disabled={filters.modes.length === 0}
                      onClick={() => move(2)}
                    >
                      Weiter zu euren Prioritäten
                      <ArrowRight />
                    </Button>
                  </div>
                  {!filters.modes.length && (
                    <p role="alert" className="text-xs text-destructive">
                      Bitte mindestens ein Verkehrsmittel auswählen.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="info-banner">
                    <Info />
                    <p>
                      <strong>Hier bewertet ihr noch keine bestimmte Schule.</strong>
                      <br />
                      Ihr legt nur fest, wie wichtig euch einzelne Punkte für euren Schulalltag
                      sind. Im nächsten Schritt gleicht der Schulomat eure Prioritäten automatisch
                      mit den Schuldaten ab.
                    </p>
                  </div>
                  <div className="mt-5 flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {reviewed} von {criteria.length} Punkten durchgesehen
                    </span>
                    <span>{weighted} Prioritäten festgelegt</span>
                  </div>
                  {criterionGroups.map((group, groupIndex) => (
                    <Section
                      key={group.title}
                      icon={groupIndex === 0 ? BookOpen : groupIndex === 1 ? Clock3 : Heart}
                      title={group.title}
                    >
                      {group.items.map(([id, label]) => {
                        const priority = priorities[id] ?? { value: 0, reviewed: false };
                        return (
                          <div
                            key={id}
                            className="priority-row"
                            data-reviewed={priority.reviewed}
                            data-level={priority.value}
                          >
                            <div className="text-[13px] font-medium">
                              {label}
                              {priority.reviewed && (
                                <span className="priority-status">
                                  <Check size={12} />
                                  Festgelegt
                                </span>
                              )}
                            </div>
                            <div>
                              <Slider
                                aria-label={label}
                                min={0}
                                max={2}
                                step={1}
                                value={[priority.value]}
                                onPointerDown={() =>
                                  updatePriorities((p) => setPriority(p, id, priority.value))
                                }
                                onValueChange={(v) =>
                                  updatePriorities((p) => setPriority(p, id, v[0] ?? 0))
                                }
                              />
                              <div className="priority-levels mt-2">
                                {["Egal", "Etwas wichtig", "Sehr wichtig"].map((level, n) => (
                                  <Button
                                    key={level}
                                    variant="ghost"
                                    aria-label={`${label}: ${level}`}
                                    aria-pressed={priority.value === n}
                                    onClick={() => updatePriorities((p) => setPriority(p, id, n))}
                                  >
                                    {level}
                                  </Button>
                                ))}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </Section>
                  ))}
                  <section className="wish-section">
                    <div className="mb-2 flex items-center gap-2 text-sky">
                      <Heart size={19} />
                      <h2 className="text-base font-bold">Und was ist DIR noch wichtig?</h2>
                    </div>
                    <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
                      Deine eigenen Wünsche – Prüfpunkte für euren Besuch vor Ort.
                    </p>
                    {wishes.map((wish, index) => (
                      <div key={index} className="mt-2 flex gap-2">
                        <input
                          className="field"
                          maxLength={100}
                          aria-label={`Kinderwunsch ${index + 1}`}
                          placeholder={
                            index === 0
                              ? "Zum Beispiel: schöner Schulhof oder Klettergerüst"
                              : "Ein weiterer Wunsch …"
                          }
                          value={wish}
                          onChange={(e) =>
                            setWishes((w) => w.map((v, i) => (i === index ? e.target.value : v)))
                          }
                        />
                        {index > 0 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Wunsch ${index + 1} entfernen`}
                            onClick={() => setWishes((w) => w.filter((_, i) => i !== index))}
                          >
                            <X />
                          </Button>
                        )}
                      </div>
                    ))}
                    {wishes.length < 3 && (
                      <Button
                        variant="link"
                        className="mt-2 px-0 text-xs"
                        onClick={() => setWishes(appendWish)}
                      >
                        <Plus />
                        Weiteren Wunsch ergänzen
                      </Button>
                    )}
                  </section>
                  <div className="form-actions">
                    <Button variant="ghost" onClick={() => move(1)}>
                      <ArrowLeft />
                      Zurück
                    </Button>
                    <Button size="lg" className="next-button" onClick={() => move(3)}>
                      Schulen vergleichen
                      <ArrowRight />
                    </Button>
                  </div>
                </>
              )}
            </div>
            <aside className="sidebar">
              <div className="side-panel">
                <img
                  className="side-image"
                  src={schoolImage.url}
                  alt="Ein heller Klassenraum mit Schultischen und Tafel"
                />
                <div className="side-content">
                  <div className="eyebrow mb-2">GEMEINSAM ENTSCHEIDEN</div>
                  <h3>
                    Ein guter Ort zum Lernen.
                    <br />
                    Und zum Wohlfühlen.
                  </h3>
                  <p>
                    Schulform, Schulweg und eigene Wünsche: Was zusammenpasst, entscheidet ihr als
                    Familie.
                  </p>
                  <div className="side-list">
                    <div>
                      <CheckCircle2 />
                      Eure Wünsche stehen im Mittelpunkt
                    </div>
                    <div>
                      <CheckCircle2 />
                      Schulen übersichtlich vergleichen
                    </div>
                    <div>
                      <CheckCircle2 />
                      Fragen für den Schulbesuch mitnehmen
                    </div>
                  </div>
                </div>
              </div>
              <div className="privacy-note">
                <ShieldCheck />
                <div>
                  <strong className="block text-foreground">Eure Daten bleiben bei euch.</strong>
                  Keine Anmeldung. Keine gespeicherte Adresse. Eure Auswahl bleibt nur während
                  dieses Besuchs erhalten.
                </div>
              </div>
              <div className="border-t border-border px-1 pt-5">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
                  <Info size={16} className="text-sky" />
                  Ein ehrlicher Anfang
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Startdaten für Bremen und{" "}
                  {catalog.filter((s) => s.state === "Niedersachsen").length} Nachbarschulen. Die
                  Wegzeiten für Bremen sind Beispiele, keine Berechnung ab eurer Adresse. Offene
                  Angaben kennzeichnen wir.
                </p>
              </div>
            </aside>
          </div>
        ) : (
          <div className="result-page step-content">
            <div className="info-banner mb-6">
              <Info />
              <p>
                <strong>Bitte die Wegzeiten prüfen.</strong> Die Bremer Zeiten stammen aus den
                bereitgestellten Beispieldaten, nicht von eurer Wohnadresse. Bei Nachbarschulen sind
                Zeiten noch offen. Angepinnte Schulen erscheinen trotzdem. Die genaue
                ÖPNV-Verbindung öffnet ihr in Google Maps.
              </p>
            </div>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <strong>{matching.length} Schulen in eurem Vergleich</strong>
                <p className="mt-1 text-xs text-muted-foreground">
                  {filters.state} {filters.neighbors ? "& Nachbar-Bundesländer" : ""} · bis{" "}
                  {filters.maxTime} Min. · {weighted} Prioritäten
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => setModal("compare")}
                disabled={!matching.length}
              >
                <ListChecks />
                Bewertungs-Tabelle zeigen & drucken
              </Button>
            </div>
            {weighted === 0 && (
              <p className="mb-5 rounded-md bg-secondary px-4 py-3 text-sm text-primary">
                Noch keine Punkte gewichtet – legt eure Prioritäten fest, um eine Übereinstimmung zu
                berechnen.
              </p>
            )}
            {matching.length === 0 ? (
              <div className="border-y border-border py-12 text-center">
                <Search size={32} className="mx-auto mb-4 text-primary" />
                <h2 className="text-xl font-bold">Noch keine passende Schule gefunden.</h2>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Für diese Auswahl fehlen passende Schuldaten oder bestätigte Wegzeiten. Erweitert
                  eure Auswahl oder ergänzt eine eigene Schule.
                </p>
                <Button className="mt-5" onClick={() => move(1)}>
                  <ArrowLeft />
                  Auswahl anpassen
                </Button>
              </div>
            ) : (
              <div className="school-grid">
                {matching.map((s) => {
                  const score = matchScore(s, priorities, ratings[s.id]);
                  const route = fastestRoute(s, filters.modes);
                  return (
                    <article key={s.id} className="school-card">
                      <div className="mb-3 flex items-start justify-between gap-3">
                        <div className="eyebrow mb-0 normal-case">
                          {s.city} · {s.type}
                        </div>
                        {filters.pinned.includes(s.id) && (
                          <span className="text-xs text-primary">
                            <MapPin size={14} className="inline" /> Angepinnt
                          </span>
                        )}
                      </div>
                      <h2>{s.name}</h2>
                      <div className="mt-4 flex items-center justify-between gap-3">
                        <div className="score">
                          {score.percent === null ? "–" : `${score.percent} %`}
                          <small>Übereinstimmung</small>
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          {score.coverage} % Datenabdeckung
                        </span>
                      </div>
                      <div className="school-facts">
                        <div>
                          <Clock3 />
                          <span>
                            {route ? (
                              <>
                                <strong>{route.minutes} Min.</strong> · {modeLabels[route.mode]}
                                <small className="block text-[11px] text-muted-foreground">
                                  {s.custom
                                    ? "Eigene Schätzung"
                                    : "Beispielzeit · nicht ab eurer Adresse"}
                                  {route.mode === "direct" ? ` · ${s.connection}` : ""}
                                </small>
                              </>
                            ) : (
                              "Wegzeit noch offen"
                            )}
                          </span>
                        </div>
                        <div>
                          <Users />
                          <span>
                            {s.students ? (
                              <>
                                ca. {s.students.toLocaleString("de-DE")} Schüler:innen · {s.size}
                              </>
                            ) : (
                              "Schüleranzahl noch nicht bestätigt"
                            )}
                          </span>
                        </div>
                      </div>
                      <div className="school-highlight">
                        <Sparkles size={14} className="mr-1 inline" />
                        {s.special}
                      </div>
                      <p className="school-description">
                        <Building2 size={14} className="mr-1 inline" />
                        {s.building}
                      </p>
                      <p className="mb-4 flex items-center gap-2 text-xs text-muted-foreground">
                        <CalendarDays size={15} />
                        Tag der offenen Tür: noch nicht bestätigt
                      </p>
                      <Button
                        asChild
                        variant="outline"
                        className="h-auto min-h-10 w-full whitespace-normal text-xs"
                        disabled={!address.trim()}
                      >
                        {address.trim() ? (
                          <a href={mapsLink(address, s)} target="_blank" rel="noopener noreferrer">
                            Genaue Bus-/Bahnverbindung ab Haustür öffnen
                            <ExternalLink />
                          </a>
                        ) : (
                          <span>Für die Verbindung zuerst eure Adresse eingeben</span>
                        )}
                      </Button>
                      <div className="mt-5 border-t border-border pt-4">
                        <h3 className="mb-2 text-sm font-semibold">Wie war euer Besuch?</h3>
                        {[...wishes.filter(Boolean), "Bauchgefühl"].map((w) => (
                          <Stars
                            key={w}
                            label={w}
                            value={ratings[s.id]?.[w] ?? 0}
                            onChange={(n) => rate(s.id, w, n)}
                          />
                        ))}
                      </div>
                      <p className="mt-4 text-[10px] leading-relaxed text-muted-foreground">
                        {s.source.startsWith("https") ? (
                          <a
                            href={s.source}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline"
                          >
                            Quelle: kommunales Schulverzeichnis
                          </a>
                        ) : (
                          s.source
                        )}{" "}
                        · Fehlende Angaben bleiben offen.
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
            <div className="form-actions">
              <Button variant="ghost" onClick={() => move(2)}>
                <ArrowLeft />
                Prioritäten anpassen
              </Button>
              <Button variant="link" onClick={() => move(1)}>
                Auswahl ändern
              </Button>
            </div>
            <section className="my-6 flex flex-wrap items-center justify-between gap-5 border-y border-border py-7">
              <div className="flex items-start gap-3">
                <Coffee className="mt-1 text-primary" size={24} />
                <div>
                  <h2 className="text-base font-bold">Hat dir der Schulomat geholfen?</h2>
                  <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
                    Unterstütze die Weiterentwicklung & Serverkosten freiwillig mit 3 € in die
                    Kaffeekasse.
                  </p>
                </div>
              </div>
              <Button variant="outline" asChild>
                <a
                  href="https://www.paypal.me/Root24r7/3"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Projekt unterstützen (3 € via PayPal)
                  <ExternalLink />
                </a>
              </Button>
            </section>
          </div>
        )}
      </main>
      <footer className="app-footer no-print">
        <div className="page-width footer-inner flex items-center justify-between">
          <span className="flex items-center gap-2">
            <GraduationCap size={16} />
            Schulomat · Eine Entscheidung, die ihr gemeinsam trefft.
          </span>
          <div className="flex items-center gap-5">
            <Button
              variant="link"
              className="h-auto p-0 text-xs text-muted-foreground"
              onClick={() => setModal("legal")}
            >
              Impressum
            </Button>
            <Button
              variant="link"
              className="h-auto p-0 text-xs text-muted-foreground"
              onClick={() => setModal("privacy")}
            >
              Datenschutz
            </Button>
          </div>
        </div>
      </footer>
      <Dialog
        open={modal !== null}
        onOpenChange={(open) => {
          if (!open) setModal(null);
        }}
      >
        <DialogContent
          className={
            modal === "compare"
              ? "no-print max-h-[90vh] max-w-[calc(100vw-32px)] overflow-auto sm:max-w-6xl"
              : "no-print max-h-[85vh] w-[calc(100%-32px)] overflow-auto rounded-lg"
          }
        >
          <DialogTitle>
            {modal === "compare"
              ? "Eure Bewertungs-Tabelle"
              : modal === "legal"
                ? "Impressum"
                : modal === "privacy"
                  ? "Datenschutz"
                  : "Über Schulomat"}
          </DialogTitle>
          <DialogDescription>
            {modal === "compare"
              ? "Eure Prioritäten und die Schulen nebeneinander."
              : modal === "legal"
                ? "Entwurf – vor der Veröffentlichung vervollständigen."
                : modal === "privacy"
                  ? "Wie wir mit euren Angaben umgehen."
                  : "Eine Orientierung für eure gemeinsame Schulwahl."}
          </DialogDescription>
          {modal === "compare" ? (
            <>
              <Comparison
                schools={matching}
                priorities={priorities}
                wishes={wishes}
                ratings={ratings}
                shareUrl={shareUrl}
              />
              <Button className="justify-self-end" onClick={() => window.print()}>
                <Printer />
                Tabelle drucken
              </Button>
            </>
          ) : modal === "legal" ? (
            <div className="space-y-4 text-sm leading-relaxed">
              <p className="rounded-md bg-warning-soft p-3 text-warning">
                Platzhalter – noch kein vollständiges Impressum.
              </p>
              <p>
                <strong>Verantwortlich:</strong>
                <br />
                [Vor- und Nachname / Organisation]
                <br />
                [Straße und Hausnummer]
                <br />
                [PLZ und Ort]
              </p>
              <p>
                <strong>Kontakt:</strong>
                <br />
                [E-Mail-Adresse]
                <br />
                [Telefon, sofern erforderlich]
              </p>
              <p>
                <strong>Verantwortlich für redaktionelle Inhalte:</strong>
                <br />
                [Name und Anschrift, sofern erforderlich]
              </p>
            </div>
          ) : modal === "privacy" ? (
            <div className="space-y-4 text-sm leading-relaxed">
              <p className="rounded-md bg-warning-soft p-3 text-warning">
                Datenschutz-Entwurf. Verantwortliche und rechtliche Angaben müssen vor
                Veröffentlichung ergänzt werden.
              </p>
              <p>
                <strong>Verantwortlich:</strong> [Name, Anschrift, Kontakt]
              </p>
              <p>
                Eure Adresse, Prioritäten und Besuchsbewertungen werden nicht in unserer Datenbank
                gespeichert. Sie bleiben im Arbeitsspeicher dieses Besuchs und gehen beim Neuladen
                verloren.
              </p>
              <p>
                Bei einer Adresssuche wird die eingegebene Adresse an OpenStreetMap Nominatim
                übermittelt. Für die Haltestellensuche werden die Koordinaten an Overpass gesendet.
                Beim Öffnen einer Route erhält Google Maps eure Adresse und den Schulnamen.
              </p>
              <p>
                Schuldaten liegen in Lovable Cloud. Technische Verbindungsdaten können beim Hosting
                verarbeitet werden. Schriftarten werden von Google Fonts geladen. Mit dem
                PayPal-Link öffnet ihr PayPal.
              </p>
              <p>
                Rechtsgrundlagen, Speicherdauer technischer Protokolle, Auftragsverarbeitung und
                eure Betroffenenrechte: [vor Veröffentlichung rechtlich prüfen und ergänzen].
              </p>
              <p>
                <a
                  className="text-primary underline"
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Adress- und Haltestellendaten © OpenStreetMap-Mitwirkende
                </a>
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-sm leading-relaxed">
              <p>
                Der Schulomat hilft Familien, weiterführende Schulen anhand ihrer eigenen Wünsche zu
                vergleichen – beim Einstieg in Klasse 5 oder bei einem späteren Schulwechsel.
              </p>
              <p>
                Der Startkatalog umfasst sechs Bremer Beispielschulen sowie kommunal gelistete
                weiterführende Schulen aus Delmenhorst, Stuhr und Lilienthal. Für andere Regionen
                könnt ihr eigene Schulen ergänzen. Ein deutschlandweit vollständiges
                Schulverzeichnis ist noch nicht vorhanden.
              </p>
              <p>
                Die Übereinstimmung gewichtet eure Prioritäten. Nicht bestätigte Angaben liefern
                keine Punkte und werden als offen gekennzeichnet; die Datenabdeckung zeigt, wie
                vollständig der Vergleich ist. Besuchs-Sterne fließen mit jeweils sechs möglichen
                Punkten ein.
              </p>
              <p>
                Die Wegzeiten sind Beispieldaten oder eigene Schätzungen. Schulprofile, Oberstufen,
                Termine und Verbindungen bitte direkt bei der Schule prüfen. Eine Übereinstimmung
                ist keine Aufnahmegarantie.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={customDialog} onOpenChange={setCustomDialog}>
        <DialogContent className="no-print w-[calc(100%-32px)] rounded-lg">
          <DialogTitle>Eigene Schule hinzufügen</DialogTitle>
          <DialogDescription>
            Ergänzt eine Schule mit eurer geschätzten Wegzeit. Sie bleibt für diesen Besuch im
            Vergleich.
          </DialogDescription>
          <div>
            <label htmlFor="customName" className="field-label">
              Name der Schule
            </label>
            <input
              id="customName"
              className="field"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="customTime" className="field-label">
              Geschätzte Wegzeit in Minuten
            </label>
            <input
              id="customTime"
              className="field"
              type="number"
              min={1}
              max={180}
              value={customTime}
              onChange={(e) => setCustomTime(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={customUpper} onCheckedChange={(v) => setCustomUpper(v === true)} />
            Eigene Oberstufe bestätigt
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={customPrivate}
              onCheckedChange={(v) => setCustomPrivate(v === true)}
            />
            Privatschule / freie Schule
          </label>
          {customError && (
            <p role="alert" className="text-xs text-destructive">
              {customError}
            </p>
          )}
          <Button onClick={addCustom}>
            <Plus />
            Schule anpinnen
          </Button>
        </DialogContent>
      </Dialog>
      {step === 3 && (
        <div className="print-only">
          <Comparison
            schools={matching}
            priorities={priorities}
            wishes={wishes}
            ratings={ratings}
            shareUrl={shareUrl}
          />
        </div>
      )}
    </>
  );
}
