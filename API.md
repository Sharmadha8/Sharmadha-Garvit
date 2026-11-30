# API.md — Education Gaps Dashboard

The contract between **backend** and **frontend**. Both sides build against this file.
If something must change, change this file first, then tell the other person.

- Base URL (dev): `http://localhost:8000`
- All responses are JSON. All endpoints are `GET`. No auth.
- Missing data is `null`, never `0` and never left out. The frontend must show "No data".
- Country identifier = ISO3 code from the CSV `Code` column (e.g. `MOZ`). Kosovo is `OWID_KOS`.
- Every value comes straight from the 4 CSVs. **No invented scores, weights or labels.**

## Data sources (backend loads these at startup)

| Key | File | Columns used |
|---|---|---|
| `oos` | out_of_school_children.csv | out-of-school male, female (count) |
| `enrol` | gender_edu_gap.csv | primary & secondary net enrolment (m/f), tertiary gross enrolment (m/f) |
| `lays` | learning_adjusted_years.csv | Learning-Adjusted Years of School |
| `noed` | basic_edu_share.csv | % with no formal education, % with some |

Rows with an empty `Code`, or a code starting with `OWID_` (except `OWID_KOS`), are **regions**, not countries.

## Derived values (the only maths allowed)

| Field | Formula |
|---|---|
| `primary_net_enrolment` | (primary_f + primary_m) / 2 |
| `secondary_net_enrolment` | (secondary_f + secondary_m) / 2 |
| `primary_minus_secondary_pts` | primary_net_enrolment − secondary_net_enrolment |
| `secondary_girls_per_boy` | secondary_f / secondary_m |
| `tertiary_women_per_man` | tertiary_f / tertiary_m |
| `out_of_school_total` | male + female |
| "latest" value | most recent year with data for that indicator (return the year too). Each indicator picks its own latest year. |
| `primary_minus_secondary_pts` year | latest single year where all four rates (primary f/m, secondary f/m) exist. The same-year `primary` and `secondary` averages are returned with it. |
| `rank`, `of` | competition ranking among countries with a value (ties share a rank: 1, 2, 2, 4). `learning_adjusted_years`: highest first. `primary_minus_secondary_pts`: largest first. `of` = number of ranked countries. |

Zero is a valid value; only a blank cell is missing.

---

## Endpoints

### `GET /api/health`
```json
{ "status": "ok" }
```

### `GET /api/countries`
One row per country with its latest values. Used for the table and the map.
```json
[
  {
    "code": "MOZ",
    "name": "Mozambique",
    "learning_adjusted_years": { "value": 4.47, "year": 2020, "rank": 160, "of": 174 },
    "no_formal_education_pct": { "value": 54.0, "year": 2020 },
    "primary_net_enrolment": { "value": 93.9, "year": 2018 },
    "secondary_net_enrolment": { "value": 19.3, "year": 2015 },
    "primary_minus_secondary_pts": { "value": 72.2, "year": 2015, "primary": 91.5, "secondary": 19.3, "rank": 2, "of": 184 },
    "secondary_girls_per_boy": { "value": 1.0, "year": 2015 },
    "tertiary_women_per_man": { "value": 0.9, "year": 2018 },
    "out_of_school": { "total": 2148321, "girls": 1220984, "boys": 927337, "year": 2015 }
  }
]
```
Any `{value, year}` pair may be `null` if there is no data.

### `GET /api/countries/{code}`
One country: the latest values (same shape as above) **plus full time series** for charts.
```json
{
  "code": "MOZ",
  "name": "Mozambique",
  "latest": { "...same fields as /api/countries..." : null },
  "series": {
    "out_of_school": [ { "year": 2000, "total": 0, "girls": 0, "boys": 0 } ],
    "enrolment": [ { "year": 2000, "primary_f": null, "primary_m": null,
                     "secondary_f": null, "secondary_m": null,
                     "tertiary_f": null, "tertiary_m": null } ],
    "learning_adjusted_years": [ { "year": 2017, "value": 4.39 } ],
    "no_formal_education_pct": [ { "year": 2015, "value": 58.0 } ]
  }
}
```
`404` → `{ "error": "Country not found" }`

