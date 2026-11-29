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