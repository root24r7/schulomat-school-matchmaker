import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useBlocker, useSearch } from "@tanstack/react-router";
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
  BookOpen,
  Plus,
  X,
  Clock3,
  Building2,
  CalendarDays,
  ExternalLink,
  Compass,
  Printer,
  Coffee,
  CircleHelp,
  LockKeyhole,
  Leaf,
  CheckCircle2,
  LoaderCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { isPrivateSchool } from "@/lib/schulomat/private-schools";
import { preferredProfileOptions } from "@/lib/schulomat/preferred-profiles";
import { catalogStatesQuery, confirmedPopularSchoolsQuery, criterionAvailabilityQuery, schoolNameSearchQuery, schoolsAreaQuery } from "@/lib/schulomat/queries";
import { availableCriterionIds, plannedCriteria, pruneUnavailablePriorities } from "@/lib/schulomat/criterion-availability";
import {
  searchAddress,
  refineSchoolCoordinates,
  type AddressResult,
} from "@/lib/schulomat/functions";
import {
  appendWish,
  selectedCriterionIds,
  toggleCriterion,
  type Level,
  defaultFilters,
  initialPriorities,
  addExtra,
  selectSchools,
  fullDayCriterionId,
  isFullDaySchool,
  passesFullDay,
  wantsFullDayOnly,
  wishSchoolMatches,
  availableStates,
  searchStates,
  distanceKm,
  isPrimarySchool,
  shortAddressLabel,
  isVerifiedGermanAddress,
  locationInputHint,
  locationQuerySchema,
  LOCATION_CENTER_NOTE,
  sameDistrict,
  stateFromAddress,
  toggleFavorite,
  MAX_FAVORITES,
  DISTANCE_NOTE,
  type School,
} from "@/lib/schulomat/model";
import {
  locales,
  translate,
  type Language,
  type Translator,
} from "@/lib/schulomat/i18n";
import { useRadiusSearch } from "@/hooks/use-radius-search";
import { RADIUS_OPTIONS, matchesAtRadius } from "@/lib/schulomat/radius-search";
import { Comparison } from "./Comparison";
import { FeedbackDialog } from "./FeedbackDialog";
import { LanguagePicker } from "./LanguagePicker";
import { CriteriaPicker, CriterionTile } from "./CriteriaPicker";
import { SchoolMapSection, EXTRA_LIMIT_HINT } from "./SchoolMapSection";
import { WizardInfoDialog, type WizardInfo } from "./WizardInfoDialog";
import { FeedbackActions } from "./FeedbackActions";
import { DeadlineStar } from "./DeadlineStar";
import { SchoolCard } from "./SchoolCard";
import { PAYPAL_URL, paypalUrl, SUPPORT_MESSAGE } from "@/lib/schulomat/support";
import { dataStandLabel } from "@/lib/schulomat/data-stand";
import { PartnerDialog } from "./PartnerDialog";
import { BACKGROUND_PAUSE_MS, nearbyGeocodingCandidates, NOMINATIM_PAUSE_MS } from "@/lib/schulomat/geocoding";
import { isPublicCatalogState, publicCatalogRows, PUBLIC_CATALOG_NOTICE } from "@/lib/schulomat/public-catalog";

// Keep the partner experience available for a later release without displaying its UI now.
const SHOW_PARTNER_REQUESTS = false;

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
export const DISTRICT_NOTE = "Grundschulen haben oft einen Schulbezirk. Prüft beim Schulamt, welche Schule zuständig ist.";
export const SUPPORT_TEXT = SUPPORT_MESSAGE;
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
          {t("5 € für die Kaffeekasse senden")}
          <ExternalLink />
        </a>
      </Button>
    </section>
  );
}

