"""Build EcoScope's data files from the four education CSVs (pandas + numpy + scikit-learn).

Run from hackedu/:  python src/scripts/build_education.py

Inputs (analysis/data/, joined by ISO3 Code):
  learning_adjusted_years.csv, basic_edu_share.csv, gender_edu_gap.csv, out_of_school_children.csv

Outputs (hackedu/public/data/):
  country-stats.json   latest figures per country: {value, year, isStale} for each indicator
  series/{CODE}.json   yearly series from 2000 + the country's 2030 outlook (for the country page)
  analysis.json        Model 1 (country types), Model 2 (2030 outlook + backtest), Model 3 (world projection)
  findings.json        findings 1-6, every number computed here, with sample sizes
  world.json           World rows (out of school, enrolment, no schooling) + learning groups
  countries.json, series.json   LEGACY shapes still read by the current UI (removed once the UI moves over)

Rules: a blank cell is missing, zero is a real value; every figure keeps its year; the latest valid
observation is chosen per indicator, independently; figures older than 2010 get isStale: true.
Correlations are associations, not causes.
"""

import json
import os
import shutil
import sys
from pathlib import Path

# Print emoji and symbols on any console (Windows defaults to cp1252), and tell scikit-learn's
# helper how many cores to use so it doesn't print a warning while probing for them.
sys.stdout.reconfigure(encoding="utf-8")
os.environ.setdefault("LOKY_MAX_CPU_COUNT", str(os.cpu_count() or 1))

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

APP = Path(__file__).resolve().parents[2]
CSV = APP.parent / "analysis" / "data"
OUT = APP / "public" / "data"

STALE_BEFORE = 2010          # figures from earlier years are flagged isStale
TARGET_YEAR = 2030
SERIES_FROM = 2000


# ---------------------------------------------------------------------------
# Small helpers
# ---------------------------------------------------------------------------

def num(value, digits=4):
    """Plain JSON number (or None) from numpy/pandas values."""
    if value is None or (isinstance(value, float) and np.isnan(value)) or pd.isna(value):
        return None
    if isinstance(value, (np.integer, int)):
        return int(value)
    return round(float(value), digits)


def figure(value, year, **extra):
    """One figure with its year and a stale flag, or None if missing."""
    if value is None or pd.isna(value):
        return None
    result = {"value": num(value), "year": int(year), "isStale": bool(int(year) < STALE_BEFORE)}
    result.update({key: num(val) if isinstance(val, (float, np.floating, np.integer)) else val for key, val in extra.items()})
    return result


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def spearman(a, b):
    """Spearman rank correlation and sample size for two aligned series (pairs with both values)."""
    pair = pd.DataFrame({"a": a, "b": b}).dropna()
    if len(pair) < 3:
        return {"rho": None, "n": int(len(pair))}
    return {"rho": num(pair.corr(method="spearman").iloc[0, 1], 3), "n": int(len(pair))}


# ---------------------------------------------------------------------------
# 1. Load and tidy the four CSVs into one panel: one row per (code, year)
# ---------------------------------------------------------------------------

def load(filename, keyword_to_column):
    """Read one CSV and give its value columns short names by matching keywords in the header."""
    frame = pd.read_csv(CSV / filename)
    rename = {"Entity": "name", "Code": "code", "Year": "year"}
    for column in frame.columns[3:]:
        for keyword, short in keyword_to_column.items():
            if keyword in column:
                rename[column] = short
    return frame.rename(columns=rename)


learning = load("learning_adjusted_years.csv", {"Learning-Adjusted Years": "learning"})
basic = load("basic_edu_share.csv", {"no formal education": "no_schooling", "some formal education": "some_schooling"})
gender = load("gender_edu_gap.csv", {
    "tertiary education, female": "tertiary_f", "tertiary education, male": "tertiary_m",
    "secondary, female": "secondary_f", "secondary, male": "secondary_m",
    "primary, female": "primary_f", "primary, male": "primary_m",
})
oos = load("out_of_school_children.csv", {", female (number)": "oos_girls", ", male (number)": "oos_boys"})

frames = [learning, basic.drop(columns=["some_schooling"]), gender, oos]
panel = frames[0]
for frame in frames[1:]:
    panel = panel.merge(frame, on=["name", "code", "year"], how="outer")

