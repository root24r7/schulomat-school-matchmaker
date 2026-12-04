import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Megaphone,
  Backpack,
  MessageSquareWarning,
  School as School2,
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
  Languages,
  Plus,
  X,
  Clock3,
  Users,
  Sparkles,
  Building2,
  CalendarDays,
  ExternalLink,
  Compass,
  Star,
  Printer,
  Coffee,
  CircleHelp,
  LockKeyhole,
  Leaf,
  CheckCircle2,
  ListChecks,
  LoaderCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { catalogStatesQuery, schoolNameSearchQuery, schoolsAreaQuery } from "@/lib/schulomat/queries";
import {
  searchAddress,
  reverseAddress,
  nearestStop,
  refineSchoolCoordinates,
  submitFeedback,
  type AddressResult,
} from "@/lib/schulomat/functions";
import {
  appendWish,
  criteriaFor,
  groupsFor,
  criterionInfo,
  profileCriteria,
  PROFILE_DATA_NOTE,
  PROFILE_FILTER_NOTE,
  type Level,
  defaultFilters,
  initialPriorities,
  setPriority,
  fastestRoute,
  schoolSchema,
  modeLabels,
  addExtra,
  selectSchools,
  wishSchoolMatches,
  availableStates,
  distanceKm,
  isPrimarySchool,
  shortAddressLabel,
  stateFromAddress,
  withinRadius,
  eligibleInRadius,
  toggleFavorite,
  MAX_FAVORITES,
  type School,
  type Mode,
  type Goal,
} from "@/lib/schulomat/model";
import {
  languageOptions,
  locales,
  translate,
  type Language,
  type Translator,
} from "@/lib/schulomat/i18n";
import { useRadiusSearch } from "@/hooks/use-radius-search";
import { RADIUS_OPTIONS, matchesAtRadius } from "@/lib/schulomat/radius-search";
import { Comparison } from "./Comparison";
import { FeedbackDialog } from "./FeedbackDialog";
import { DeadlineStar } from "./DeadlineStar";
import { SchoolCard } from "./SchoolCard";
import { PAYPAL_URL, paypalUrl } from "@/lib/schulomat/support";
import { dataStandLabel } from "@/lib/schulomat/data-stand";
import { PartnerDialog } from "./PartnerDialog";
import { BACKGROUND_PAUSE_MS, nearbyGeocodingCandidates, NOMINATIM_PAUSE_MS } from "@/lib/schulomat/geocoding";