### `GET /api/rankings?metric={metric}&limit={n}&order={worst|best}`
Countries sorted by one metric. Default `limit=20`, `order=worst`.

Allowed `metric` values, and what "worst" means for each:

| metric | worst = |
|---|---|
| `learning_adjusted_years` | lowest |
| `no_formal_education_pct` | highest |
| `primary_minus_secondary_pts` | highest |
| `secondary_girls_per_boy` | lowest |
| `out_of_school_total` | highest |

```json
{ "metric": "learning_adjusted_years", "order": "worst",
  "items": [ { "rank": 1, "code": "LBR", "name": "Liberia", "value": 2.21, "year": 2020 } ] }
```
Countries with `null` for that metric are left out. Unknown metric → `400`.

### `GET /api/regions/out-of-school?from=2000&to=2019`
Out-of-school counts for World Bank regions + World, by year (for the line chart).
```json
[ { "region": "Sub-Saharan Africa (WB)", "series": [ { "year": 2000, "total": 95800000, "girls": 0, "boys": 0 } ] } ]
```

### `GET /api/regions/learning`
Learning-adjusted years for the aggregate rows (income groups, continents), every year available.
```json
[ { "region": "Low-income countries", "series": [ { "year": 2017, "value": 4.32 } ] } ]
```

### `GET /api/history/no-education`
Historical "no formal education" share for World and OECD regions (1820–2020).
```json
[ { "region": "World", "series": [ { "year": 1820, "value": 82.8 } ] } ]
```

### `GET /api/meta/caveats`
Static list of data warnings the frontend shows in an "About the data" panel.
```json
[
  "Country-level out-of-school data from 2015+ covers only ~72M of the 257M world total (2019).",
  "Some countries' latest out-of-school figure is old (e.g. India 2013).",
  "20 countries' 2020 learning-adjusted years equal their 2018 values (likely carried forward).",
  "OECD regional no-education series rises 2000→2010 then falls; likely a method change.",
  "No climate, spending or curriculum data is included."
]
```

## Errors
`{ "error": "message" }` with status `400` (bad parameter), `404` (not found) or `500`.
---

## Static data files (generated by `hackedu/src/scripts/build_education.py`)

The frontend reads these from `hackedu/public/data/`. Field rules: every figure is `{ value, year, isStale }`
(`isStale: true` when the year is before 2010); `null` means no data. Countries are 3-letter ISO codes plus
`OWID_KOS` (Kosovo); other `OWID_` codes and blank codes are aggregates and are excluded.

### `country-stats.json` — one object per country
```json
{
  "code": "MOZ", "name": "Mozambique",
  "primary":   { "value": 93.93, "year": 2018, "isStale": false },
  "secondary": { "value": 19.28, "year": 2015, "isStale": false },
  "gap": { "value": 72.24, "year": 2015, "isStale": false, "primary": 91.52, "secondary": 19.28, "rank": 2, "of": 184 },
  "girlsPerBoySecondary": { "value": 1.0, "year": 2015, "isStale": false },
  "girlsPerBoyTertiary":  { "value": 0.81, "year": 2018, "isStale": false },
  "outOfSchool": { "value": 2148321, "year": 2015, "isStale": false, "girls": 1220965, "boys": 927356 },
  "learningYears":  { "value": 4.47, "year": 2020, "isStale": false, "rank": 160, "of": 174 },
  "noSchoolingPct": { "value": 54.0, "year": 2020, "isStale": false }
}
```
- `primary`/`secondary`: mean of female and male net enrolment, latest year with both.
- `gap`: primary − secondary from the latest single year with all four rates; ranks are competition ranks (largest first).
- `girlsPerBoy*`: female ÷ male from the same year; missing if the male rate is 0 or missing.
- `learningYears.rank`: highest first.