# Countries: a 3-letter ISO code. Kosovo uses OWID_KOS in these files and is a country too
# (project rule in CLAUDE.md). Other OWID_ codes and blank codes are regions or income groups.
is_country = panel["code"].fillna("").str.fullmatch(r"[A-Z]{3}") | (panel["code"] == "OWID_KOS")
world_rows = panel[panel["code"] == "OWID_WRL"].sort_values("year")
groups = panel[~is_country & (panel["code"] != "OWID_WRL")]
panel = panel[is_country].copy()

# Derived columns. Each needs all of its inputs from the SAME row (same year), otherwise it's missing.
both = lambda a, b: panel[a].notna() & panel[b].notna()
panel["primary"] = panel[["primary_f", "primary_m"]].mean(axis=1).where(both("primary_f", "primary_m"))
panel["secondary"] = panel[["secondary_f", "secondary_m"]].mean(axis=1).where(both("secondary_f", "secondary_m"))
panel["gap"] = (panel["primary"] - panel["secondary"]).where(panel["primary"].notna() & panel["secondary"].notna())
panel["gpb_secondary"] = (panel["secondary_f"] / panel["secondary_m"]).where(both("secondary_f", "secondary_m") & (panel["secondary_m"] > 0))
panel["gpb_tertiary"] = (panel["tertiary_f"] / panel["tertiary_m"]).where(both("tertiary_f", "tertiary_m") & (panel["tertiary_m"] > 0))
panel["oos_total"] = (panel["oos_girls"] + panel["oos_boys"]).where(both("oos_girls", "oos_boys"))

panel = panel.sort_values(["code", "year"])
names = panel.groupby("code")["name"].last().to_dict()


def latest_rows(column):
    """For each country, the row of the latest year where `column` has a value."""
    rows = panel[panel[column].notna()]
    return rows.loc[rows.groupby("code")["year"].idxmax()].set_index("code")


# ---------------------------------------------------------------------------
# 2. Latest figures per country (each indicator independently)
# ---------------------------------------------------------------------------

latest = {column: latest_rows(column) for column in
          ["learning", "no_schooling", "primary", "secondary", "gap", "gpb_secondary", "gpb_tertiary", "oos_total"]}

# Ranks: competition ranking (1, 2, 2, 4). Gap: largest first. Learning: highest first.
gap_rank = latest["gap"]["gap"].rank(method="min", ascending=False)
learning_rank = latest["learning"]["learning"].rank(method="min", ascending=False)

codes = sorted(set().union(*[set(frame.index) for frame in latest.values()]))
stats = {}
for code in codes:
    def pick(column):
        return latest[column].loc[code] if code in latest[column].index else None

    row_gap, row_oos, row_learn = pick("gap"), pick("oos_total"), pick("learning")
    stats[code] = {
        "code": code,
        "name": names[code],
        "primary": figure(*(pick("primary")[["primary", "year"]])) if pick("primary") is not None else None,
        "secondary": figure(*(pick("secondary")[["secondary", "year"]])) if pick("secondary") is not None else None,
        "gap": figure(row_gap["gap"], row_gap["year"], primary=row_gap["primary"], secondary=row_gap["secondary"],
                      rank=int(gap_rank[code]), of=int(gap_rank.count())) if row_gap is not None else None,
        "girlsPerBoySecondary": figure(*(pick("gpb_secondary")[["gpb_secondary", "year"]])) if pick("gpb_secondary") is not None else None,
        "girlsPerBoyTertiary": figure(*(pick("gpb_tertiary")[["gpb_tertiary", "year"]])) if pick("gpb_tertiary") is not None else None,
        "outOfSchool": figure(row_oos["oos_total"], row_oos["year"], girls=int(row_oos["oos_girls"]), boys=int(row_oos["oos_boys"])) if row_oos is not None else None,
        "learningYears": figure(row_learn["learning"], row_learn["year"], rank=int(learning_rank[code]), of=int(learning_rank.count())) if row_learn is not None else None,
        "noSchoolingPct": figure(*(pick("no_schooling")[["no_schooling", "year"]])) if pick("no_schooling") is not None else None,
    }
    if stats[code]["outOfSchool"]:
        stats[code]["outOfSchool"]["value"] = int(stats[code]["outOfSchool"]["value"])


