#!/usr/bin/env python3
"""Generate the self-contained Part 3 Explore section from the original CSV."""

from __future__ import annotations

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CSV_PATH = ROOT / "data" / "college_town_home_sales.csv"
HTML_PATH = ROOT / "index.html"
MARKUP_PATH = ROOT / "scripts" / "explore_markup.html"
STYLE_PATH = ROOT / "scripts" / "explore_styles.css"
RUNTIME_PATH = ROOT / "scripts" / "explore_runtime.js"
BEGIN = "<!-- BEGIN GENERATED EXPLORE -->"
END = "<!-- END GENERATED EXPLORE -->"
CSS_BEGIN = "/* BEGIN GENERATED EXPLORE CSS */"
CSS_END = "/* END GENERATED EXPLORE CSS */"
INTRO = '<p class="intro">Compare sale prices, days on market, property taxes, and distance to campus across 18 cities and 11 campus areas.</p>'


def number_or_none(value: str, kind):
    return kind(value) if value.strip() else None


def main() -> None:
    with CSV_PATH.open(newline="", encoding="utf-8-sig") as handle:
        source = list(csv.DictReader(handle))
    labels = sorted({f"{row['city']}, {row['state']}" for row in source})
    city_index = {label: index for index, label in enumerate(labels)}
    states = sorted({row["state"] for row in source})
    years = sorted({int(row["sale_date"][:4]) for row in source if row["sale_date"]})
    bedrooms = sorted({int(row["beds"]) for row in source if row["beds"]})
    areas = [int(row["living_area_sqft"]) for row in source if row["living_area_sqft"]]
    records = []
    seen = set()
    for row in source:
        listing_id = row["listing_id"]
        if listing_id in seen:
            raise ValueError(f"Duplicate listing_id: {listing_id}")
        seen.add(listing_id)
        garage = row["has_garage"].strip()
        garage_value = int(garage) if garage in {"0", "1"} else None
        records.append([
            listing_id,
            city_index[f"{row['city']}, {row['state']}"] ,
            row["sale_date"],
            int(row["sale_price"]),
            int(row["beds"]),
            number_or_none(row["living_area_sqft"], int),
            garage_value,
            number_or_none(row["latitude"], float),
            number_or_none(row["longitude"], float),
        ])

    payload = {
        "cities": labels,
        "states": states,
        "years": years,
        "bedrooms": bedrooms,
        "areaMax": max(areas),
        "records": records,
    }
    json_data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    markup = MARKUP_PATH.read_text(encoding="utf-8").replace("__EXPLORE_DATA__", json_data)
    runtime = RUNTIME_PATH.read_text(encoding="utf-8").strip()
    markup = markup.replace("__EXPLORE_RUNTIME__", runtime)
    block = f"{BEGIN}\n{markup}\n{END}"

    html = HTML_PATH.read_text(encoding="utf-8")
    if BEGIN in html and END in html:
        start = html.index(BEGIN)
        end = html.index(END, start) + len(END)
        html = html[:start] + block + html[end:]
    else:
        if html.count(INTRO) != 1:
            raise ValueError("Expected the original Part 1 introduction exactly once")
        html = html.replace(INTRO, INTRO + "\n\n" + block, 1)

    css = STYLE_PATH.read_text(encoding="utf-8").strip()
    css_block = f"{CSS_BEGIN}\n{css}\n{CSS_END}"
    if CSS_BEGIN in html and CSS_END in html:
        start = html.index(CSS_BEGIN)
        end = html.index(CSS_END, start) + len(CSS_END)
        html = html[:start] + css_block + html[end:]
    else:
        html = html.replace("  </style>", f"    {css_block}\n  </style>", 1)

    required_homepage = (
        "<title>College-Town Home Sales Explorer</title>",
        "<h1>College-Town Home Sales Explorer</h1>",
        INTRO,
        'href="#explore"', 'href="#q1"', 'href="#insights"', 'href="#data-methods"',
        'id="explore"', 'id="q1"', 'id="insights"', 'id="data-methods"',
    )
    missing = [piece for piece in required_homepage if piece not in html]
    if missing:
        raise AssertionError(f"Regenerated page lost approved homepage anchors or copy: {missing}")
    if 'id="price-chart"' in html or "How the medians were calculated" in html:
        raise AssertionError("The removed duplicate Part 1 chart or methods block returned")
    if 'class="eyebrow">College-town housing</p>' in html or '<p class="eyebrow">Part 3</p>' in markup:
        raise AssertionError("A removed page label returned during Explore generation")

    HTML_PATH.write_text(html, encoding="utf-8")
    print(f"Built Explore with {len(records):,} unique listing_id records, {len(labels)} cities, {len(states)} states, {len(years)} sale years, and {max(areas):,} sq ft maximum living area.")
    print(f"Embedded Explore data: {len(json_data):,} bytes; output: {HTML_PATH.stat().st_size:,} bytes.")


if __name__ == "__main__":
    main()
