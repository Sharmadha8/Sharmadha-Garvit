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

    # Each comparison uses one year. A later row may update another indicator.
    for point in series["enrolment"]:
        year = point["year"]
        primary_f, primary_m = point["primary_f"], point["primary_m"]
        secondary_f, secondary_m = point["secondary_f"], point["secondary_m"]
        tertiary_f, tertiary_m = point["tertiary_f"], point["tertiary_m"]

        if None not in (primary_f, primary_m, secondary_f, secondary_m):
            primary = (primary_f + primary_m) / 2
            secondary = (secondary_f + secondary_m) / 2
            summary["primary_net_enrolment"] = {"value": primary, "year": year}
            summary["secondary_net_enrolment"] = {"value": secondary, "year": year}
            summary["primary_minus_secondary_pts"] = {"value": primary - secondary, "year": year}

        if secondary_f is not None and secondary_m is not None and secondary_m > 0:
            summary["secondary_girls_per_boy"] = {"value": secondary_f / secondary_m, "year": year}

        if tertiary_f is not None and tertiary_m is not None and tertiary_m > 0:
            summary["tertiary_women_per_man"] = {"value": tertiary_f / tertiary_m, "year": year}

    return summary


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

    output_folder.mkdir(parents=True, exist_ok=True)
    for name, data in (("countries", countries), ("series", by_country), ("world", world)):
        path = output_folder / f"{name}.json"
        path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    print(f"Built education data for {len(countries)} countries in public/data.")


if __name__ == "__main__":
    main()