# ---------------------------------------------------------------------------
# 3. MODEL 1: country types (KMeans clustering)
# ---------------------------------------------------------------------------

FEATURES = ["gap", "learningYears", "noSchoolingPct", "girlsPerBoySecondary"]
TYPE_INFO = {
    "not_reaching": {"label": "Not reaching school", "emoji": "🔴",
                     "meaning": "Many children never start primary school, and many adults never went to school.",
                     "mainFix": "Community learning, and getting girls into school."},
    "enrols_then_loses": {"label": "Enrols, then loses them", "emoji": "🟠",
                          "meaning": "Most children start primary school, but many are gone before secondary.",
                          "mainFix": "Retention: track students at risk and supply the materials that keep them in school."},
    "on_track": {"label": "On track", "emoji": "🟢",
                 "meaning": "Most children move on to secondary school and learn well.",
                 "mainFix": "Donate spare materials to schools that need them."},
    "uneven": {"label": "Uneven transition", "emoji": "🟡",
               "meaning": "Children reach school, but the move to secondary and how much they learn vary.",
               "mainFix": "Focus on the move to secondary and on reading support."},
}

rows = []
for code, s in stats.items():
    gap = s["gap"]
    if gap and gap["year"] >= 2010 and all(s[f] for f in FEATURES):
        rows.append({"code": code, **{f: s[f]["value"] for f in FEATURES},
                     "primary": gap["primary"], "secondary": gap["secondary"]})
cluster_table = pd.DataFrame(rows).set_index("code")
scaled = StandardScaler().fit_transform(cluster_table[FEATURES])

fits = {}
for k in (3, 4):
    model = KMeans(n_clusters=k, n_init=20, random_state=0).fit(scaled)
    fits[k] = {"labels": model.labels_, "silhouette": float(silhouette_score(scaled, model.labels_))}
# Prefer the simpler k=3 unless k=4 is clearly better (more than 0.02 higher).
chosen_k = 4 if fits[4]["silhouette"] > fits[3]["silhouette"] + 0.02 else 3
cluster_table["cluster"] = fits[chosen_k]["labels"]
means = cluster_table.groupby("cluster")[FEATURES + ["primary", "secondary"]].mean()

# Name clusters from their averages: highest learning with a small gap = On track;
# highest no-schooling = Not reaching school; biggest gap of the rest = Enrols, then loses them.
remaining = list(means.index)
names_by_cluster = {}
on_track = max(remaining, key=lambda c: means.loc[c, "learningYears"] - means.loc[c, "gap"] / 10)
names_by_cluster[on_track] = "on_track"; remaining.remove(on_track)
not_reaching = max(remaining, key=lambda c: means.loc[c, "noSchoolingPct"] - means.loc[c, "primary"] / 10)
names_by_cluster[not_reaching] = "not_reaching"; remaining.remove(not_reaching)
enrols = max(remaining, key=lambda c: means.loc[c, "gap"])
names_by_cluster[enrols] = "enrols_then_loses"; remaining.remove(enrols)
for cluster in remaining:
    names_by_cluster[cluster] = "uneven"

type_by_code = {code: None for code in stats}
for code, cluster in cluster_table["cluster"].items():
    type_by_code[code] = names_by_cluster[cluster]

types_out = []
for cluster, type_id in names_by_cluster.items():
    types_out.append({
        "id": type_id, **TYPE_INFO[type_id],
        "count": int((cluster_table["cluster"] == cluster).sum()),
        "means": {column: num(means.loc[cluster, column], 2) for column in FEATURES + ["primary", "secondary"]},
    })
order = ["not_reaching", "enrols_then_loses", "uneven", "on_track"]
types_out.sort(key=lambda t: order.index(t["id"]))


# ---------------------------------------------------------------------------
# 4. MODEL 2: 2030 outlook for secondary enrolment (trend forecast + backtest)
# ---------------------------------------------------------------------------

def secondary_points(code):
    rows = panel[(panel["code"] == code) & (panel["year"] >= SERIES_FROM) & panel["secondary"].notna()]
    return rows["year"].to_numpy(float), rows["secondary"].to_numpy(float)