const abiturOptions: { id: Goal; label: string }[] = [
  { id: "abitur", label: "Ja" },
  { id: "noAbitur", label: "Nein" },
  { id: "all", label: "Egal" },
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
  t,
}: {
  icon: typeof MapPin;
  title: string;
  optional?: boolean;
  children: ReactNode;
  t: Translator;
}) {
  return (
    <section className="form-section">
      <div className="section-heading">
        <Icon />
        <h2>{t(title)}</h2>
        {optional && <span>{t("Optional")}</span>}
      </div>
      {children}
    </section>
  );
}
function Stars({
  label,
  value,
  onChange,
  t,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  t: Translator;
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
            aria-label={`${label}: ${n} ${t(n === 1 ? "Stern" : "Sterne")}`}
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

export const DISTRICT_NOTE =
  "In vielen Städten und Bundesländern gilt für Grundschulen das Einzugsgebiet (Wohnortprinzip). Prüft vor der Anmeldung, welche Grundschule für eure Adresse zuständig ist – Ausnahmen sind meist nur mit triftigem Grund (z. B. Geschwisterkind oder Betreuung) möglich.";
export const SUPPORT_TEXT =
  "Der Schul-O-Mat erspart dir im Schnitt rund 4,5 Stunden mühsame Online-Recherche und 2 bis 3 unnötige Besichtigungstermine. Wenn dir die Übersicht geholfen hat, kannst du freiwillig 5 Euro spenden für die Kaffeekasse.";
function MissingStateCard({ state, t }: { state: string | null; t: Translator }) {
  const name = state ?? t("dein Bundesland");
  return (
    <section className="support-box no-print mt-3" role="status">
      <Coffee className="shrink-0 text-primary" size={26} />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          {t(
            "Für {state} liegen uns die vollständigen amtlichen Schuldaten aktuell noch nicht vor, da viele Landesämter dafür Gebühren erheben. Du möchtest den Schul-O-Mat für dein Bundesland freischalten? Unterstütze dieses unabhängige Eltern-Projekt gerne mit 10 € oder 20 € (mit Angabe deines Bundeslandes) – sobald die Daten finanziert sind, schalten wir {state} für alle Eltern frei!",
            { state: name },
          )}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {[10, 20].map((amount) => (
            <Button key={amount} asChild size="sm">
              <a href={paypalUrl(amount)} target="_blank" rel="noopener noreferrer">
                {t("{amount} € über PayPal senden", { amount })}
                <ExternalLink />
              </a>
            </Button>
          ))}
        </div>
      </div>
    </section>
  );
}

function SupportBox({ title, t }: { title: string; t: Translator }) {
  return (
    <section className="support-box no-print">
      <Coffee className="shrink-0 text-primary" size={26} />
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-bold">{t(title)}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t(SUPPORT_TEXT)}</p>
      </div>
      <Button asChild className="h-auto min-h-10 max-w-full whitespace-normal">
        <a href={PAYPAL_URL} target="_blank" rel="noopener noreferrer">
          {t("5 Euro spenden für die Kaffeekasse")}
          <ExternalLink />
        </a>
      </Button>
    </section>
  );
}

export function SchoolWizard() {
  const { data: stateCounts } = useSuspenseQuery(catalogStatesQuery);
  const readyStates = availableStates(stateCounts);
  const [language, setLanguage] = useState<Language>("de");
  const t: Translator = (text, values) => translate(language, text, values);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    return () => {
      document.documentElement.lang = "de";
      document.documentElement.dir = "ltr";
    };
  }, [language]);
  const [step, setStep] = useState(1);
  const [filters, setFilters] = useState(() => ({ ...defaultFilters }));
  const [priorities, updatePriorities] = useState(initialPriorities);
  const [wishes, setWishes] = useState([""]);
  const [ratings, setRatings] = useState<Record<string, Record<string, number>>>({});
  const [safeBike, setSafeBike] = useState(false);
  const [reliable, setReliable] = useState(false);
  const [careForm, setCareForm] = useState("egal");
  const [address, setAddress] = useState("");
  const [addressResult, setAddressResult] = useState<AddressResult | null>(null);
  const homePoint = addressResult ? { lat: Number(addressResult.lat), lng: Number(addressResult.lon) } : null;
  const areaQuery = useQuery(schoolsAreaQuery(homePoint));
  const catalog = useMemo(() => areaQuery.data ?? [], [areaQuery.data]);
  const homeState = addressResult ? stateFromAddress(addressResult) : null;
  const stateMissing = !!homeState && !readyStates.includes(homeState);
  const [missingInfoOpen, setMissingInfoOpen] = useState(false);
  const [wishSchools, setWishSchools] = useState<School[]>([]);
  const [addressOptions, setAddressOptions] = useState<AddressResult[]>([]);
  const [addressLoading, setAddressLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [addressError, setAddressError] = useState("");
  const [stop, setStop] = useState<{ name: string; distance: number } | null>(null);
  const [stopStatus, setStopStatus] = useState("");
  const [schoolSearch, setSchoolSearch] = useState("");
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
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
  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem("schulomat-favorites") ?? "[]");
      if (Array.isArray(stored)) {
        const ids = stored.filter((id): id is string => typeof id === "string");
        setFavoriteIds([...new Set(ids)].slice(0, MAX_FAVORITES));
      }
    } catch {
      setFavoriteIds([]);
    }
  }, []);
  const [coordinateUpdates, setCoordinateUpdates] = useState<Record<string, School>>({});
  const [coordinateStatus, setCoordinateStatus] = useState("");
  const locatedCatalog = useMemo(() => catalog.map((school) => {
    const updated = coordinateUpdates[school.id];
    return updated && updated.adresse === school.adresse ? updated : school;
  }), [catalog, coordinateUpdates]);
  useEffect(() => {
    if (!addressResult) { setCoordinateStatus(""); return; }
    const home = { lat: Number(addressResult.lat), lng: Number(addressResult.lon) };
    const pending = nearbyGeocodingCandidates(catalog, home, filters.radiusKm)
      .filter((school) => isPrimarySchool(school) === (filters.level === "primary"));
    if (!pending.length) { setCoordinateStatus(""); return; }
    let cancelled = false;
    setCoordinateStatus("Schulstandorte werden im Hintergrund geprüft …");
    void (async () => {
      try {
        for (const school of pending) {
          if (cancelled) return;
          let result;
          let retries = 0;
          do {
            if (cancelled) return;
            result = await refineSchoolCoordinates({ data: { id: school.id, home, radiusKm: filters.radiusKm } });
            if (result.status !== "busy" || cancelled) break;
            if (++retries >= 30) {
              setCoordinateStatus("Schulstandorte konnten gerade nicht geprüft werden.");
              return;
            }
            await new Promise((resolve) => setTimeout(resolve, NOMINATIM_PAUSE_MS));
          } while (!cancelled);
          if (cancelled) return;
          const updatedSchool = result?.school;
          if (updatedSchool) setCoordinateUpdates((updates) => ({ ...updates, [school.id]: updatedSchool }));
          if (result?.status === "unavailable") {
            setCoordinateStatus("Schulstandorte konnten gerade nicht geprüft werden.");
            return;
          }
          if (school !== pending[pending.length - 1]) await new Promise((resolve) => setTimeout(resolve, BACKGROUND_PAUSE_MS));
        }
        if (!cancelled) setCoordinateStatus("");
      } catch {
        if (!cancelled) setCoordinateStatus("Schulstandorte konnten gerade nicht geprüft werden.");
      }
    })();
    return () => { cancelled = true; };
  }, [addressResult, catalog, filters.radiusKm, filters.level]);
  const search = useRadiusSearch(locatedCatalog, homePoint, filters, areaQuery.isFetching);
  const liveTimes = search.times;
  const searchPending = search.pending;
  const coordinatesPending = coordinateStatus === "Schulstandorte werden im Hintergrund geprüft …";
  const resultsWorking = searchPending || coordinatesPending;
  const routeStatus = addressResult ? {
    text: searchPending ? "Passende Schulen werden bis {radius} km geprüft …" : search.failed ? "Wegzeiten konnten gerade nicht vollständig berechnet werden. Bitte später erneut versuchen." : "Wegzeiten für {count} Schulen ab eurer Adresse berechnet.",
    values: { radius: search.radius, count: Object.keys(liveTimes).length },
  } : null;
  const schools = useMemo(
    () => [
      ...locatedCatalog.map((s) => {
        const live = liveTimes[s.id];
        return { ...s, times: live ?? {} };
      }),
      ...wishSchools.filter((w) => !locatedCatalog.some((s) => s.id === w.id)),
      ...customSchools,
    ],
    [locatedCatalog, wishSchools, customSchools, liveTimes],
  );
  const matching = useMemo(() => {
    if (!homePoint || searchPending) return [];
    const catalogIds = new Set(locatedCatalog.map((row) => row.id));
    return matchesAtRadius(schools.filter((school) => catalogIds.has(school.id)), filters, homePoint, search.radius);
  }, [schools, filters, homePoint?.lat, homePoint?.lng, search.radius, searchPending, locatedCatalog]);
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [printView, setPrintView] = useState(false);
  const [printThanks, setPrintThanks] = useState(false);
  const [partnerOpen, setPartnerOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const selection = useMemo(
    () => selectSchools(matching, schools, extraIds),
    [matching, schools, extraIds],
  );
  const favoriteSchools = homePoint ? schools.filter((school) => favoriteIds.includes(school.id) && eligibleInRadius(school, filters, homePoint)) : [];
  const distances = Object.fromEntries(schools.flatMap((school) => homePoint && school.lat !== null && school.lng !== null ? [[school.id, distanceKm(homePoint, { lat: school.lat, lng: school.lng })]] : []));
  const visibleSchools = favoritesOnly ? favoriteSchools : selection.all;
  function toggleSavedSchool(id: string) {
    setFavoriteIds((current) => {
      const next = toggleFavorite(current, id);
      try {
        localStorage.setItem("schulomat-favorites", JSON.stringify(next));
      } catch {
        // Storage can be unavailable in private browsing; the session list still works.
      }
      return next;
    });
  }
  const rankOf = (id: string) => {
    const i = selection.top.findIndex((top) => top.id === id);
    return i >= 0 ? i + 1 : undefined;
  };
  function openPrint() {
    setPrintView(true);
    setPrintThanks(false);
    window.scrollTo({ top: 0 });
  }
  const levelCriteria = criteriaFor(filters.level);
  const weighted = levelCriteria.filter((c) => (priorities[c.id]?.value ?? 0) > 0).length;
  const reviewed = Object.values(priorities).filter((p) => p.reviewed).length;
  const nameSearch = useQuery(schoolNameSearchQuery(homeState, schoolSearch));
  const searchResults = wishSchoolMatches(
    nameSearch.data ?? [],
    schoolSearch,
    filters.level,
    homeState,
    [...extraIds, ...selection.top.map((m) => m.id)],
  );
  function move(next: number) {
    if (step === 1 && next > 1 && (!addressResult || !filters.modes.length)) return;
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function chooseLevel(level: Level) {
    if (level === filters.level) return;
    setFilters((f) => ({ ...f, level, pinned: [], requiredProfiles: [] }));
    updatePriorities(initialPriorities(level));
    setExtraIds([]);
    setFavoritesOnly(false);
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
    setAddressResult(null);
    if (address.trim().length < 5) {
      setAddressError("Bitte Straße, Hausnummer und Ort eingeben.");
      return;
    }
    setAddressLoading(true);
    try {
      const result = await searchAddress({ data: { query: address } });
      if (result.length === 1 && result[0]) {
        await chooseAddress(result[0]);
      } else {
        setAddressOptions(result);
        setAddressError(
          result.length
            ? "Bitte einen der gefundenen Adress-Treffer auswählen."
            : "Diese Adresse wurde nicht gefunden – bitte überprüfe Straße, Hausnummer und PLZ",
        );
      }
    } catch (error) {
      console.error(error);
      setAddressError("Die Adresssuche ist gerade nicht verfügbar.");
    } finally {
      setAddressLoading(false);
    }
  }
  function useMyLocation() {
    setAddressError("");
    setAddressResult(null);
    if (!navigator.geolocation) {
      setAddressError("Standort konnte nicht bestimmt werden. Bitte Adresse eingeben.");
      return;
    }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void (async () => {
          try {
            const result = await reverseAddress({
              data: { lat: position.coords.latitude, lon: position.coords.longitude },
            });
            if (!result) throw new Error("No complete address");
            await chooseAddress(result);
          } catch {
            setAddressError("Standort konnte nicht bestimmt werden. Bitte Adresse eingeben.");
          } finally {
            setLocationLoading(false);
          }
        })();
      },
      () => {
        setLocationLoading(false);
        setAddressError("Standort konnte nicht bestimmt werden. Bitte Adresse eingeben.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }
  async function chooseAddress(result: AddressResult) {
    setAddressResult(result);
    setAddressError("");
    setAddress(result.display_name);
    setExtraIds([]);
    const detectedState = stateFromAddress(result);
    if (detectedState) setFilters((current) => ({ ...current, state: detectedState }));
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
      schulstufe: filters.level === "primary" ? "grundschule" : "weiterfuehrend",
    });
    setCustomSchools((s) => [...s, school]);
    setExtraIds((ids) => addExtra(ids, id));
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
      ? ["AUSGANGSLAGE", "Wo sucht ihr?", "Ort, Schulart und Schulweg wählen."]
      : step === 2
        ? ["PRIORITÄTEN", "Was ist euch wichtig?", "Jeden Punkt kurz einstufen."]
        : ["ERGEBNIS", "Eure passenden Schulen", "Die nächsten Schulen ab eurer Adresse."];
  return (
    <>
      <header className="app-header no-print">
        <div className="page-width flex h-full items-center justify-between">
          <a href="/" className="brand" aria-label={t("Schul-O-Mat Startseite")}>
            <span className="brand-icon">
              <Compass size={22} />
            </span>
            Schul-O-Mat
          </a>
          <div className="flex items-center gap-2 sm:gap-4">
            <span className="header-tag flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck size={16} className="text-primary" />
              {t("Kostenlos & ohne Anmeldung")}
            </span>
            <div className="relative flex items-center">
              <Languages
                size={16}
                className="pointer-events-none absolute left-2.5 text-muted-foreground"
                aria-hidden
              />
              <select
                className="h-9 rounded-md border border-border bg-card pl-8 pr-2 text-xs font-semibold"
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                aria-label={t("Sprache wählen")}
              >
                {languageOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.short} · {option.label}
                  </option>
                ))}
              </select>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("Über Schul-O-Mat")}
              title={t("Über Schul-O-Mat")}
              onClick={() => setModal("about")}
            >
              <CircleHelp size={20} />
            </Button>
          </div>
        </div>
      </header>
      <main className="page-width">
        <nav aria-label={t("Fortschritt")} className="stepper no-print">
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
                <span className="step-label">{t(item.label)}</span>
                <span className="step-hint block">{t(item.hint)}</span>
              </span>
            </Button>
          ))}
        </nav>
        <div className="intro no-print">
          <div className="eyebrow">
            <Leaf size={14} />
            <span>
              {t("Schritt")} {step} {t("von")} 3 · {t(headings[0] ?? "")}
            </span>
          </div>
          <h1>{t(headings[1] ?? "")}</h1>
          <p>{t(headings[2] ?? "")}</p>
          <p className="data-stand">
            <CalendarDays size={14} aria-hidden />
            {t("Stand der Schuldaten: {stand}", { stand: dataStandLabel(locales[language]) })}
          </p>
        </div>
        {readyStates.length === 0 && (
          <div className="info-banner mb-5 no-print" role="status">
            <Info />
            <p>{t("Noch keine Schuldaten vorhanden.")}</p>
          </div>
        )}
        {step < 3 ? (
          <div className="workspace step-content no-print" key={step}>
            <div>
              {step === 1 ? (
                <>
                  <section className="form-section">
                    <div className="section-heading">
                      <School2 />
                      <h2>{t("Welche Schule sucht ihr?")}</h2>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {(
                        [
                          ["primary", "Grundschule", "Klasse 1–4"],
                          ["secondary", "Weiterführende Schule", "Ab Klasse 5 / Wechsel"],
                        ] as [Level, string, string][]
                      ).map(([id, name, detail]) => (
                        <Button
                          key={id}
                          variant="choice"
                          data-selected={filters.level === id}
                          aria-pressed={filters.level === id}
                          onClick={() => chooseLevel(id)}
                        >
                          {id === "primary" ? <Backpack /> : <GraduationCap />}
                          <span>
                            <strong>{t(name)}</strong>
                            <small>{t(detail)}</small>
                          </span>
                          {filters.level === id && <CheckCircle2 className="selection-check" />}
                        </Button>
                      ))}
                    </div>
                  </section>
                  <Section t={t} icon={Building2} title="Wo startet euer Schulweg?">
                    <label htmlFor="address" className="field-label">
                      {t("Eure Wohnadresse")}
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
                          placeholder={t("Straße, Hausnummer, PLZ und Ort")}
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
                        aria-label={t("Adresse prüfen")}
                        disabled={addressLoading}
                      >
                        <Search />
                        {addressLoading ? (
                          t("Prüfe …")
                        ) : (
                          <span className="hidden sm:inline">{t("Adresse prüfen")}</span>
                        )}
                      </Button>
                    </form>
                    <p className="field-note">
                      <LockKeyhole />
                      {t("Datenschutz-Garantie: Deine Adresse wird nicht gespeichert, sondern nur lokal im Browser zur Entfernungsberechnung genutzt.")}
                    </p>
                    <Button
                      type="button"
                      variant="link"
                      className="mt-2 h-auto min-h-11 px-0 text-xs"
                      disabled={locationLoading}
                      onClick={useMyLocation}
                    >
                      <MapPin />
                      {t(locationLoading ? "Standort wird ermittelt …" : "Meinen Standort verwenden")}
                    </Button>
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
                        {t(addressError)}
                      </p>
                    )}
                    {addressResult && (
                      <div className="mt-3 rounded-md bg-secondary px-3 py-2 text-xs text-primary">
                        <CheckCircle2 size={15} className="mr-1 inline" />
                        {t("Adresse erkannt")}: <strong>{shortAddressLabel(addressResult)}</strong>
                        {stop && (
                          <>
                            {" "}
                            · {t("Nächste Haltestelle")}: <strong>{stop.name}</strong> ({t("ca.")}{" "}
                            {stop.distance} {t("m Luftlinie")})
                          </>
                        )}
                      </div>
                    )}
                    {stopStatus && <p className="field-note">{t(stopStatus)}</p>}
                    {routeStatus && (
                      <p className="field-note">{t(routeStatus.text, routeStatus.values)}</p>
                    )}
                    {coordinateStatus && <p className="field-note" role="status">{t(coordinateStatus)}</p>}
                    {readyStates.length > 0 && (
                      <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
                        <Info size={14} className="mt-0.5 shrink-0" />
                        <span>
                          {t("Aktuell vollständig verfügbar für: {states} – weitere Bundesländer folgen schrittweise.", {
                            states: readyStates.join(" & "),
                          })}{" "}
                          <button type="button" className="underline" onClick={() => setMissingInfoOpen((v) => !v)}>
                            {t("Dein Bundesland fehlt noch?")}
                          </button>
                        </span>
                      </p>
                    )}
                    {(stateMissing || missingInfoOpen) && (
                      <MissingStateCard state={stateMissing ? homeState : null} t={t} />
                    )}

                  </Section>
                  {filters.level === "primary" ? (
                    <Section t={t} icon={Clock3} title="Was braucht ihr von der Grundschule?">
                      <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                        <Checkbox
                          checked={reliable}
                          onCheckedChange={(v) => {
                            setReliable(v === true);
                            if (v === true) updatePriorities((p) => setPriority(p, "care", 2));
                          }}
                        />
                        {t("Verlässliche Grundschule (feste Betreuungszeiten)")}
                      </label>
                      <label htmlFor="careForm" className="field-label mt-4">
                        {t("Betreuung am Nachmittag")}
                      </label>
                      <select
                        id="careForm"
                        className="field"
                        value={careForm}
                        onChange={(e) => {
                          setCareForm(e.target.value);
                          if (e.target.value !== "egal")
                            updatePriorities((p) => setPriority(p, "care", 2));
                        }}
                      >
                        <option value="egal">{t("Egal")}</option>
                        <option value="offen">{t("Offener Ganztag")}</option>
                        <option value="gebunden">{t("Gebundener Ganztag")}</option>
                        <option value="hort">{t("Hort")}</option>
                      </select>
                      <p className="field-note">
                        <Info />
                        {t("Grundschulen haben oft einen festen Schulbezirk. Fragt beim Schulamt nach eurer zuständigen Schule.")}
                      </p>
                      <div className="switch-row">
                        <label htmlFor="private" className="field-label mb-1">
                          {t("Privatschulen / freie Schulen einbeziehen?")}
                        </label>
                        <Switch
                          id="private"
                          checked={filters.private}
                          onCheckedChange={(v) => setFilters((f) => ({ ...f, private: v }))}
                        />
                      </div>
                    </Section>
                  ) : (
                    <Section t={t} icon={GraduationCap} title="Soll Abitur an der Schule möglich sein?">
                      <div className="grid grid-cols-3 gap-3">
                        {abiturOptions.map((goal) => (
                          <Button
                            key={goal.id}
                            variant="choice"
                            data-selected={filters.goal === goal.id}
                            aria-pressed={filters.goal === goal.id}
                            onClick={() => setFilters((f) => ({ ...f, goal: goal.id }))}
                          >
                            <span>
                              <strong>{t(goal.label)}</strong>
                            </span>
                            {filters.goal === goal.id && (
                              <CheckCircle2 className="selection-check" />
                            )}
                          </Button>
                        ))}
                      </div>
                      {filters.goal !== "all" && (
                        <p className="field-note">
                          <Info />
                          {t(
                            filters.goal === "abitur"
                              ? "Nur Schulen mit bestätigter eigener Oberstufe werden angezeigt."
                              : "Nur Schulen ohne bestätigte Abitur-Möglichkeit werden angezeigt.",
                          )}
                        </p>
                      )}
                      <div className="switch-row">
                        <div>
                          <label htmlFor="private" className="field-label mb-1">
                            {t("Privatschulen / freie Schulen einbeziehen?")}
                          </label>
                        </div>
                        <Switch
                          id="private"
                          checked={filters.private}
                          onCheckedChange={(v) => setFilters((f) => ({ ...f, private: v }))}
                        />
                      </div>
                    </Section>
                  )}
                  <Section t={t} icon={Bike} title="Wie kommt ihr zur Schule?">
                    <p className="mb-3 text-xs text-muted-foreground">
                      {t("Ihr könnt mehrere Verkehrsmittel auswählen.")}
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
                            {t(modeLabels[mode])}
                            {filters.modes.includes(mode) && <Check size={13} />}
                          </Button>
                        );
                      })}
                    </div>
                    {filters.modes.includes("bike") && (
                      <label className="mt-4 flex items-center gap-2 text-xs">
                        <Switch checked={safeBike} onCheckedChange={setSafeBike} />
                        {t("Sichere / flache Radwege bevorzugen")}
                      </label>
                    )}
                    {safeBike && (
                      <p className="field-note">
                        {t("Die Sicherheit und Steigung sind noch nicht geprüft. Bitte die Radroute vor Ort testen.")}
                      </p>
                    )}
                    <div className="mb-4 mt-6 flex items-center justify-between gap-4">
                      <label htmlFor="radius" className="text-sm font-medium">
                        {t("Umkreis um eure Adresse")}
                      </label>
                      <select
                        id="radius"
                        className="field w-auto"
                        value={filters.radiusKm}
                        onChange={(event) => {
                          setFilters((current) => ({
                            ...current,
                            radiusKm: Number(event.target.value),
                          }));
                          setExtraIds([]);
                        }}
                      >
                        {RADIUS_OPTIONS.map((radius) => (
                          <option key={radius} value={radius}>
                            {radius} km
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="mb-4 mt-6 flex items-center justify-between">
                      <label htmlFor="maxTime" className="text-sm font-medium">
                        {t("Maximale Wegzeit")}
                      </label>
                      <span className="rounded-md bg-secondary px-3 py-1.5 text-sm font-semibold text-primary">
                        {filters.maxTime} {t("Minuten")}
                      </span>
                    </div>
                    <Slider
                      id="maxTime"
                      aria-label={t("Maximale Wegzeit")}
                      value={[filters.maxTime]}
                      min={10}
                      max={45}
                      step={1}
                      onValueChange={(v) => setFilters((f) => ({ ...f, maxTime: v[0] ?? 25 }))}
                    />
                    <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                      <span>10 {t("Minuten")}</span>
                      <span>45 {t("Minuten")}</span>
                    </div>
                  </Section>
                  <div className="form-actions">
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock3 size={14} />
                      {t("Etwa 5 Minuten für eure Auswahl")}
                    </span>
                    <Button
                      className="next-button"
                      size="lg"
                      disabled={!addressResult || filters.modes.length === 0}
                      onClick={() => move(2)}
                    >
                      {t("Weiter")}
                      <ArrowRight />
                    </Button>
                  </div>
                  {!addressResult ? (
                    <p role="note" className="text-xs text-muted-foreground">
                      {t("Bitte zuerst eine echte Adresse prüfen und einen Treffer auswählen.")}
                    </p>
                  ) : !filters.modes.length ? (
                    <p role="alert" className="text-xs text-destructive">
                      {t("Bitte mindestens ein Verkehrsmittel auswählen.")}
                    </p>
                  ) : null}
                </>
              ) : (
                <>
                  <div className="info-banner">
                    <Info />
                    <p>{t("Hier bewertet ihr noch keine Schule – nur, was euch wichtig ist.")}</p>
                  </div>
                  <div className="mt-5 flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {t("{done} von {total} Punkten durchgesehen", { done: reviewed, total: levelCriteria.length })}
                    </span>
                    <span>{t("{count} Prioritäten festgelegt", { count: weighted })}</span>
                  </div>
                  {groupsFor(filters.level).map((group, groupIndex) => (
                    <Section
                      t={t}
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
                              {t(label)}
                              {criterionInfo[id] && (
                                <small className="mt-0.5 block font-normal text-muted-foreground">
                                  {t(criterionInfo[id])}
                                </small>
                              )}
                              {priority.reviewed && (
                                <span className="priority-status">
                                  <Check size={12} />
                                  {t("Festgelegt")}
                                </span>
                              )}
                            </div>
                            <div>
                              <div className="priority-levels">
                                {["Egal", "Etwas wichtig", "Sehr wichtig"].map((level, n) => (
                                  <Button
                                    key={level}
                                    variant="ghost"
                                    aria-label={`${t(label)}: ${t(level)}`}
                                    aria-pressed={priority.value === n}
                                    onClick={() => updatePriorities((p) => setPriority(p, id, n))}
                                  >
                                    {t(level)}
                                  </Button>
                                ))}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </Section>
                  ))}
                  {filters.level === "secondary" && (
                    <section className="mt-5 border-t border-border pt-5">
                      <h2 className="text-base font-bold">{t("Nur Schulen mit dokumentiertem Angebot")}</h2>
                      <p className="mt-2 text-xs text-muted-foreground">{t(PROFILE_FILTER_NOTE)}</p>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {profileCriteria.map(([id, label]) => (
                          <label key={id} className="flex min-w-0 items-start gap-2 text-sm">
                            <Checkbox className="mt-0.5 shrink-0" checked={filters.requiredProfiles.includes(id)}
                              onCheckedChange={(checked) => setFilters((f) => ({ ...f, requiredProfiles: checked === true
                                ? [...f.requiredProfiles.filter((item) => item !== id), id]
                                : f.requiredProfiles.filter((item) => item !== id) }))} />
                            <span>{t(label)}</span>
                          </label>
                        ))}
                      </div>
                      <p className="mt-3 text-xs text-muted-foreground">{t(PROFILE_DATA_NOTE)}</p>
                    </section>
                  )}
                  <section className="wish-section">
                    <div className="mb-2 flex items-center gap-2 text-sky">
                      <Heart size={19} />
                      <h2 className="text-base font-bold">{t("Wünsche eures Kindes")}</h2>
                    </div>
                    <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
                      {t("Prüfpunkte für euren Besuch vor Ort.")}
                    </p>
                    {wishes.map((wish, index) => (
                      <div key={index} className="mt-2 flex gap-2">
                        <input
                          className="field"
                          maxLength={100}
                          aria-label={t("Kinderwunsch {number}", { number: index + 1 })}
                          placeholder={t(
                            index === 0
                              ? "Zum Beispiel: schöner Schulhof oder Klettergerüst"
                              : "Ein weiterer Wunsch …",
                          )}
                          value={wish}
                          onChange={(e) =>
                            setWishes((w) => w.map((v, i) => (i === index ? e.target.value : v)))
                          }
                        />
                        {index > 0 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t("Wunsch {number} entfernen", { number: index + 1 })}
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
                        {t("Weiteren Wunsch ergänzen")}
                      </Button>
                    )}
                  </section>
                  <div className="form-actions">
                    <Button variant="ghost" onClick={() => move(1)}>
                      <ArrowLeft />
                      {t("Zurück")}
                    </Button>
                    <Button size="lg" className="next-button" onClick={() => move(3)}>
                      {t("Ergebnisse zeigen")}
                      <ArrowRight />
                    </Button>
                  </div>
                </>
              )}
            </div>
            <aside className="sidebar">
              <button type="button" className="side-panel partner-tile" onClick={() => setPartnerOpen(true)}>
                <span className="partner-badge">{t("Partner & Werbung")}</span>
                <Megaphone className="partner-icon" />
                <h3>{t("Hier könnte Ihr Angebot für Familien stehen")}</h3>
                <p>{t("Bildung, Freizeit oder Kultur in der Region – erreichen Sie Eltern genau bei der Schulwahl.")}</p>
                <span className="partner-cta">{t("Jetzt Werbeplatz anfragen")} →</span>
              </button>
              <div className="privacy-note">
                <ShieldCheck />
                <span>{t("Keine Anmeldung. Adresse wird nicht gespeichert.")}</span>
              </div>
            </aside>
          </div>
        ) : (
          <div className="result-page step-content">
            {resultsWorking && (
              <section className="search-progress no-print" role="status" aria-live="polite" aria-atomic="true">
                <div className="flex items-start gap-3">
                  <LoaderCircle className="search-spinner mt-0.5 size-7 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-bold">{t("Schulsuche läuft")}</h2>
                    <p className="mt-1 text-sm">{t("Schulen in deiner Umgebung und Wegzeiten werden geprüft – das kann einen Moment dauern. Bitte Seite offen lassen.")}</p>
                    <p className="mt-2 text-xs font-medium text-muted-foreground">
                      {areaQuery.isFetching
                        ? t("Schuldaten aus deiner Umgebung werden geladen …")
                        : searchPending
                          ? t("Passende Schulen werden bis {radius} km geprüft …", { radius: search.radius })
                          : t("Schulstandorte werden im Hintergrund geprüft …")}
                    </p>
                    {!areaQuery.isFetching && Object.keys(liveTimes).length > 0 && (
                      <p className="mt-1 text-xs font-medium text-primary">{t("Wegzeiten für {count} Schulen geprüft.", { count: Object.keys(liveTimes).length })}</p>
                    )}
                  </div>
                </div>
                <div className="search-progress-track mt-4" role="progressbar" aria-label={t("Schulsuche läuft")} />
              </section>
            )}
            {coordinateStatus && !coordinatesPending && <p className="mb-4 text-sm text-muted-foreground" role="status">{t(coordinateStatus)}</p>}
            <div className="result-tabs no-print" role="tablist" aria-label={t("Euer Schulvergleich")}>
              <Button
                variant="ghost"
                role="tab"
                aria-selected={!favoritesOnly}
                onClick={() => setFavoritesOnly(false)}
              >
                {t("Alle Schulen")}
              </Button>
              <Button
                variant="ghost"
                role="tab"
                aria-selected={favoritesOnly}
                onClick={() => setFavoritesOnly(true)}
              >
                <Heart className={favoriteIds.length ? "favorite-active" : undefined} />
                {t("Meine Merkliste ({count})", { count: favoriteIds.length })}
              </Button>
            </div>
            <div className="print-cta">
              <Button
                size="lg"
                className="h-auto min-h-12 w-full whitespace-normal sm:w-auto"
                disabled={visibleSchools.length === 0}
                onClick={openPrint}
              >
                <Printer />
                {t("Bewertungsbogen drucken / als PDF speichern")}
              </Button>
            </div>
            {addressResult && (
              <DeadlineStar address={addressResult} level={filters.level} t={t} />
            )}
            <div className="mb-5">
              <strong>
                {favoritesOnly
                  ? t("Meine Merkliste ({count})", { count: favoriteIds.length })
                  : resultsWorking ? t("Schulsuche läuft") : t("Eure Top {count}", { count: selection.top.length })}
              </strong>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("{state} · Umkreis {radius} km · bis {minutes} Min. · {count} Prioritäten", {
                  state: filters.state,
                  radius: filters.radiusKm,
                  minutes: filters.maxTime,
                  count: weighted,
                })}
              </p>
            </div>
            {filters.level === "secondary" && (
              <div className="mb-5 text-xs text-muted-foreground" role="note">
                <p>{t(PROFILE_DATA_NOTE)}</p>
                {filters.requiredProfiles.length > 0 && <p className="mt-2 font-medium">{t("Nur Schulen mit dokumentiertem Angebot")}: {profileCriteria.filter(([id]) => filters.requiredProfiles.includes(id)).map(([, label]) => t(label)).join(" · ")}</p>}
              </div>
            )}
            {!favoritesOnly && !searchPending && search.radius === filters.radiusKm && matching.length > 0 && matching.length < 3 && (
              <div className="info-banner mb-5" role="note">
                <Info />
                <p>
                  {t(
                    "Im gewählten Umkreis von {radius} km wurden {count} Schulen gefunden. Vergrößere den Radius für mehr weiterführende Schulen in der Umgebung – oder prüfe für Grundschulen deinen zuständigen Schulbezirk vor Ort.",
                    { radius: filters.radiusKm, count: matching.length },
                  )}
                </p>
              </div>
            )}
            {!favoritesOnly && areaQuery.isError && <p className="info-banner mb-5" role="alert">{t("Schuldaten konnten nicht geladen werden. Bitte später erneut versuchen.")}</p>}
            {!favoritesOnly && !searchPending && matching.length > 0 && search.radius > filters.radiusKm && (
              <div className="info-banner mb-5" role="note"><Info /><p>{t("Keine passende Schule innerhalb von {selected} km: Die Suche wurde auf {expanded} km erweitert. Diese Treffer liegen außerhalb eures gewählten Umkreises.", { selected: filters.radiusKm, expanded: search.radius })}</p></div>
            )}
            {!favoritesOnly && !searchPending && search.failed && <p className="info-banner mb-5" role="status">{t("Wegzeiten konnten gerade nicht vollständig berechnet werden. Bitte später erneut versuchen.")}</p>}
            {filters.level === "primary" && (
              <div className="info-banner mb-5" role="note">
                <Info />
                <p>
                  <strong>{t("Hinweis zum Schulbezirk:")}</strong> {t(DISTRICT_NOTE)}
                </p>
              </div>
            )}
            {!favoritesOnly && weighted === 0 && (
              <p className="mb-5 rounded-md bg-secondary px-4 py-3 text-sm text-primary">
                {t("Tipp: Legt Prioritäten fest, dann passt die Reihenfolge besser.")}
              </p>
            )}
            {visibleSchools.length === 0 && !resultsWorking && !areaQuery.isError && (
              <div className="mb-6 border-y border-border py-10 text-center">
                {favoritesOnly ? <Heart size={32} className="mx-auto mb-3 text-primary" /> : <Search size={32} className="mx-auto mb-3 text-primary" />}
                <h2 className="text-lg font-bold">
                  {favoritesOnly
                    ? t(favoriteIds.length ? "Keine gemerkte Schule im gewählten Umkreis." : "Meine Merkliste ist noch leer.")
                    : t(search.failed ? "Keine passende Schule mit verfügbaren Wegzeiten gefunden." : "Auch bis 45 km wurde keine passende Schule gefunden.")}
                </h2>
                <Button className="mt-4" onClick={() => (favoritesOnly ? setFavoritesOnly(false) : move(1))}>
                  <ArrowLeft />
                  {t(favoritesOnly ? "Alle Schulen" : "Auswahl anpassen")}
                </Button>
              </div>
            )}
            <div className="school-grid">
              {visibleSchools.map((s) => (
                <SchoolCard
                  key={s.id}
                  school={s}
                  distance={distances[s.id]}
                  selectedRadius={filters.radiusKm}
                  extra={!favoritesOnly && !selection.top.some((top) => top.id === s.id)}
                  rank={favoritesOnly ? undefined : rankOf(s.id)}
                  priorities={priorities}
                  modes={filters.modes}
                  address={address}
                  live={!!liveTimes[s.id]}
                  favorite={favoriteIds.includes(s.id)}
                  favoriteDisabled={favoriteIds.length >= MAX_FAVORITES}
                  onToggleFavorite={() => toggleSavedSchool(s.id)}
                  t={t}
                  locale={locales[language]}
                  onRemove={() => setExtraIds((ids) => ids.filter((i) => i !== s.id))}
                />
              ))}
            </div>
            <div className="mb-4 flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => setFeedbackOpen(true)}>
                <MessageSquareWarning />
                {t("Fehler / Termin melden")}
              </Button>
            </div>
            {addressResult && (
              <DeadlineStar address={addressResult} level={filters.level} t={t} linkOnly />
            )}
            {visibleSchools.length > 0 && <SupportBox t={t} title="Hat dir der Schul-O-Mat geholfen?" />}
            {!favoritesOnly && (
              <section className="extra-picker">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="extraSearch" className="field-label mb-0">
                    {t("Eigene Wunschschule hinzufügen (aus allen Schulen im Bundesland)")}
                  </label>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {t("{count} von 3 gewählt", { count: extraIds.length })}
                  </span>
                </div>
                <div className="relative mt-2">
                  <Search size={17} className="absolute left-3 top-3.5 text-muted-foreground" />
                  <input
                    id="extraSearch"
                    className="field pl-10"
                    placeholder={t(extraIds.length >= 3 ? "Maximum erreicht" : "Schulname eingeben …")}
                    disabled={extraIds.length >= 3}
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
                        className="h-auto min-h-11 w-full justify-between whitespace-normal py-3 text-left text-sm"
                        onClick={() => {
                          setWishSchools((list) => (list.some((w) => w.id === s.id) ? list : [...list, s]));
                          setExtraIds((ids) => addExtra(ids, s.id));
                          setSchoolSearch("");
                        }}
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
                  <p className="field-note">{t("Keine Schule gefunden.")}</p>
                )}
                {extraIds.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {extraIds.map((id) => {
                      const school = schools.find((s) => s.id === id);
                      return school ? (
                        <span key={id} className="extra-chip">
                          {school.name}
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`${school.name} ${t("entfernen")}`}
                            onClick={() => setExtraIds((ids) => ids.filter((i) => i !== id))}
                          >
                            <X />
                          </Button>
                        </span>
                      ) : null;
                    })}
                  </div>
                )}
              </section>
            )}
            <div className="form-actions">
              <Button variant="ghost" onClick={() => move(2)}>
                <ArrowLeft />
                Zurück
              </Button>
              <Button
                size="lg"
                className="next-button"
                disabled={visibleSchools.length === 0}
                onClick={openPrint}
              >
                <Printer />
                {t("Printversion")}
              </Button>
            </div>
          </div>
        )}
      </main>
      <footer className="app-footer no-print">
        <div className="page-width footer-inner flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Compass size={16} />
            {t("Schul-O-Mat · Gemeinsam entscheiden.")}
          </span>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href={PAYPAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-muted-foreground hover:underline"
            >
              {t("5 € spenden für die Kaffeekasse")}
            </a>
            <Button
              variant="link"
              className="h-auto p-0 text-xs text-muted-foreground"
              onClick={() => setFeedbackOpen(true)}
            >
              Fehler / Termin melden
            </Button>
            <Link to="/schuldaten" className="text-xs text-muted-foreground hover:underline">
              {t("Schuldaten verwalten")}
            </Link>
            <Button
              variant="link"
              className="h-auto p-0 text-xs text-muted-foreground"
              onClick={() => setModal("legal")}
            >
              {t("Impressum")}
            </Button>
            <Button
              variant="link"
              className="h-auto p-0 text-xs text-muted-foreground"
              onClick={() => setModal("privacy")}
            >
              {t("Datenschutz")}
            </Button>
          </div>
        </div>
        <p className="page-width pb-4 text-center text-xs text-muted-foreground">
          {t("© 2026 Schul-O-Mat · Ein unabhängiges Elternprojekt")}
        </p>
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
            {t(
              modal === "compare"
                ? "Eure Bewertungs-Tabelle"
                : modal === "legal"
                  ? "Impressum"
                  : modal === "privacy"
                    ? "Datenschutz"
                    : "Über Schul-O-Mat",
            )}
          </DialogTitle>
          <DialogDescription>
            {t(
              modal === "compare"
                ? "Eure Prioritäten und die Schulen nebeneinander."
                : modal === "legal"
                  ? "Angaben gemäß § 5 DDG."
                  : modal === "privacy"
                    ? "Wie wir mit euren Angaben umgehen."
                    : "Eine Orientierung für eure gemeinsame Schulwahl.",
            )}
          </DialogDescription>
          {modal === "compare" ? null : modal === "legal" ? (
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
                {t("Adresse, Filter, Prioritäten und Bewertungen werden nur lokal in eurem Browser verarbeitet und nicht auf einem eigenen Server gespeichert. Beim Neuladen sind sie weg. Nur die Schul-IDs eurer Merkliste (maximal 4) bleiben lokal im Browser gespeichert; sie enthalten keine Adresse oder Bewertung.")}
              </p>
              <p>
                <strong>{t("2. Adresssuche und Wegzeiten.")}</strong>{" "}
                {t("Eure Start-Adresse wird an OpenStreetMap (Nominatim) gesendet und in Koordinaten umgewandelt. Für Fuß- und Radwege gehen die Koordinaten an den OpenStreetMap-Routingdienst (OSRM), für Bus und Bahn an den bundesweiten Fahrplandienst Transitous (mit Daten der deutschen Verkehrsverbünde/DELFI), für die nächste Haltestelle an Overpass. Wir speichern eure Adresse dabei nicht dauerhaft auf eigenen Servern.")}
                {" "}{t("Öffentliche Schuladressen werden bei Bedarf über OpenStreetMap geprüft; nur die Schulkoordinaten und ihr Prüfstatus werden dauerhaft gespeichert.")}
              </p>
              <p>
                <strong>{t("3. Externe Links.")}</strong>{" "}
                {t("Beim Klick auf Schul-Websites, Google-Maps-Routen oder „5 Euro spenden für die Kaffeekasse“ über PayPal (paypal.me/Root24r7/5) gelten die Datenschutzbestimmungen des jeweiligen Anbieters.")}
              </p>
              <p>
                <strong>{t("4. Meldungen.")}</strong>{" "}
                {t("Wenn ihr „Fehler / Termin melden“ nutzt, wird eure Nachricht (max. 300 Zeichen) gespeichert und öffnet sich in eurem E-Mail-Programm. Schreibt bitte keine persönlichen Daten hinein.")}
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
                  {t("Adress- und Haltestellendaten © OpenStreetMap-Mitwirkende")}
                </a>
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-sm leading-relaxed">
              <p>
                {t("Der Schul-O-Mat hilft Familien, weiterführende Schulen anhand ihrer eigenen Wünsche zu vergleichen – beim Einstieg in Klasse 5 oder bei einem späteren Schulwechsel.")}
              </p>
              <p>
                {t("Der Schulkatalog enthält ausschließlich die über die Schuldaten-Verwaltung importierten CSV-Daten.")}
              </p>
              <p>
                {t("Die Übereinstimmung gewichtet eure Prioritäten nur anhand vorhandener Angaben. Fehlende Angaben senken die Bewertung nicht; die Datenabdeckung zeigt die Vollständigkeit. Besuchs-Sterne fließen mit jeweils sechs möglichen Punkten ein.")}
              </p>
              <p>
                {t("Schulprofile, Oberstufen, Termine und Verbindungen bitte direkt bei der Schule prüfen. Eine Übereinstimmung ist keine Aufnahmegarantie.")}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={customDialog} onOpenChange={setCustomDialog}>
        <DialogContent className="no-print w-[calc(100%-32px)] rounded-lg">
          <DialogTitle>{t("Eigene Schule hinzufügen")}</DialogTitle>
          <DialogDescription>
            {t("Ergänzt eine Schule mit eurer geschätzten Wegzeit. Sie bleibt für diesen Besuch im Vergleich.")}
          </DialogDescription>
          <div>
            <label htmlFor="customName" className="field-label">
              {t("Name der Schule")}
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
              {t("Geschätzte Wegzeit in Minuten")}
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
            {t("Eigene Oberstufe bestätigt")}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={customPrivate}
              onCheckedChange={(v) => setCustomPrivate(v === true)}
            />
            {t("Privatschule / freie Schule")}
          </label>
          {customError && (
            <p role="alert" className="text-xs text-destructive">
              {t(customError)}
            </p>
          )}
          <Button onClick={addCustom}>
            <Plus />
            {t("Schule hinzufügen")}
          </Button>
        </DialogContent>
      </Dialog>
      <PartnerDialog open={partnerOpen} onOpenChange={setPartnerOpen} t={t} />
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} schools={catalog} t={t} />
      {printView && (
        <div className="print-view">
          <div className="print-toolbar no-print">
            <Button variant="ghost" onClick={() => setPrintView(false)}>
              <ArrowLeft />
              Zurück
            </Button>
            <Button
              size="lg"
              onClick={() => {
                setPrintThanks(true);
                setTimeout(() => window.print(), 50);
              }}
            >
              <Printer />
              {t("Jetzt drucken / als PDF speichern")}
            </Button>
          </div>
          {printThanks && (
            <div className="page-width mb-4">
              <SupportBox t={t} title="Danke fürs Nutzen!" />
            </div>
          )}
            <Comparison
            level={filters.level}
            distances={distances}
            selectedRadius={filters.radiusKm}
            schools={visibleSchools}
            ranks={favoritesOnly ? {} : Object.fromEntries(selection.top.map((s, i) => [s.id, i + 1]))}
            favoritesOnly={favoritesOnly}
            priorities={priorities}
            wishes={wishes}
            t={t}
            locale={locales[language]}
          />
        </div>
      )}
    </>
  );
}
