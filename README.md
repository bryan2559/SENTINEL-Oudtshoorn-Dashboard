# SENTINEL-01 — Oudtshoorn Site Dashboard

A single-site copy of the SENTINEL-01 Recruitment & Visit Tracking dashboard
(<https://redcap-sentinel-01-dashboard.netlify.app/>), showing **Oudtshoorn only**. It is
deployed as its own GitHub repository and its own Netlify site, so its link and access
control can be given to the Oudtshoorn team without exposing the other sites.

## 0. How this differs from the all-sites dashboard

| | All-sites dashboard | This dashboard |
| --- | --- | --- |
| Data shown | Every site | Oudtshoorn only |
| Where filtering happens | — | In the Netlify function, **before** data reaches the browser |
| Site tabs / "By site" table | Yes | No — the page is locked to one site |
| Recruitment target | 300 sentinels overall | 40 sentinels (`TARGETS.bySite.Oudtshoorn`) |
| Sample-data view | Six sites | Oudtshoorn only |

Everything else — metric definitions, RAG thresholds, visit windows, screen-failure
logic, safety events, intensive monitoring — is unchanged, so Oudtshoorn's figures here
match Oudtshoorn's row on the main dashboard.

**Which participants count as Oudtshoorn.** Exactly the rule the main dashboard uses:
`site1 = 2` on the Enrolment eCRF where recorded, otherwise the REDCap Data Access Group
(`wc_uctli_oudtshoor` and similar resolve automatically). Records with neither a site nor a
DAG cannot be placed, so they are left out; the page footer says how many there are, so
they can be followed up on the main dashboard.

**Choosing the site.** The site is set by `SITE_SCOPE` in
`netlify/functions/study-config.js` (`'Oudtshoorn'`), and can be overridden with the
`DASHBOARD_SITE` environment variable in Netlify. That means the same folder can be
deployed again for any other site by setting `DASHBOARD_SITE` alone — the page heading
follows automatically. A misspelt name produces a clear error rather than an empty page.

**Recommended: a DAG-restricted token.** The dashboard works with the same project token
as the main dashboard, filtering after the export. For a tighter setup, request the API
token from a REDCap user account assigned to the Oudtshoorn Data Access Group: REDCap then
returns only Oudtshoorn records to begin with, and the site filter here acts as a second
safeguard. (If you do this, participants whose eCRF says Oudtshoorn but who sit in another
DAG will not be exported — check the main dashboard's site-mismatch warning first.)

---

A Netlify-hosted operational dashboard for SENTINEL-01, fed live from the UCT REDCap
API. It's the sibling of the environmental monitoring dashboard: same study, different
question. This one answers *where are we with people*, not *where are we with devices*.

It tracks screening, screen failures, enrolment, scheduled follow-up (expected vs
actual), and the S1 / S2 / extreme-weather intensive monitoring blocks.

---

## 1. What you need before deploying

| Item | Where it comes from |
| --- | --- |
| REDCap API URL | Usually `https://redcap.uct.ac.za/api/` — confirm with the UCT REDCap admin |
| REDCap API token | REDCap → your SENTINEL-01 project → **API** → request a token |
| Token permissions | **API Export** only. This dashboard never writes. |
| IP allow-listing | Many institutional REDCap instances restrict API calls by IP. Netlify functions do not have a fixed IP — see §5. |

## 2. Deploy

```bash
# from this folder
git init && git add -A && git commit -m "SENTINEL Oudtshoorn dashboard"
# push to GitHub, then in Netlify: Add new site -> Import an existing project
```

Netlify picks up `netlify.toml` automatically — publish directory `public/`, functions
in `netlify/functions/`. No build step, no dependencies.

Then set the environment variables in **Site configuration → Environment variables**:

```
REDCAP_API_URL     https://redcap.uct.ac.za/api/
REDCAP_API_TOKEN   <your project token>
DASHBOARD_KEY      <optional shared secret>
CACHE_SECONDS      300
DASHBOARD_SITE     Oudtshoorn   (optional — this is the default)
```

Redeploy. The dashboard is live.

Before the token is set, the page shows a setup panel with a **View with sample data**
button so you can see the layout and check the design with the team.

## 3. How it's wired

```
browser  ──GET /api/data──▶  Netlify function  ──POST──▶  REDCap API
   ▲                              │
   └── counts + de-identified ────┘  (token lives here, never in the browser)
       participant table
```

The function does three things: calls REDCap with a **restricted field list**, computes
every metric server-side, and returns only the aggregate figures plus a participant table
with no identifiers. It caches the REDCap response for `CACHE_SECONDS` (default 5
minutes) so a room full of people refreshing doesn't hammer the API, and serves the last
good data with a warning banner if REDCap is briefly unreachable.

The browser auto-refreshes every 5 minutes.

## 4. What data leaves REDCap

Only the fields listed in `REDCAP_FIELDS` in `netlify/functions/study-config.js` — about
35 of the 2,276 fields in the project. Every field flagged as an identifier in the data
dictionary is deliberately excluded: no names, date of birth, addresses, telephone
numbers, or GPS coordinates. The dashboard shows record IDs, site, arm, dates, and visit
status.

If your ethics approval requires that record IDs not appear on a hosted page either, say
so and I'll switch the tracker to site-level aggregates only.

## 5. Access control — please read

A Netlify site is public by default. Participant-level rows on a public URL is not
something you want, even de-identified. Pick at least one:

1. **Netlify password protection** (Site configuration → Access & security → Visitor
   access) — simplest, one shared password. Requires a paid Netlify plan.
2. **Netlify Identity / SSO** — per-person accounts, better audit trail.
3. **`DASHBOARD_KEY`** — set the variable and the data endpoint returns 401 without
   `?key=...`. This protects the *data*, not the page, so treat it as a backstop rather
   than the whole answer.

On the REDCap side: if UCT restricts API access by IP address, a Netlify function won't
work as-is, because its egress IP changes. Options are to ask the REDCap admin to
allow-list Netlify's ranges, or to run the same function on a fixed-IP host (a small VM
or an institutional server) and point the dashboard at it. Worth checking early — it's
the one thing that can block the whole approach.

## 6. Layout

The dashboard follows the agreed mock-up:

- **Site label** — a fixed Oudtshoorn tab showing enrolled sentinels. There is no site
  switcher on this dashboard.
- **Arm bands** — Sentinel (Arm 1) carries the recruitment target, RAG status and pace;
  Household (Arm 2) is descriptive, reported as contacts per enrolled sentinel.
- **By site** — not shown on this dashboard (single site).
- **Visits needing attention** — overdue and in-window visits as a worklist.
- **Follow-up: expected vs attended** — stacked bars per visit, per arm. Visits with
  nothing due yet are collapsed out.
- **Why participants leave** — screen-failure categories exploded into recorded
  sub-reasons, plus discontinuations.
- **Intensive monitoring** — S1, S2 and EWE, with a per-day roll-up across participants.
- **eCRF completeness by visit** — heatmap of site against visit window.
- **Participant tracker** — one row per enrolled participant, one marker per visit,
  beginning with **Scr** (screening) and **W0** (enrolment) before the follow-up weeks, so
  a row reads as the participant's whole journey. Hovering a marker gives the date and the
  number of eCRFs marked complete for that visit.

### Targets and RAG

Recruitment targets live in `TARGETS` in `study-config.js`: 300 sentinels overall, 40 per
site, with DIMAMO HDSS at 80 because it covers two protocol sites. `studyStart` and
`deadline` drive the pace calculation. RAG thresholds are in `RAG` — enrolment is green at
≥75% of target and amber at ≥50%; completeness is green at ≥90% and amber at ≥80%.

Update these when the protocol or recruitment window changes; nothing else needs editing.

## 7. Metric definitions

These are my reading of the data dictionary. Please check them against the protocol —
especially screen failure and the intensive monitoring anchoring — and I'll adjust.

**Screened** — a Screening event exists with a consent date, demographics date, or any
captured data.

**In screening** — screened, but the Eligibility Assessment has no inclusion-criteria
count yet and the Enrolment eCRF has no yes/no.

**Screen failure** — declared only where there is *positive evidence*, in this order:

1. `enrolled = No` on the Enrolment eCRF;
2. consent declined (`understandvoluntarilyjoin` or `adultconsentchild` = No);
3. an explicit **Yes** on any exclusion criterion;
4. an explicit **No** on any inclusion criterion.

Critically, a **low inclusion score is not on that list**. A REDCap calc field sums
unanswered yes/no questions as 0, so a part-completed eligibility form produces exactly
the same `asiqcalculation` value as a genuine failure. An earlier version of this
dashboard tested `asiqcalculation < 13` and therefore counted every in-progress
assessment as a screen failure, materially over-stating the figure at every site. Those
records now show as **in screening**, and appear in a separate "assessment started but not
finished" list so they stay visible rather than silently disappearing.

The reason shown is the Enrolment eCRF free text where present, otherwise the specific
criterion that failed, otherwise the eligibility form Comments field.

Note that sentinel inclusion criterion 9 (`female` — not pregnant or breastfeeding) is
excluded from `asiqcalculation` by the project itself, since it does not apply to male
participants. The dashboard follows the project and does not count it toward failure.

**Site** — taken from `site1` on the Enrolment eCRF where it exists, since that is the
recorded clinical datum. Where it is blank — which is common for screen failures and for
anyone still in screening, because they never reach that form — the participant's REDCap
Data Access Group is used instead. DAG names are matched to the site list by normalisation, then by
substring, then by longest leading prefix. REDCap truncates DAG unique names, so
`wc_uctli_masiphume` and `wc_uctli_oudtshoor` are clipped site names; the prefix step
folds them into Masiphumelele and Oudtshoorn rather than creating separate rows.
`nw_nwu_klerksdor`, `lp_ul_dimamo` and similar resolve the same way, without
configuration. Matching needs at least five leading characters of a site name, which
keeps every SENTINEL site distinct while avoiding coincidental overlaps. A DAG that matches no known site is shown under its own tidied name rather
than being grouped into Unassigned, so no one disappears from the table. If a DAG needs an
explicit mapping, add it to `DAG_SITE_OVERRIDES` in `study-config.js`.

The site table reports, per site: screened, in screening, screen failures, enrolled
(split into Sentinel and Household Contact), still in follow-up, and exited — with an
"All sites" total row. The card header shows how many participants were placed by each
route, and warns when a participant's eCRF site disagrees with their DAG — worth investigating when it appears,
since it usually means a record was created in the wrong group.

**Enrolled** — `enrolled = Yes`. The enrolment date is the first available visit date in
the Enrolment W0 event (vital signs, eligibility, specimen, medication), falling back to
the screening date.

**Expected follow-up dates** — from the REDCap event schedule. Enrolment W0 sits at
day_offset 1, so W4 (offset 28) is expected 27 days after the enrolment date, and the
window is the event's own offset_min / offset_max. If you'd rather anchor on the
screening/consent date instead, change `ANCHOR_OFFSET` in `study-config.js` to `0`.

**eCRF completeness** — the share of instruments designated to a visit whose
`<form>_complete` field equals 2 (Complete). This is form-level completion status as set
by the data capturer, not a field-by-field audit: a true "% of required visible fields"
figure would require evaluating every branching-logic rule per record, which cannot be
reconstructed from an API export. Enrolled sentinels only; in-screening and screen-fail
records are never in the denominator.

**Safety events** — the Safety card has two tables.

The **summary by site** shows enrolled n, AEs total, SAEs and CAEs. The three are
**separate, non-overlapping categories**: an adverse event flagged serious is counted
under SAEs only and is not also included in the AE total, so the three columns sum to the
total number of safety events. CAEs count exacerbations where `caeconfirmeddefinition` =
"Yes, meets criteria"; suspected-but-unconfirmed episodes appear in the detail table but
not in this count.

The CAE gate question is answered at **every** visit, and option 3 ("No — no suspected
CAE") is the routine answer when nothing happened. Only options 1, 2 and 4 describe an
actual episode, which is why REDCap hides every downstream CAE question for option 3. The
dashboard follows the same rule: a routine visit produces no CAE row at all.

The **event detail** table lists one row per event occurrence — participant, site, arm,
type, event, term, start date and details — with sortable columns and AE / SAE / CAE
filter tabs. Details are assembled as severity · outcome · end date for adverse events,
and outcome · nasal swab status · hospitalisation for exacerbations.

The Adverse Events eCRF holds five fixed log slots per visit rather than a REDCap
repeating instrument, so each slot's fields carry a numeric suffix; all five are read. A
slot counts as populated only when it has a term or a start date, so a stray radio click
cannot create a phantom event.

**Screen-failure sub-reasons** — the category is derived (inclusion not met / exclusion
present / other) and the sub-reason is the free text on the Enrolment eCRF, so it is only
as specific as what was typed. A coded screening-outcome field would make this section
considerably more useful.

**The two arms have different schedules.** Asthmatic Sentinels attend twelve follow-ups
(W4 through W52). Household Contacts attend four: W12, W26, W38 and W52. The other eight
follow-up events exist in arm 2 of the REDCap project but have no instruments designated,
so they are not visits and are excluded from the schedule, the adherence figures and the
overdue worklist.

Note that for household contacts, W12 and W38 carry only the Visit Reminder Tracking and
End of Study forms — no clinical eCRFs. Those two visits are therefore recognised as
attended solely from `visit_conducted = Yes` on the reminder tracking form, and will show
no visit date. If that form is not completed, the visit will read as overdue even though
it happened.

**Actual visit** — the first populated date field for that record and event (vital signs
`date13`, CAE `caevisitdate`, specimen `date5`, environmental specimen `date6`,
medication `medsdate`, diary `ddate1`), or `visit_conducted = Yes` on the Visit Reminder
Tracking form.

**Visit states** — attended, in window (due now), overdue (window closed, nothing
captured), not conducted (`visit_conducted = No`, with the recorded reason), after exit
(scheduled past a permanent discontinuation or withdrawal). Temporary discontinuations
keep the schedule running.

**Intensive monitoring** — the S1, S2 and EWE events carry placeholder day_offsets
(983–997) in REDCap, so they have no protocol-defined date. Each block is anchored on its
own recorded D1 visit date, and D2-6 / D7 / D8-13 / D14 are derived as D1+1, D1+6, D1+7
and D1+13. Blocks with no D1 show as not started. Extreme weather blocks are
weather-triggered, so they're shown as completeness only — no expectation of a date.

If the S1 and S2 windows are actually scheduled relative to enrolment or to the calendar
season, tell me the rule and I'll set real expected dates for them.

## 8. Changing things

Almost everything lives in `netlify/functions/study-config.js`: sites, arms, visit
windows, the field list, the eligibility thresholds. `metrics.js` holds the logic and has
no network calls, so you can test changes locally:

```bash
node test-metrics.js
```

## 9. Files

```
netlify.toml                     Netlify build + routing config
public/index.html                the dashboard (single file, no framework)
netlify/functions/redcap.js      REDCap proxy, caching, auth guard
netlify/functions/metrics.js     all metric logic (pure functions)
netlify/functions/study-config.js  study definitions and SITE_SCOPE — edit this one
test-metrics.js                  local check against synthetic records, including the site filter
```