def fit_predict(method, years, values, predict_years):
    """Fit one trend method on (years, values) and predict `predict_years`, clipped to 0-100."""
    predict_years = np.asarray(predict_years, float)
    if method == "linear":
        slope, intercept = np.polyfit(years, values, 1)
        prediction = intercept + slope * predict_years
    elif method == "log_linear":   # constant percentage growth
        slope, intercept = np.polyfit(years, np.log(np.clip(values, 0.5, None)), 1)
        prediction = np.exp(intercept + slope * predict_years)
    elif method == "logit_linear":  # growth that slows down near 100% (a damped trend)
        share = np.clip(values / 100, 0.005, 0.995)
        slope, intercept = np.polyfit(years, np.log(share / (1 - share)), 1)
        prediction = 100 / (1 + np.exp(-(intercept + slope * predict_years)))
    return np.clip(prediction, 0, 100)


eligible = [code for code in stats if len(secondary_points(code)[0]) >= 5]

# Backtest 1 (the main one): hide each country's last real point, fit on the rest, predict it.
# Backtest 2 (longer horizon): predict the last point using only data at least 5 years older,
# because the 2030 forecast reaches far beyond one year.
def summary(errors):
    errors = np.array(errors)
    return {"mae": num(errors.mean(), 2), "median": num(np.median(errors), 2), "n": int(len(errors))}


backtests, horizon_backtests = {}, {}
for method in ("linear", "log_linear", "logit_linear"):
    one_step, five_year = [], []
    for code in eligible:
        years, values = secondary_points(code)
        one_step.append(abs(fit_predict(method, years[:-1], values[:-1], [years[-1]])[0] - values[-1]))
        older = years <= years[-1] - 5
        if older.sum() >= 3:
            five_year.append(abs(fit_predict(method, years[older], values[older], [years[-1]])[0] - values[-1]))
    backtests[method], horizon_backtests[method] = summary(one_step), summary(five_year)

# Keep the simple, explainable linear trend unless another method is clearly better
# (lower MAE by more than 0.25 points on BOTH backtests).
MARGIN = 0.25
clearly_better = [m for m in backtests if m != "linear"
                  and backtests[m]["mae"] < backtests["linear"]["mae"] - MARGIN
                  and horizon_backtests[m]["mae"] < horizon_backtests["linear"]["mae"] - MARGIN]
best_method = min(clearly_better, key=lambda m: backtests[m]["mae"]) if clearly_better else "linear"
mae = backtests[best_method]["mae"]

outlook_by_code = {code: None for code in stats}
forecasts = {}
for code in eligible:
    years, values = secondary_points(code)
    latest_year, latest_value = int(years[-1]), float(values[-1])
    slope = float(np.polyfit(years, values, 1)[0])               # currentPace is the linear slope
    fitted = fit_predict(best_method, years, values, years)
    band = max(mae, 1.96 * float(np.std(values - fitted, ddof=1)))
    future_years = list(range(latest_year + 1, TARGET_YEAR + 1)) or [TARGET_YEAR]
    future = fit_predict(best_method, years, values, future_years)
    forecast_2030 = float(fit_predict(best_method, years, values, [TARGET_YEAR])[0])
    needed = (100 - latest_value) / (TARGET_YEAR - latest_year) if latest_year < TARGET_YEAR else 0.0

    if forecast_2030 >= 95 or slope >= needed:
        status = "on_track"
    elif slope <= 0.2:
        status = "stalled"
    else:
        status = "too_slow"

    outlook_by_code[code] = {
        "status": status,
        "forecast2030": num(forecast_2030, 1),
        "low2030": num(max(0, forecast_2030 - band), 1),
        "high2030": num(min(100, forecast_2030 + band), 1),
        "currentPace": num(slope, 2),
        "neededPace": num(needed, 2),
        "latestYear": latest_year,
        "latestValue": num(latest_value, 1),
        "outlookStale": latest_year < 2012,
    }
    trend_years = list(range(int(years[0]), TARGET_YEAR + 1))
    forecasts[code] = {
        "method": best_method,
        "trend": [{"year": y, "value": num(v, 2)} for y, v in zip(trend_years, fit_predict(best_method, years, values, trend_years))],
        "band": [{"year": y, "low": num(max(0, v - band), 2), "high": num(min(100, v + band), 2)} for y, v in zip(future_years, future)],
    }