export function SchoolWizard() {
  const { ort } = useSearch({ from: "/" });
  const { data: stateCounts } = useSuspenseQuery(catalogStatesQuery);
  const { data: criterionAvailability } = useSuspenseQuery(criterionAvailabilityQuery);
  const readyStates = availableStates(publicCatalogRows(stateCounts));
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
  const [address, setAddress] = useState(ort ?? "");
  const [childName, setChildName] = useState("");
  const [addressResult, setAddressResult] = useState<AddressResult | null>(null);
  const homePoint = addressResult ? { lat: Number(addressResult.lat), lng: Number(addressResult.lon) } : null;
  const approximateLocation = Boolean(addressResult && !isVerifiedGermanAddress(addressResult));
  const homeState = addressResult ? stateFromAddress(addressResult) : null;
  const releasedHome = isPublicCatalogState(homeState);
  const areaQuery = useQuery(schoolsAreaQuery(releasedHome ? homePoint : null));
  const catalog = useMemo(() => publicCatalogRows(areaQuery.data ?? []), [areaQuery.data]);
  const availableCriteria = useMemo(() => availableCriterionIds(criterionAvailability, releasedHome && homeState ? searchStates(homeState, filters.neighbors) : [], filters.level), [criterionAvailability, homeState, filters.level, filters.neighbors, releasedHome]);
  const effectivePriorities = useMemo(() => pruneUnavailablePriorities(priorities, availableCriteria), [priorities, availableCriteria]);
  useEffect(() => {
    if (homeState) updatePriorities(current => pruneUnavailablePriorities(current, availableCriteria));
  }, [homeState, availableCriteria]);
  const stateMissing = !!homeState && !readyStates.includes(homeState);
  const [wishSchools, setWishSchools] = useState<School[]>([]);
  const [addressOptions, setAddressOptions] = useState<AddressResult[]>([]);
  const [addressLoading, setAddressLoading] = useState(false);
  const [addressError, setAddressError] = useState("");
  const [schoolSearch, setSchoolSearch] = useState("");
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [modal, setModal] = useState<WizardInfo | null>(null);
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
  const fullDayOnly = wantsFullDayOnly(effectivePriorities, filters.level);
  const searchFilters = useMemo(() => ({ ...filters, neighbors: false, fullDayOnly, preferredCriteria: selectedCriterionIds(effectivePriorities, filters.level) }), [filters, effectivePriorities, fullDayOnly]);
  const search = useRadiusSearch(locatedCatalog, homePoint, searchFilters, areaQuery.isFetching);
  const searchPending = search.pending;
  const coordinatesPending = coordinateStatus === "Schulstandorte werden im Hintergrund geprüft …";
  const resultsWorking = searchPending || coordinatesPending;
  const schools = useMemo(() => publicCatalogRows([
    ...locatedCatalog,
    ...wishSchools.filter((school) => !locatedCatalog.some((row) => row.id === school.id)),
  ]), [locatedCatalog, wishSchools]);
  const matching = search.matches;
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [deselectedTopIds, setDeselectedTopIds] = useState<string[]>([]);
  const [printView, setPrintView] = useState(false);
  const [printThanks, setPrintThanks] = useState(false);
  const [partnerOpen, setPartnerOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [missingSchoolOpen, setMissingSchoolOpen] = useState(false);
  const hasUnsavedInput = Boolean(childName.trim() || address.trim() || step > 1 || wishes.some((wish) => wish.trim()) ||
    filters.level !== defaultFilters.level || filters.private || filters.goal !== "all" || filters.radiusKm !== defaultFilters.radiusKm);
  useBlocker({
    shouldBlockFn: () => hasUnsavedInput && !window.confirm(t("Seite verlassen? Nicht gespeicherte Eingaben gehen verloren.")),
    enableBeforeUnload: hasUnsavedInput,
  });
  const selection = useMemo(
    () => selectSchools(matching, schools.filter((school) => school.state === filters.state && passesFullDay(school, fullDayOnly)), extraIds, filters.private, deselectedTopIds),
    [matching, schools, extraIds, filters.private, filters.state, deselectedTopIds, fullDayOnly],
  );
  const mapOthers = useMemo(() => matching.filter((school) => ![...selection.top, ...selection.extras].some((chosen) => chosen.id === school.id)), [matching, selection]);
  /** A deselected recommendation simply returns; any other school takes one of the extra places. */
  function addExtraSchool(school: School) {
    if (deselectedTopIds.includes(school.id)) {
      window.__lovableEvents?.track?.("project.school_added_to_comparison", { kind: "recommendation" });
      return setDeselectedTopIds((ids) => ids.filter((id) => id !== school.id));
    }
    setWishSchools((list) => (list.some((wish) => wish.id === school.id) ? list : [...list, school]));
    const nextExtraIds = addExtra(extraIds, school.id);
    if (nextExtraIds === extraIds) return;
    setExtraIds(nextExtraIds);
    window.__lovableEvents?.track?.("project.school_added_to_comparison", { kind: "extra" });
  }
  function removeFromComparison(school: School) {
    const recommended = selection.top.some((top) => top.id === school.id);
    if (recommended) setDeselectedTopIds((ids) => [...ids, school.id]);
    else setExtraIds((ids) => ids.filter((id) => id !== school.id));
    window.__lovableEvents?.track?.("project.school_removed_from_comparison", { kind: recommended ? "recommendation" : "extra" });
  }
  function resetSelection() {
    setExtraIds([]);
    setDeselectedTopIds([]);
  }
  const favoriteSchools = homePoint ? matchesAtRadius(schools.filter((school) => favoriteIds.includes(school.id)), searchFilters, homePoint, filters.radiusKm) : [];
  const distances = Object.fromEntries(schools.flatMap((school) => homePoint && school.lat !== null && school.lng !== null ? [[school.id, distanceKm(homePoint, { lat: school.lat, lng: school.lng })]] : []));
  const visibleSchools = favoritesOnly ? favoriteSchools : selection.all;
  const { data: popularSchoolIds = [] } = useQuery(confirmedPopularSchoolsQuery(visibleSchools.map((school) => school.id)));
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
  /** Extras that no longer pass the hard all-day wish free their place again. */
  function toggleWish(id: string, enabled: boolean) {
    updatePriorities((p) => toggleCriterion(p, id, enabled));
    if (enabled && id === fullDayCriterionId(filters.level)) {
      setExtraIds((ids) => ids.filter((extraId) => { const school = schools.find((row) => row.id === extraId); return !!school && isFullDaySchool(school); }));
    }
  }
  function updatePrivateSchools(enabled: boolean) {
    setFilters((current) => ({ ...current, private: enabled }));
    if (!enabled) setExtraIds((ids) => ids.filter((id) => !isPrivateSchool(schools.find((school) => school.id === id) ?? {})));
  }
  const privateTile = (
    <CriterionTile selected={filters.private} onToggle={() => updatePrivateSchools(!filters.private)}>
      <strong>{t("Privatschulen mit einbeziehen")}</strong>
    </CriterionTile>
  );
  const planned = plannedCriteria(availableCriteria, filters.level);
  function openPrint() {
    setPrintView(true);
    setPrintThanks(false);
    window.__lovableEvents?.track?.("project.print_view_opened", { schools: visibleSchools.length });
    window.scrollTo({ top: 0 });
  }
  const selectedWishCount = selectedCriterionIds(effectivePriorities, filters.level).length;
  const nameSearch = useQuery(schoolNameSearchQuery(releasedHome ? homeState : null, schoolSearch));
  const searchResults = wishSchoolMatches(
    publicCatalogRows(nameSearch.data ?? []).filter((school) => passesFullDay(school, fullDayOnly)),
    schoolSearch,
    filters.level,
    homeState,
    selection.all.map((m) => m.id),
    8,
    filters.private,
  );
  function move(next: number) {
    if (next > 1 && (!addressResult || !releasedHome)) {
      setAddressError(addressResult ? "Für diesen Ort ist die Schulsuche zurzeit nicht freigeschaltet. Bitte wähle Bremen oder Bremerhaven." : locationInputHint(address));
      document.getElementById("address")?.focus();
      return;
    }
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function chooseLevel(level: Level) {
    if (level === filters.level) return;
    setFilters((f) => ({ ...f, level, goal: "all", pinned: [], requiredProfiles: [], preferredProfiles: [] }));
    updatePriorities(initialPriorities(level));
    resetSelection();
    setFavoritesOnly(false);
  }
  async function findAddress() {
    setAddressError("");
    setAddressOptions([]);
    setAddressResult(null);
    if (!locationQuerySchema.safeParse({ query: address }).success) {
      setAddressError(address.trim() ? "Bitte mindestens zwei Zeichen eingeben." : locationInputHint(address));
      return;
    }
    setAddressLoading(true);
    // Only the fact that a search started is counted, never the entered text.
    window.__lovableEvents?.track?.("project.address_search_started");
    try {
      const result = await searchAddress({ data: { query: address } });
      if (result.length === 1 && result[0]) {
        await chooseAddress(result[0]);
      } else {
        setAddressOptions(result);
        setAddressError(
          result.length
            ? "Bitte einen gefundenen Ort auswählen."
            : "Nichts gefunden. Bitte Adresse, Ort oder PLZ prüfen.",
        );
      }
    } catch (error) {
      console.error(error);
      setAddressError("Die Adresssuche ist gerade nicht verfügbar.");
    } finally {
      setAddressLoading(false);
    }
  }
  async function chooseAddress(result: AddressResult) {
    setAddressResult(result);
    setAddressError("");
    setAddress(result.display_name);
    resetSelection();
    const detectedState = stateFromAddress(result);
    if (!isPublicCatalogState(detectedState)) setAddressError("Für diesen Ort ist die Schulsuche zurzeit nicht freigeschaltet. Bitte wähle Bremen oder Bremerhaven.");
    setFilters((current) => ({ ...current, state: detectedState ?? "", neighbors: false }));
    setAddressOptions([]);
  }
  const headings =
    step === 1
      ? ["AUSGANGSLAGE", "Wo sucht ihr?", "Schulart und Umkreis wählen."]
      : step === 2
        ? ["PRIORITÄTEN", "Was ist euch wichtig?", "Wählt aus, was euch wichtig ist."]
        : ["ERGEBNIS", "Eure passenden Schulen", "Die nächsten Schulen ab eurem Startpunkt."];
  return (
    <>
      <header className="app-header no-print">
        <div className="page-width grid h-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:justify-between">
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
        <LanguagePicker language={language} onChange={setLanguage} t={t} />
        <nav aria-label={t("Fortschritt")} className="stepper no-print">
          {[
            { n: 1, label: "Eure Ausgangslage", hint: "Ort & Schulart", icon: MapPin },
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
          <p className="data-stand font-semibold"><Info size={14} aria-hidden />{t(PUBLIC_CATALOG_NOTICE)}</p>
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
          <div className={`workspace step-content no-print${SHOW_PARTNER_REQUESTS ? "" : " workspace--single"}`} key={step}>
            <div>
              {step === 1 ? (
                <>
                  <section className="form-section">
                    <label htmlFor="child-name" className="field-label">{t("Name des Kindes (optional)")}</label>
                    <input id="child-name" className="field" autoComplete="off" maxLength={80} value={childName} onChange={(e) => setChildName(e.target.value)} />
                  </section>
                  <Section t={t} icon={Building2} title="Wo startet euer Schulweg?">
                    <label htmlFor="address" className="field-label">
                      {t("Adresse, Ort oder PLZ")}
                    </label>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void findAddress();
                      }}
                      className="flex flex-col gap-2 sm:flex-row"
                    >
                      <div className="relative min-w-0 flex-1">
                        <MapPin
                          size={17}
                          className="absolute left-3 top-3.5 text-muted-foreground"
                        />
                        <input
                          id="address"
                          className="field pl-10"
                          placeholder={t("Adresse, Ort oder PLZ")}
                          autoComplete="off"
                          maxLength={250}
                          aria-invalid={Boolean(addressError)}
                          aria-describedby="address-status"
                          onBlur={() => { if (!addressResult && !addressLoading) setAddressError(locationInputHint(address)); }}
                          value={address}
                          onChange={(e) => {
                            setAddress(e.target.value);
                            setAddressResult(null);
                            setAddressError(locationInputHint(e.target.value));
                          }}
                        />
                      </div>
                      <Button
                        type="submit"
                        className="h-12 px-5 text-base font-semibold shadow-sm"
                        disabled={addressLoading}
                      >
                        {addressLoading ? <LoaderCircle className="search-spinner" /> : <Search />}
                        {t(addressLoading ? "Prüfe …" : "Adresse suchen")}
                      </Button>
                    </form>
                    {(addressLoading || (step === 1 && resultsWorking)) && <div role="status" className="search-progress mt-3">
                      <div className="flex items-center gap-2"><LoaderCircle className="search-spinner size-5 shrink-0" /><span>{t(addressLoading ? "Adresse wird geprüft …" : "Schulsuche läuft")}</span></div>
                      <div className="search-progress-track mt-2" />
                    </div>}
                    <p className="field-note">
                      <LockKeyhole />
                      {t("Deine Adresse wird nicht gespeichert.")}
                    </p>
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
                      <p id="address-status" role="alert" className="warning-notice mt-2">
                        <Info className="size-4 shrink-0" aria-hidden="true" />
                        {t(addressError)}
                      </p>
                    )}
                    {addressResult && (
                      <div className="mt-3 rounded-md bg-secondary px-3 py-2 text-xs text-primary">
                        <CheckCircle2 size={15} className="mr-1 inline" />
                        {t("Startpunkt bestätigt")}: <strong>{shortAddressLabel(addressResult)}</strong>
                      </div>
                    )}
                    {approximateLocation && <p className="field-note" role="note"><Info />{t(LOCATION_CENTER_NOTE)}</p>}
                    {coordinateStatus && <p className="field-note" role="status">{t(coordinateStatus)}</p>}
                    {stateMissing && releasedHome && (
                      <MissingStateCard state={homeState} t={t} />
                    )}

                  </Section>
                  {/* Level names carry no class numbers: which classes a level covers differs by state and lives in the school data (schulstufe). */}
                  <Section t={t} icon={School2} title="Welche Schule sucht ihr?">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {(
                        [
                          ["primary", "Grundschule"],
                          ["secondary", "Weiterführende Schule"],
                        ] as [Level, string][]
                      ).map(([id, name]) => (
                        <Button
                          key={id}
                          variant="choice"
                          data-selected={filters.level === id}
                          aria-pressed={filters.level === id}
                          onClick={() => chooseLevel(id)}
                        >
                          {id === "primary" ? <Backpack /> : <GraduationCap />}
                          <strong>{t(name)}</strong>
                          {filters.level === id && <CheckCircle2 className="selection-check" />}
                        </Button>
                      ))}
                    </div>
                  </Section>
                  {filters.level === "primary" ? (
                    <Section t={t} icon={Backpack} title="Grundschule">
                      <p className="field-note"><Info />{t("Prüft beim Schulamt, welche Grundschule zuständig ist.")}</p>
                      <div className="mt-4">{privateTile}</div>
                    </Section>
                  ) : (
                    <Section t={t} icon={GraduationCap} title="Schulabschluss">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <CriterionTile selected={filters.goal === "abitur"}
                          onToggle={() => setFilters((f) => ({ ...f, goal: f.goal === "abitur" ? "all" : "abitur" }))}>
                          <strong>{t("Nur Schulen mit Abitur")}</strong>
                        </CriterionTile>
                        {privateTile}
                      </div>
                    </Section>
                  )}
                  <Section t={t} icon={MapPin} title="Entfernung">
                    <div role="group" aria-label={t("Umkreis um eure Adresse")} className="grid grid-cols-4 gap-2">
                      {RADIUS_OPTIONS.map((radius) => <Button key={radius} variant={filters.radiusKm === radius ? "default" : "outline"}
                        className="h-12 min-w-0 px-1 text-sm" aria-pressed={filters.radiusKm === radius}
                        onClick={() => { setFilters((current) => ({ ...current, radiusKm: radius })); resetSelection(); }}>
                        {radius} km
                      </Button>)}
                    </div>
                    <p className="field-note">{t(DISTANCE_NOTE)}</p>
                  </Section>
                  <div className="form-actions">
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock3 size={14} />
                      {t("In nur 2 Minuten zu deinem Ergebnis")}
                    </span>
                    <Button
                      className="next-button"
                      size="lg"
                      disabled={Boolean(addressResult && !releasedHome)}
                      onClick={() => move(2)}
                    >
                      {t("Weiter")}
                      <ArrowRight />
                    </Button>
                  </div>
                  {!addressResult ? (
                    <p role="note" className="text-xs text-muted-foreground">
                      {t("Bitte zuerst die Adresse bestätigen.")}
                    </p>
                  ) : null}
                </>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground">{t("{count} Prioritäten festgelegt", { count: selectedWishCount })}</p>
                  <CriteriaPicker
                    level={filters.level}
                    available={availableCriteria}
                    priorities={effectivePriorities}
                    onToggle={toggleWish}
                    renderGroup={(title, index, children) => (
                      <Section t={t} key={title} icon={index === 0 ? Clock3 : index === 1 ? BookOpen : Heart} title={title}>{children}</Section>
                    )}
                    t={t}
                  />
                  {planned.length > 0 && (
                    <p role="note" className="mb-6 text-xs leading-relaxed text-muted-foreground">
                      {t("In Arbeit, noch nicht wählbar: {list}. Dafür fehlen noch verlässliche Angaben.", { list: planned.map(({ label }) => t(label)).join(", ") })}
                    </p>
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
            {SHOW_PARTNER_REQUESTS && <aside className="sidebar">
              <button type="button" className="side-panel partner-tile" onClick={() => setPartnerOpen(true)}>
                <span className="partner-badge">{t("Partner & Werbung")}</span>
                <Megaphone className="partner-icon" />
                <h3>{t("Hier könnte Ihr Angebot für Familien stehen")}</h3>
                <p>{t("Bildung, Freizeit oder Kultur in der Region. Erreichen Sie Eltern jetzt.")}</p>
                <span className="partner-cta">{t("Werbeplatz anfragen")} →</span>
              </button>
              <div className="privacy-note">
                <ShieldCheck />
                <span>{t("Für die Schulsuche ist keine Anmeldung nötig. Bei Anfragen nutzen wir Kontaktdaten zur Beantwortung.")}</span>
              </div>
            </aside>}
          </div>
        ) : (
          <div className="result-page step-content">
            {resultsWorking && (
              <section className="search-progress no-print" role="status" aria-live="polite" aria-atomic="true">
                <div className="flex items-start gap-3">
                  <LoaderCircle className="search-spinner mt-0.5 size-7 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-bold">{t("Schulsuche läuft")}</h2>
                    <p className="mt-1 text-sm">{t("Schulen werden geladen und Standorte geprüft. Bitte Seite offen lassen.")}</p>
                    <p className="mt-2 text-xs font-medium text-muted-foreground">
                      {areaQuery.isFetching
                        ? t("Schuldaten aus deiner Umgebung werden geladen …")
                        : searchPending
                          ? t("Passende Schulen werden bis {radius} km geprüft …", { radius: search.radius })
                          : t("Schulstandorte werden im Hintergrund geprüft …")}
                    </p>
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
                className="worksheet-button"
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
                  : resultsWorking ? t("Schulsuche läuft") : t("Eure Top {count}", { count: selection.shownTop.length })}
              </strong>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("{state} · {radius} km Umkreis · {count} Prioritäten", {
                  state: filters.state,
                  radius: filters.radiusKm,
                  count: selectedWishCount,
                })}
              </p>
              {fullDayOnly && <p className="mt-1 text-xs text-muted-foreground">{t("Nur Ganztagsschulen: Schulen ohne positiven Ganztags-Eintrag sind ausgeblendet.")}</p>}
              {!favoritesOnly && <p className="mt-1 text-xs text-muted-foreground">{t("Geordnet nach Entfernung (Luftlinie): Die nächste Schule steht zuerst. Erfüllte Wünsche seht ihr an jeder Schule.")}</p>}
            </div>
            {!favoritesOnly && !searchPending && search.radius === filters.radiusKm && matching.length > 0 && matching.length < 3 && (
              <div className="info-banner mb-5" role="note">
                <Info />
                <p>
                  {t(
                    "{count} Schulen im Umkreis von {radius} km. Für mehr Treffer: Umkreis vergrößern.",
                    { radius: filters.radiusKm, count: matching.length },
                  )}
                </p>
              </div>
            )}
            {!favoritesOnly && areaQuery.isError && <p className="info-banner mb-5" role="alert">{t("Schuldaten konnten nicht geladen werden. Bitte später erneut versuchen.")}</p>}
            {!favoritesOnly && !searchPending && matching.length > 0 && search.radius > filters.radiusKm && (
              <div className="info-banner mb-5" role="note"><Info /><p>{t("Keine Treffer bis {selected} km. Die Suche wurde auf {expanded} km erweitert.", { selected: filters.radiusKm, expanded: search.radius })}</p></div>
            )}
            {filters.level === "primary" && (
              <div className="info-banner mb-5" role="note">
                <Info />
                <p>
                  <strong>{t("Hinweis zum Schulbezirk:")}</strong> {t(DISTRICT_NOTE)}
                </p>
              </div>
            )}
            {!favoritesOnly && selectedWishCount === 0 && (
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
                    : t("Auch bis 45 km wurde keine passende Schule gefunden.")}
                </h2>
                <Button className="mt-4" onClick={() => (favoritesOnly ? setFavoritesOnly(false) : move(1))}>
                  <ArrowLeft />
                  {t(favoritesOnly ? "Alle Schulen" : "Auswahl anpassen")}
                </Button>
              </div>
            )}
            {approximateLocation && <p className="mb-4 text-xs text-muted-foreground">{t(LOCATION_CENTER_NOTE)}</p>}
            {!favoritesOnly && homePoint && selection.top.length + selection.extras.length > 0 && (
              <SchoolMapSection
                home={homePoint}
                radiusKm={search.radius}
                top={selection.top}
                shownTop={selection.shownTop}
                extras={selection.extras}
                others={mapOthers}
                distances={distances}
                onAdd={addExtraSchool}
                onRemove={removeFromComparison}
                t={t}
                locale={locales[language]}
              />
            )}
            <div className="school-grid">
              {visibleSchools.map((s) => (
                <SchoolCard
                  key={s.id}
                  school={s}
                  popular={popularSchoolIds.includes(s.id)}
                  sameDistrict={sameDistrict(s, addressResult)}
                  distance={distances[s.id]}
                  origin={homePoint}
                  selectedRadius={filters.radiusKm}
                  extra={!favoritesOnly && !selection.top.some((top) => top.id === s.id)}
                  priorities={effectivePriorities}
                  preferredProfiles={preferredProfileOptions.filter(({ id }) => searchFilters.preferredCriteria.includes(id)).map(({ id }) => id)}
                  favorite={favoriteIds.includes(s.id)}
                  favoriteDisabled={favoriteIds.length >= MAX_FAVORITES}
                  onToggleFavorite={() => toggleSavedSchool(s.id)}
                  t={t}
                  locale={locales[language]}
                  onRemove={() => removeFromComparison(s)}
                />
              ))}
            </div>
            <div className="mb-4 flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => setFeedbackOpen(true)}>
                <MessageSquareWarning />
                {t("Fehler melden")}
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
                    {t("Wunschschule hinzufügen")}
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
                          addExtraSchool(s);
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
                {extraIds.length >= 3 && <p className="field-note" role="status"><Info />{t(EXTRA_LIMIT_HINT)}</p>}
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
                <Button variant="link" className="mt-3 h-auto whitespace-normal px-0 text-sm" onClick={() => setMissingSchoolOpen(true)}>
                  <Plus />{t("Deine Schule fehlt? Schule melden")}
                </Button>
              </section>
            )}
            <div className="form-actions">
              <Button variant="ghost" onClick={() => move(2)}>
                <ArrowLeft />
                {t("Zurück")}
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
            {t("Schul-O-Mat – Finde deine Schule")}
          </span>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href={PAYPAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-muted-foreground hover:underline"
            >
              {t("5 € für die Kaffeekasse senden")}
            </a>
            <FeedbackActions t={t} />
            <Link to="/schulen" target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground hover:underline">{t("Schulen nach Ort")}</Link>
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
      <WizardInfoDialog modal={modal} onClose={() => setModal(null)} t={t} />
      {SHOW_PARTNER_REQUESTS && <PartnerDialog open={partnerOpen} onOpenChange={setPartnerOpen} t={t} />}
      <FeedbackDialog key={feedbackOpen ? "feedback-open" : "feedback-closed"} open={feedbackOpen} onOpenChange={setFeedbackOpen} t={t} />
      <FeedbackDialog key={missingSchoolOpen ? "missing-open" : "missing-closed"} open={missingSchoolOpen} onOpenChange={setMissingSchoolOpen} missing t={t} />
      {printView && (
        <div className="print-view">
          <div className="print-toolbar no-print">
            <Button variant="ghost" onClick={() => setPrintView(false)}>
              <ArrowLeft />
              {t("Zurück")}
            </Button>
            <Button
              size="lg"
              onClick={() => {
                setPrintThanks(true);
                window.__lovableEvents?.track?.("project.print_started");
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
            childName={childName}
            approximateLocation={approximateLocation}
            distances={distances}
            selectedRadius={filters.radiusKm}
            schools={visibleSchools}
            favoritesOnly={favoritesOnly}
            priorities={effectivePriorities}
            wishes={wishes}
            t={t}
            locale={locales[language]}
          />
        </div>
      )}
    </>
  );
}