### `series/{CODE}.json` — yearly figures from 2000 and the 2030 outlook
```json
{ "code": "MOZ", "name": "Mozambique",
  "years": [ { "year": 2015, "primary": 91.52, "secondary": 19.28, "gap": 72.24,
               "outOfSchool": { "total": 2148321, "girls": 1220965, "boys": 927356 }, "learningYears": null } ],
  "outlook": { "status": "too_slow", "forecast2030": 40.9, "low2030": 37.8, "high2030": 44.0,
               "currentPace": 1.31, "neededPace": 5.38, "latestYear": 2015, "latestValue": 19.3, "outlookStale": false,
               "method": "linear", "trend": [ { "year": 2000, "value": 1.73 } ], "band": [ { "year": 2016, "low": 19.53, "high": 25.71 } ] } }
```
`outlook` is `null` when the country has fewer than 5 secondary points since 2000.

### `analysis.json` — models
- `types`: Model 1 (KMeans country types): `method`, `features`, `k`, `silhouette` (`{ "3": …, "4": … }`), `n`, `types[]` (`id`, `label`, `emoji`, `meaning`, `mainFix`, `count`, `means`), `byCountry` (`{ CODE: typeId | null }`).
- `outlook`: Model 2 (secondary enrolment trend to 2030): `method`, `methodsTried` (one-step and 5-year-horizon backtests per method), `selectionRule`, `backtest` (`mae`, `median`, `n`), `horizonBacktest`, `statusRules`, `band`, `byCountry` (`{ CODE: outlook summary | null }`).
- `worldProjection`: Model 3: `trend2013to2019` and `trend2010to2019` (`fitYears`, `perYear`, `projection2030`), `headline`.

### `findings.json`
`stalledProgress`, `secondaryBottleneck`, `leavingAndLearning`, `genderSeparate`, `outlook2030`, `dataGaps`. Each stores the numbers, the sample size (`n`) and how it was computed. Correlations are Spearman rank correlations and describe associations, not causes.

### `world.json`
`out_of_school_world`, `enrolment_world`, `no_formal_education_pct_world`, `learning_adjusted_years_groups`, `out_of_school_projection` (= `analysis.worldProjection`).

### `POST /api/action-plan` (Node server, `hackedu/server/index.js`)
Request `{ "countryCode": "MOZ" }`. Response:
```json
{ "plan": { "mainProblem": "…", "whyItMatters2030": "…", "retentionFocus": ["…"],
            "sustainabilityLesson": { "venue": "…", "activity": "…", "handoff": "…" },
            "materialsNeeded": ["…"], "citations": ["Primary net enrolment (same year as the drop): 91.5% (2015)"] },
  "source": "ai", "model": "gemma-4-31b-it" }
```
`source` is `"rules"` (with `note`) when no key is set, the model fails, times out (~20 s) or returns numbers that aren't in the country's data. The model only receives that one country's figures, type, outlook and venue result; never student data. `400` for an unknown country code.

## Firestore: accounts (Phase 4)

Enforced by `hackedu/firestore.rules`. Only organisation, role, place name and radius are visible to other signed-in users.

`users/{uid}` (public to signed-in users; owner writes)

| Field | Type | Notes |
|---|---|---|
| `orgName` | string 1–120 | School or organisation |
| `role` | `"school"` \| `"donor"` | Sets the landing page: school → Tracker, donor → Exchange |
| `locationLabel` | string 1–120 | e.g. `"Maputo, Mozambique"` |
| `radiusMiles` | 5 \| 10 \| 25 \| 50 \| 100 | Default search radius |
| `isDemo` | `true` (only) | Present exactly when the account is a "Try the demo" (anonymous) account |
| `createdAt`, `updatedAt` | timestamp | |

`users/{uid}/private/info` (owner only)

| Field | Type | Notes |
|---|---|---|
| `displayName` | string 1–80 | Never shown to others |
| `contactNote` | string 0–300 | Shared only when the owner accepts an exchange (Phase 6) |
| `lat`, `lng` | number | Exact position, never shown to others |
| `geohash` | string | For radius search |
| `email` | string | Empty for demo accounts |