# ---------------------------------------------------------------------------
# 5. MODEL 3: world out-of-school projection
# ---------------------------------------------------------------------------

world_oos = world_rows.assign(total=world_rows["oos_girls"] + world_rows["oos_boys"]).dropna(subset=["total"])
world_series = world_oos.set_index("year")["total"]


def projection(start, end):
    part = world_series.loc[start:end]
    slope, intercept = np.polyfit(part.index.to_numpy(float), part.to_numpy(float), 1)
    return {"fitYears": [start, end], "perYear": int(round(slope)), "projection2030": int(round(intercept + slope * TARGET_YEAR))}


world_projection = {"trend2013to2019": projection(2013, 2019), "trend2010to2019": projection(2010, 2019),
                    "headline": "trend2013to2019"}


# ---------------------------------------------------------------------------
# 6. Findings (every number computed here)
# ---------------------------------------------------------------------------

frame = pd.DataFrame.from_dict({code: {
    "gap": s["gap"]["value"] if s["gap"] else None,
    "gapYear": s["gap"]["year"] if s["gap"] else None,
    "primary": s["gap"]["primary"] if s["gap"] else None,
    "secondary": s["gap"]["secondary"] if s["gap"] else None,
    "learning": s["learningYears"]["value"] if s["learningYears"] else None,
    "noSchooling": s["noSchoolingPct"]["value"] if s["noSchoolingPct"] else None,
    "gpb": s["girlsPerBoySecondary"]["value"] if s["girlsPerBoySecondary"] else None,
    "gpbYear": s["girlsPerBoySecondary"]["year"] if s["girlsPerBoySecondary"] else None,
    "name": s["name"],
} for code, s in stats.items()}, orient="index")
recent = frame[frame["gapYear"] >= 2010]

peak_year = int(world_series.idxmax())
v_peak, v2013, v2019 = world_series.loc[peak_year], world_series.loc[2013], world_series.loc[2019]

# Girls' share of world out-of-school children, earliest year vs 2019.
first_world_year = int(world_oos["year"].min())
girls_share = lambda year: float(world_oos.set_index("year").loc[year, "oos_girls"] / world_oos.set_index("year").loc[year, "total"] * 100)

gpb_recent = frame[frame["gpbYear"] >= 2010].dropna(subset=["gpb"])
lowest_ratios = gpb_recent.nsmallest(10, "gpb")

with_gap = frame.dropna(subset=["gap"])
no_oos = sorted((stats[code]["name"] for code in stats if stats[code]["outOfSchool"] is None))
learn_2018 = panel[panel["year"] == 2018].set_index("code")["learning"]
learn_2020 = panel[panel["year"] == 2020].set_index("code")["learning"]
same_2018_2020 = (pd.concat([learn_2018, learn_2020], axis=1, keys=["y2018", "y2020"]).dropna())
carried = int((same_2018_2020["y2018"] == same_2018_2020["y2020"]).sum())

status_counts = pd.Series([o["status"] for o in outlook_by_code.values() if o]).value_counts()

