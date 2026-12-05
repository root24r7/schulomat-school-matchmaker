<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Individual profiles use explicit ratings only; legacy scores/text never infer them. The wizard uses toggleCriterion and selectedCriterionIds for binary soft preferences; legacy weighted/required-profile APIs remain compatible but are not selectable. Removed criterion data remains importable/exportable, never active or inferred.
- Keep the wizard at `/` with session-only state, including child names; only up to 4 school IDs persist in localStorage, never household data or visit ratings.
- Store only CSV-imported schools in the public Cloud catalog with SELECT-only RLS; the wizard never loads the whole catalog: it reads only `schools_in_area` around the confirmed address (`areaAround`, larger than the max radius), state counts via `catalog_state_counts`, and wish schools via `search_schools_by_name`, so it scales to many states; keep an empty catalog empty, without seeds or fallback rows, so no privileged client or synthetic catalog enters the UI.
- Keep eligibility/scoring pure and test hard filters separately; unknown criteria affect coverage, not score.
- Submit Nominatim searches explicitly, never as autocomplete, to respect the public service policy; use Overpass only for nearby stops.
- Unverified school data stays missing rather than fabricated.
- Render the print comparison outside modal portals so the A4 landscape sheet can print while application controls remain hidden.
- With a confirmed address, radius-search.ts owns distance-stage selection: general recommendations expand only when no eligible school exists at the selected radius, stop at 45 km, preserve other filters, and label outside-radius schools in cards/print. Binary preferences reorder eligible schools by explicit positive hit count, then distance, never expand radius for a hit. Favorites keep the hard radius; explicit wishes stay separate. Results show top 5 plus at most 3 picked extras; favorites print only visible favorites. useRadiusSearch selects stages locally, without route requests.
- The print view is a full-screen in-page document without links; only `.print-view` prints, A4 landscape.
- New school fields live in the `schools.data` JSON validated by `schoolSchema`, avoiding schema migrations for catalog fields.
- The data admin (`/schuldaten`) checks its PIN (secret `ADMIN_PIN`) only in server code (`admin.server.ts`) and writes with the server-side client; the UI never holds privileged keys.
- School level (`filters.level`: primary/secondary) picks the criteria set via `criteriaFor`; primary and secondary schools never mix in results, so each mode stays age-appropriate.
- CSV column `oekologisch_nachhaltig` maps to `features.eco`, keeping one scoring path for all criteria.
- Distances are calculated locally with Haversine from confirmed coordinates; legacy CSV times stay stored but never filter or display wizard results.
- Omit empty/past facts; criterionState shares rating status between cards and print, with unknown distinct from explicit zero. Schema defaults stay empty.
- CSV rows with an existing id update that school (only filled values overwrite), so date refreshes need no deletion.
- CSV aliases map to canonical fields/features, retaining criterion descriptions without guessing scores; unknown columns are ignored so future catalog exports remain importable.
- School geocoding uses stored public `adresse` only, validates street/house-number/postcode matches, caches results in school JSON, and uses a shared server-only database lease for all Nominatim calls; this prevents concurrent quota violations and arbitrary public coordinate writes.
- Single-school location edits require the server PIN and compare-and-swap writes on unconfirmed rows; manually confirmed coordinates are cached separately from OSM hits, so corrections cannot overwrite confirmed locations or concurrent updates.
- Admin geocoding runs one school per request with cancellable browser progress; address-triggered fallback checks only schools already in the hard radius and recomputes distances/results after corrections, keeping household coordinates transient.
- Feedback is saved via a server function into `feedback` (service role only) and read in the admin after the PIN check.
- `src/data/schoolsPool.ts` defines the 16-state grouping; school rows stay in Cloud.
- Impressum/Datenschutz are dialogs only (not in server HTML, no own URL), so the home page stays indexable.
- Registration deadlines live in `registration_deadlines` (state+level, public SELECT, PIN server writes); deadlineFor shows maintained secondary periods only for the confirmed address state; primary records stay in admin.
- Partner/ad requests are stored server-side in `partner_requests` (service role only) and listed in the admin; the target address lives only in secret `PARTNER_CONTACT_EMAIL`, so it never reaches the browser. Managed app email uses the fixed partner-request template with the sender as reply-to; a saved request stays successful if sending is temporarily unavailable.

- See src/lib/AGENTS.md for report, district and sitemap rules.
- CriterionRating shares status rendering across cards and comparison/print cells; missing labels reserve blank writing space without rating dots, and handwritten notes never change data or scoring.
- School website, ownership and profile-preference rules live in src/lib/AGENTS.md.
- FeedbackActions supplies both page footers; FeedbackDialog and submitFeedback share feedbackSubmissionSchema for mandatory contact email, optional school text and message type. Contact/type metadata stays in protected feedback, never catalog rows; no new table is required.
- Local school routes SSR public catalog rows; local-schools owns location grouping, minimum-content checks and safe slugs. Directory/sitemap reads paginate public location projections; place pages query only their city/district. Unknown locations return 404; no districts are inferred. Public place hints prefill but never auto-confirm the wizard.
- CSV normalization/import rules live in src/lib/AGENTS.md.
- Share availability and journey helpers across views to avoid inconsistent results.
