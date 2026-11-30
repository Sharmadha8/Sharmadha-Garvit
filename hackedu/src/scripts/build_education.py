"""Build the JSON files that the EcoScope globe reads in offline mode."""

import csv
import json
from pathlib import Path


app_folder = Path(__file__).resolve().parents[2]
csv_folder = app_folder.parent / "analysis" / "data"
output_folder = app_folder / "public" / "data"

# Each source feeds one of the existing country series in the app.
sources = {
    "learning_adjusted_years": "learning_adjusted_years.csv",
    "no_formal_education_pct": "basic_edu_share.csv",
    "enrolment": "gender_edu_gap.csv",
    "out_of_school": "out_of_school_children.csv",
}


def read_rows(filename):
    with (csv_folder / filename).open(newline="", encoding="utf-8-sig") as file:
        rows = csv.reader(file)
        next(rows)  # Start after the column names.
        for name, code, year, *cells in rows:
            # Keep blanks as None so an actual zero stays visible.
            values = [float(cell) if cell.strip() else None for cell in cells]
            yield name, code, int(year), values


def observation(metric, year, values):
    if metric == "enrolment":
        tertiary_f, tertiary_m, secondary_m, secondary_f, primary_f, primary_m = values
        return {
            "year": year,
            "primary_f": primary_f, "primary_m": primary_m,
            "secondary_f": secondary_f, "secondary_m": secondary_m,
            "tertiary_f": tertiary_f, "tertiary_m": tertiary_m,
        }

    if metric == "out_of_school":
        boys, girls = values
        total = None
        if boys is not None and girls is not None:
            total = int(boys + girls)
        return {
            "year": year,
            "total": total,
            "boys": int(boys) if boys is not None else None,
            "girls": int(girls) if girls is not None else None,
        }

    return {"year": year, "value": values[0]}


def latest_value(points):
    return next((point for point in reversed(points) if point["value"] is not None), None)


def mean(a, b):
    return tidy((a + b) / 2)


def tidy(number):
    # Round derived values so floating-point noise (19.277945000000003) stays out of the JSON.
    return round(number, 4)


def country_summary(code, name, series):
    summary = {
        "code": code,
        "name": name,
        "learning_adjusted_years": latest_value(series["learning_adjusted_years"]),
        "no_formal_education_pct": latest_value(series["no_formal_education_pct"]),
        "primary_net_enrolment": None,
        "secondary_net_enrolment": None,
        "primary_minus_secondary_pts": None,
        "secondary_girls_per_boy": None,
        "tertiary_women_per_man": None,
        "out_of_school": next(
            (point for point in reversed(series["out_of_school"]) if point["total"] is not None),
            None,
        ),
    }

    # Rows are sorted by year, so a later valid row replaces an earlier one.
    # Each indicator keeps its own latest year; they can differ.
    for point in series["enrolment"]:
        year = point["year"]
        primary_f, primary_m = point["primary_f"], point["primary_m"]
        secondary_f, secondary_m = point["secondary_f"], point["secondary_m"]
        tertiary_f, tertiary_m = point["tertiary_f"], point["tertiary_m"]
        has_primary = primary_f is not None and primary_m is not None
        has_secondary = secondary_f is not None and secondary_m is not None

        if has_primary:
            summary["primary_net_enrolment"] = {"value": mean(primary_f, primary_m), "year": year}
        if has_secondary:
            summary["secondary_net_enrolment"] = {"value": mean(secondary_f, secondary_m), "year": year}

        # The gap compares both levels from one year, so it needs all four rates.
        # The two rates are stored with it, so the report can draw same-year bars.
        if has_primary and has_secondary:
            primary = mean(primary_f, primary_m)
            secondary = mean(secondary_f, secondary_m)
            summary["primary_minus_secondary_pts"] = {
                "value": tidy(primary - secondary),
                "year": year,
                "primary": primary,
                "secondary": secondary,
            }

        # A zero or missing denominator gives no ratio.
        if has_secondary and secondary_m > 0:
            summary["secondary_girls_per_boy"] = {"value": tidy(secondary_f / secondary_m), "year": year}

        if tertiary_f is not None and tertiary_m is not None and tertiary_m > 0:
            summary["tertiary_women_per_man"] = {"value": tidy(tertiary_f / tertiary_m), "year": year}

    return summary


def add_ranks(countries, field, highest_first):
    """Store { rank, of } on each country's observation.

    Competition ranking: equal values share a rank and the next rank skips
    (1, 2, 2, 4). `of` is the number of countries with a value.
    """
    values = [country[field]["value"] for country in countries if country[field] is not None]
    for country in countries:
        observation = country[field]
        if observation is None:
            continue
        if highest_first:
            ahead = sum(1 for value in values if value > observation["value"])
        else:
            ahead = sum(1 for value in values if value < observation["value"])
        observation["rank"] = ahead + 1
        observation["of"] = len(values)


def main():
    names = {}
    by_country = {}
    world = {
        "out_of_school_world": [],
        "enrolment_world": [],
        "learning_adjusted_years_groups": {},
        "no_formal_education_pct_world": [],
    }

    for metric, filename in sources.items():
        for name, code, year, values in read_rows(filename):
            point = observation(metric, year, values)
            if code == "OWID_WRL" and metric != "learning_adjusted_years":
                world[f"{metric}_world"].append(point)
            if not code or (code.startswith("OWID_") and code != "OWID_KOS"):
                if metric == "learning_adjusted_years":
                    world["learning_adjusted_years_groups"].setdefault(name, []).append(point)
                continue

            names[code] = name
            series = by_country.setdefault(code, {key: [] for key in sources})
            series[metric].append(point)

    countries = []
    for code, series in sorted(by_country.items()):
        for points in series.values():
            points.sort(key=lambda point: point["year"])
        summary = country_summary(code, names[code], series)
        if any(value is not None for key, value in summary.items() if key not in ("code", "name")):
            countries.append(summary)

    for key, points in world.items():
        if key == "learning_adjusted_years_groups":
            for group in points.values():
                group.sort(key=lambda point: point["year"])
        else:
            points.sort(key=lambda point: point["year"])

    if not countries or not any(point["total"] is not None for point in world["out_of_school_world"]):
        raise SystemExit("Expected country observations and a valid World total.")

    # Rankings use countries only (aggregates were skipped above).
    add_ranks(countries, "learning_adjusted_years", highest_first=True)
    add_ranks(countries, "primary_minus_secondary_pts", highest_first=True)

    output_folder.mkdir(parents=True, exist_ok=True)
    for name, data in (("countries", countries), ("series", by_country), ("world", world)):
        path = output_folder / f"{name}.json"
        path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    print(f"Built education data for {len(countries)} countries in public/data.")

    # Sanity checks against figures we know from the source files.
    headline = max((p for p in world["out_of_school_world"] if p["total"] is not None), key=lambda p: p["year"])
    print(f"World out of school: {headline['total']:,} in {headline['year']}  (expected 257,042,220 in 2019)")

    mozambique = next((country for country in countries if country["code"] == "MOZ"), None)
    gap = mozambique and mozambique["primary_minus_secondary_pts"]
    if gap:
        print(
            f"Mozambique {gap['year']}: primary {gap['primary']:.1f}%, secondary {gap['secondary']:.1f}%, "
            f"gap {gap['value']:.1f} pp, rank {gap['rank']} of {gap['of']}  (expected 91.5 / 19.3 / 72.2, 2015)"
        )
    else:
        print("Mozambique: no retention gap found")


if __name__ == "__main__":
    main()