findings = {
    "note": "Correlations are associations, not causes. Each finding lists its sample size (n).",
    "stalledProgress": {
        "peak": {"year": peak_year, "value": int(v_peak)},
        "y2013": int(v2013),
        "y2019": int(v2019),
        "perYearBefore2013": int(round((v2013 - v_peak) / (2013 - peak_year))),
        "perYearAfter2013": int(round((v2019 - v2013) / (2019 - 2013))),
        "projection2030": world_projection["trend2013to2019"]["projection2030"],
        "series": [{"year": int(y), "value": int(v)} for y, v in world_series.loc[1990:].items()],
        "method": f"World row. Yearly change = straight-line change from the peak ({peak_year}) to 2013, and from 2013 to 2019.",
    },
    "secondaryBottleneck": {
        "gapVsSecondary": spearman(recent["gap"], recent["secondary"]),
        "gapVsPrimary": spearman(recent["gap"], recent["primary"]),
        "n": int(len(recent)),
        "highPrimaryLowSecondary": [
            {"code": code, "name": row["name"], "primary": num(row["primary"], 1), "secondary": num(row["secondary"], 1), "year": int(row["gapYear"])}
            for code, row in recent[(recent["primary"] > 90) & (recent["secondary"] < 36)].sort_values("secondary").iterrows()
        ],
        "sample": "Countries whose latest same-year primary and secondary data is from 2010 or later.",
    },
    "leavingAndLearning": {
        "secondaryVsLearning": spearman(recent["secondary"], recent["learning"]),
        "scatter": [{"code": code, "name": row["name"], "secondary": num(row["secondary"], 1), "learningYears": num(row["learning"], 2)}
                    for code, row in recent.dropna(subset=["learning"]).iterrows()],
    },
    "genderSeparate": {
        "gpbVsGap": spearman(frame["gpb"], frame["gap"]),
        "gpbVsLearning": spearman(frame["gpb"], frame["learning"]),
        "gpbVsNoSchooling": spearman(frame["gpb"], frame["noSchooling"]),
        "lowestRatios": [{"code": code, "name": row["name"], "value": num(row["gpb"], 2), "year": int(row["gpbYear"])} for code, row in lowest_ratios.iterrows()],
        "countriesAbove105": int((gpb_recent["gpb"] > 1.05).sum()),
        "nRecent": int(len(gpb_recent)),
        "girlsShareOutOfSchool": {"first": {"year": first_world_year, "pct": num(girls_share(first_world_year), 1)},
                                  "y2019": {"year": 2019, "pct": num(girls_share(2019), 1)}},
    },
    "outlook2030": {
        "onTrack": int(status_counts.get("on_track", 0)),
        "tooSlow": int(status_counts.get("too_slow", 0)),
        "stalled": int(status_counts.get("stalled", 0)),
        "n": int(status_counts.sum()),
    },
    "dataGaps": {
        "noOutOfSchoolData": {"count": len(no_oos), "names": no_oos},
        "gapBefore2010Share": num((with_gap["gapYear"] < 2010).mean() * 100, 1),
        "gapCountries": int(len(with_gap)),
        "learning2020Equals2018": carried,
        "learning2020And2018Both": int(len(same_2018_2020)),
    },
}


# ---------------------------------------------------------------------------
# 7. Write the files
# ---------------------------------------------------------------------------

OUT.mkdir(parents=True, exist_ok=True)
write_json(OUT / "country-stats.json", list(stats.values()))

series_dir = OUT / "series"
if series_dir.exists():
    shutil.rmtree(series_dir)
for code in stats:
    rows = panel[(panel["code"] == code) & (panel["year"] >= SERIES_FROM)]
    years = []
    for _, row in rows.iterrows():
        entry = {
            "year": int(row["year"]),
            "primary": num(row["primary"], 2), "secondary": num(row["secondary"], 2), "gap": num(row["gap"], 2),
            "outOfSchool": {"total": int(row["oos_total"]), "girls": int(row["oos_girls"]), "boys": int(row["oos_boys"])} if pd.notna(row["oos_total"]) else None,
            "learningYears": num(row["learning"], 2),
        }
        if any(entry[key] is not None for key in ("primary", "secondary", "gap", "outOfSchool", "learningYears")):
            years.append(entry)
    write_json(series_dir / f"{code}.json", {"code": code, "name": stats[code]["name"], "years": years,
                                               "outlook": {**outlook_by_code[code], **forecasts[code]} if outlook_by_code[code] else None})

write_json(OUT / "analysis.json", {
    "types": {
        "method": "KMeans on standardized features (gap, learning-adjusted years, no-schooling share, girls per boy in secondary)",
        "features": FEATURES,
        "k": chosen_k,
        "silhouette": {str(k): num(fit["silhouette"], 3) for k, fit in fits.items()},
        "n": int(len(cluster_table)),
        "sample": "Countries whose gap is from 2010 or later and that have all four features.",
        "types": types_out,
        "byCountry": type_by_code,
    },
    "outlook": {
        "method": best_method,
        "methodsTried": {m: {"oneStep": backtests[m], "fiveYearHorizon": horizon_backtests[m]} for m in backtests},
        "selectionRule": f"Linear unless another method has a lower MAE by more than {MARGIN} points on both the one-step and the 5-year-horizon backtest.",
        "backtest": backtests[best_method],
        "horizonBacktest": horizon_backtests[best_method],
        "eligibleRule": "At least 5 secondary enrolment points since 2000.",
        "statusRules": "on_track if forecast2030 >= 95 or current pace >= needed pace; stalled if current pace <= 0.2 points/yr; otherwise too_slow. outlookStale if the latest point is before 2012.",
        "band": "± the larger of the backtest MAE and 1.96 × the country's residual standard deviation.",
        "byCountry": outlook_by_code,
    },
    "worldProjection": world_projection,
})
write_json(OUT / "findings.json", findings)