## Firestore: Transition Tracker (Phase 5)

Owner only: nobody else can read or write a class or its students. Never sent to the AI endpoint.

`classes/{classId}`: `ownerUid`, `name` (1–60), `grade` (0–30), `isDemo` (bool, demo class only), `createdAt`.

`classes/{classId}/students/{id}`

| Field | Values |
|---|---|
| `ownerUid` | the teacher's uid |
| `label` | code or first name, one word, 1–24 characters (no full names) |
| `gender` | `girl` \| `boy` |
| `attendance` | whole number 0–100 (% of days, last 30 days) |
| `previousAttendance` | whole number 0–100 or `null` (the value before the last edit) |
| `ageForGrade` | `on_age` \| `one_older` \| `two_plus` |
| `test` | `pass` \| `borderline` \| `fail` |
| `reading` | `none` \| `letters` \| `words` \| `sentences` \| `stories` |
| `reason` | `null` or one of `cost`, `family_work`, `marriage_pregnancy`, `distance`, `illness`, `learning`, `safety`, `other` (fixed list, no free text) |
| `status` | `active` \| `back_on_track` |
| `order`, `createdAt`, `updatedAt` | list order and timestamps |

Flags ("Needs a check-in") are computed in the browser from `src/config/trackerRules.js` and are not stored.

## Firestore: Exchange (Phase 6)

Enforced by `hackedu/firestore.rules` and tested by `npm run test:rules` (emulators).

`listings/{id}` (read: signed-in users; create/edit/delete: owner. Others may change only the reservation fields, and only inside a request transaction that involves them.)

| Field | Values |
|---|---|
| `ownerUid`, `ownerOrg`, `ownerRole` | owner, organisation name, `school` \| `donor` |
| `type` | `need` \| `spare` |
| `item` | `learning_kits`, `books`, `reading_books`, `uniforms`, `bags_stationery`, `desks`, `transport` (URL slugs: `learning-kits`, `books`, `reading-books`, `uniforms`, `bags-stationery`, `desks`, `transport`) |
| `quantity` | whole number 0–100000 still open (drops when items are given) |
| `quantityReserved` | whole number held by pending/accepted requests (≤ `quantity`) |
| `condition` | spares only: `new` \| `good` \| `needs_repair` |
| `acceptsNeedsRepair` | needs only: bool |
| `details` | text 0–500 |
| `lat`, `lng`, `geohash`, `locationLabel` | the owner's place, **rounded to 2 decimals (~1 km)**; never the exact profile position |
| `status` | `open` \| `fulfilled` \| `closed` |
| `isDemo`, `demoContact` | fictional demo data; requests to an `isDemo` listing are accepted automatically and show `demoContact` |
| `lastRequestId`, `createdAt`, `updatedAt` | bookkeeping |

`requests/{id}` (read and write: only the two parties)

| Field | Values |
|---|---|
| `listingId` | the other party's listing (owned by `toUid`) |
| `fromListingId` | the requester's own listing (their need when requesting a spare, their spare when offering to a need) |
| `item`, `quantity` | same item on both listings; quantity ≥ 1 and ≤ min(remaining need, available spare) |
| `fromUid`, `toUid`, `fromOrg`, `toOrg` | the two parties |
| `message` | text 0–500, editable before sending |
| `fromContact`, `toContact` | contact notes each side chose to share; the app shows them only once accepted |
| `status` | `pending` → `accepted` → `given`; or `declined` (by `toUid`) / `cancelled` (by either) |
| `replacedPurchase` | `null` until given, then bool ("Did this replace a planned purchase?") |
| `createdAt`, `updatedAt`, `givenAt` | timestamps |

A new request reserves its quantity on both listings; declined/cancelled releases it; given lowers both listings' `quantity` (status `fulfilled` at 0) and adds to the counter, all in one transaction.

`stats/global` (read: everyone; write: only in the "given" transaction, by exactly that request's quantity, once): `itemsReusedTotal`, `itemsReusedInsteadOfBought`, `lastRequestId`, `updatedAt`.