# world.json keeps the keys the current UI reads, plus the projection.
point = lambda row, keys: {key: (int(row[col]) if col.startswith("oos") or col == "total" else num(row[col])) if pd.notna(row[col]) else None for key, col in keys.items()}
write_json(OUT / "world.json", {
    "out_of_school_world": [{"year": int(r["year"]), "total": int(r["total"]), "girls": int(r["oos_girls"]), "boys": int(r["oos_boys"])} for _, r in world_oos.iterrows()],
    "enrolment_world": [{"year": int(r["year"]), **point(r, {"primary_f": "primary_f", "primary_m": "primary_m", "secondary_f": "secondary_f", "secondary_m": "secondary_m", "tertiary_f": "tertiary_f", "tertiary_m": "tertiary_m"})}
                        for _, r in world_rows.iterrows() if pd.notna(r[["primary_f", "secondary_f", "tertiary_f"]]).any()],
    "no_formal_education_pct_world": [{"year": int(r["year"]), "value": num(r["no_schooling"])} for _, r in world_rows.iterrows() if pd.notna(r["no_schooling"])],
    "learning_adjusted_years_groups": {name: [{"year": int(r["year"]), "value": num(r["learning"])} for _, r in rows.iterrows()]
                                       for name, rows in groups.dropna(subset=["learning"]).sort_values("year").groupby("name")},
    "out_of_school_projection": world_projection,
})


# LEGACY files for the current UI (same numbers, old field names). Removed once the UI moves over.
def legacy(s):
    as_old = lambda f: {"value": f["value"], "year": f["year"]} if f else None
    gap = s["gap"]
    return {
        "code": s["code"], "name": s["name"],
        "learning_adjusted_years": {**as_old(s["learningYears"]), "rank": s["learningYears"]["rank"], "of": s["learningYears"]["of"]} if s["learningYears"] else None,
        "no_formal_education_pct": as_old(s["noSchoolingPct"]),
        "primary_net_enrolment": as_old(s["primary"]),
        "secondary_net_enrolment": as_old(s["secondary"]),
        "primary_minus_secondary_pts": {"value": gap["value"], "year": gap["year"], "primary": gap["primary"], "secondary": gap["secondary"], "rank": gap["rank"], "of": gap["of"]} if gap else None,
        "secondary_girls_per_boy": as_old(s["girlsPerBoySecondary"]),
        "tertiary_women_per_man": as_old(s["girlsPerBoyTertiary"]),
        "out_of_school": {"total": s["outOfSchool"]["value"], "girls": s["outOfSchool"]["girls"], "boys": s["outOfSchool"]["boys"], "year": s["outOfSchool"]["year"]} if s["outOfSchool"] else None,
    }


write_json(OUT / "countries.json", [legacy(s) for s in stats.values()])
legacy_series = {}
for code, rows in panel.groupby("code"):
    legacy_series[code] = {
        "out_of_school": [{"year": int(r["year"]), "total": int(r["oos_total"]), "boys": int(r["oos_boys"]), "girls": int(r["oos_girls"])} for _, r in rows.iterrows() if pd.notna(r["oos_total"])],
        "enrolment": [{"year": int(r["year"]), **point(r, {"primary_f": "primary_f", "primary_m": "primary_m", "secondary_f": "secondary_f", "secondary_m": "secondary_m", "tertiary_f": "tertiary_f", "tertiary_m": "tertiary_m"})}
                      for _, r in rows.iterrows() if pd.notna(r[["primary_f", "secondary_f", "tertiary_f", "primary_m", "secondary_m", "tertiary_m"]]).any()],
        "learning_adjusted_years": [{"year": int(r["year"]), "value": num(r["learning"])} for _, r in rows.iterrows() if pd.notna(r["learning"])],
        "no_formal_education_pct": [{"year": int(r["year"]), "value": num(r["no_schooling"])} for _, r in rows.iterrows() if pd.notna(r["no_schooling"])],
    }
write_json(OUT / "series.json", legacy_series)


# ---------------------------------------------------------------------------
# 8. Report and sanity checks (fail loudly)
# ---------------------------------------------------------------------------

print(f"Countries: {len(stats)}  |  series files: {len(stats)}  |  output: {OUT}")
print(f"Model 1  k={chosen_k}  silhouette k3={fits[3]['silhouette']:.3f} k4={fits[4]['silhouette']:.3f}  n={len(cluster_table)}")
for t in types_out:
    print(f"   {t['emoji']} {t['label']:<24} n={t['count']:<3} means {t['means']}")
print(f"Model 2  method={best_method}")
for m in backtests:
    print(f"   {m:<13} one-step MAE {backtests[m]['mae']} median {backtests[m]['median']} n {backtests[m]['n']}  |  5-year horizon MAE {horizon_backtests[m]['mae']} median {horizon_backtests[m]['median']} n {horizon_backtests[m]['n']}")
print(f"         outlook counts {dict(status_counts)}")
print(f"Model 3  world 2030: 2013-2019 trend {world_projection['trend2013to2019']['projection2030']:,}  |  2010-2019 trend {world_projection['trend2010to2019']['projection2030']:,}")
f1, f2, f3, f4 = findings["stalledProgress"], findings["secondaryBottleneck"], findings["leavingAndLearning"], findings["genderSeparate"]
print(f"Finding 1  peak {f1['peak']['value']:,} ({f1['peak']['year']}), 2013 {f1['y2013']:,}, 2019 {f1['y2019']:,}, per year before/after 2013: {f1['perYearBefore2013']:,} / {f1['perYearAfter2013']:,}")
print(f"Finding 2  gap~secondary {f2['gapVsSecondary']}  gap~primary {f2['gapVsPrimary']}  n={f2['n']}  examples {len(f2['highPrimaryLowSecondary'])}")
print(f"Finding 3  secondary~learning {f3['secondaryVsLearning']}")
print(f"Finding 4  gpb~gap {f4['gpbVsGap']} ~learning {f4['gpbVsLearning']} ~noSchooling {f4['gpbVsNoSchooling']}  lowest {f4['lowestRatios'][0]}  above 1.05: {f4['countriesAbove105']}  girls share {f4['girlsShareOutOfSchool']}")
print(f"Finding 6  no OOS data: {findings['dataGaps']['noOutOfSchoolData']['count']}  gap before 2010: {findings['dataGaps']['gapBefore2010Share']}%  learning 2020==2018: {carried}")

problems = []


def check(label, actual, expected, tolerance):
    ok = actual is not None and abs(actual - expected) <= tolerance
    print(f"   {'OK  ' if ok else 'FAIL'} {label}: {actual} (expected ≈ {expected} ± {tolerance})")
    if not ok:
        problems.append(label)


print("Sanity checks")
moz, moz_outlook = stats["MOZ"], outlook_by_code["MOZ"]
check("Mozambique primary", moz["gap"]["primary"], 91.5, 0.1)
check("Mozambique secondary", moz["gap"]["secondary"], 19.3, 0.1)
check("Mozambique gap", moz["gap"]["value"], 72.2, 0.1)
check("Mozambique gap year", moz["gap"]["year"], 2015, 0)
check("Mozambique secondary pace", moz_outlook["currentPace"], 1.3, 0.15)
check("Mozambique forecast 2030", moz_outlook["forecast2030"], 41, 3)
check("Mozambique needed pace", moz_outlook["neededPace"], 5.4, 0.1)
status_ok = moz_outlook["status"] == "too_slow"
print(f"   {'OK  ' if status_ok else 'FAIL'} Mozambique status: {moz_outlook['status']} (expected too_slow)")
if not status_ok:
    problems.append("Mozambique status")
world_ok = int(world_series.loc[2019]) == 257_042_220
print(f"   {'OK  ' if world_ok else 'FAIL'} World out of school 2019: {int(world_series.loc[2019]):,} (expected 257,042,220)")
if not world_ok:
    problems.append("World 2019")

if problems:
    raise SystemExit("Sanity checks failed: " + ", ".join(problems))
print("All sanity checks passed.")
