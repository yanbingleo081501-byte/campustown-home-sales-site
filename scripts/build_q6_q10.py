#!/usr/bin/env python3
"""Build Q6's fixed summary and embed the source fields used by Q7–Q10."""

from __future__ import annotations

import csv
import html
import json
from collections import defaultdict
from datetime import date
from decimal import Decimal, ROUND_CEILING, ROUND_HALF_UP
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CSV_PATH = ROOT / "data" / "college_town_home_sales.csv"
HTML_PATH = ROOT / "index.html"
JS_PATH = ROOT / "scripts" / "q6_q10_interactions.js"
START = "<!-- BEGIN GENERATED Q6-Q10 -->"
END = "<!-- END GENERATED Q6-Q10 -->"
LOW = 10_000
HIGH = 5_000_000
DAY_ZERO = date(1970, 1, 1).toordinal()


def money(value: Decimal | int, places: int = 2) -> str:
    q = Decimal(1).scaleb(-places)
    rounded = Decimal(value).quantize(q, rounding=ROUND_HALF_UP)
    return f"${rounded:,.{places}f}"


def percent(value: Decimal) -> str:
    return f"{value.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP):,.2f}%"


def day(value: str) -> int | None:
    return (date.fromisoformat(value) - date(1970, 1, 1)).days if value else None


def svg_q6(ordered: list[tuple[str, dict[str, object]]], maximum: Decimal) -> str:
    left, right = 540, 1260
    top, row = 40, 31
    scale_max = (maximum * Decimal("1.1")).quantize(Decimal("0.5"), rounding=ROUND_CEILING)
    if scale_max <= 0:
        scale_max = Decimal("0.5")
    chunks = [
        '<svg id="q6-chart" viewBox="0 0 1420 450" role="img" aria-labelledby="q6-chart-title q6-chart-desc">',
        '<title id="q6-chart-title">Annual property-tax burden by campus area</title>',
        '<desc id="q6-chart-desc">Horizontal bars compare annual property tax totals with sale price totals across all 11 campus areas, under the stated eligibility rules.</desc>',
        '<g class="chart-data">',
    ]
    for i in range(5):
        value = scale_max * i / 4
        x = left + float(value / scale_max) * (right - left)
        chunks.append(
            f'<line class="gridline" x1="{x:.2f}" y1="34" x2="{x:.2f}" y2="375" />'
            f'<text class="axis-label" x="{x:.2f}" y="397" text-anchor="middle">{percent(value)}</text>'
        )
    chunks.append('<text class="axis-title" x="900" y="425" text-anchor="middle">Annual property-tax burden (%)</text><text class="axis-title" x="16" y="210" text-anchor="middle" transform="rotate(-90 16 210)">Campus area</text>')
    for i, (name, stats) in enumerate(ordered):
        y = top + i * row
        burden = stats["burden"]
        width = float(burden / scale_max) * (right - left)
        name_html = html.escape(name)
        chunks.append(
            f'<text class="bar-label" x="525" y="{y+15}" text-anchor="end">{name_html}</text>'
            f'<rect class="bar{" highlighted" if i == 0 or i == len(ordered)-1 else ""}" x="{left}" y="{y}" width="{width:.3f}" height="18" rx="4" tabindex="0" aria-label="{name_html}: {percent(burden)}">'
            f'<title>{name_html}: {percent(burden)}</title></rect>'
            f'<text class="bar-value" x="{min(left+width+8, 1350):.2f}" y="{y+15}">{percent(burden)}</text>'
        )
    chunks.append("</g></svg>")
    return "\n".join(chunks)


def q6_section(stats: dict[str, dict[str, object]]) -> str:
    ordered = sorted(stats.items(), key=lambda item: (-item[1]["burden"], item[0]))
    highest = max(item["burden"] for item in stats.values())
    lowest = min(item["burden"] for item in stats.values())
    winners = [html.escape(name) for name, value in ordered if value["burden"] == highest]
    lowest_names = [html.escape(name) for name, value in ordered if value["burden"] == lowest]
    high_text = ", ".join(f"<strong>{name}</strong>" for name in winners)
    low_text = ", ".join(f"<strong>{name}</strong>" for name in lowest_names)
    answer = (
        f"Highest tax burden: {high_text} at <strong>{percent(highest)}</strong>. "
        f"Lowest: {low_text} at <strong>{percent(lowest)}</strong>."
    )
    rows = []
    for name, value in ordered:
        row_class = ' class="highlight-row"' if value["burden"] in (highest, lowest) else ""
        rows.append(
            f'<tr{row_class}>'
            f'<td>{html.escape(name)}</td><td>{value["count"]:,}</td>'
            f'<td>{money(value["tax"])}</td><td>{money(value["price"], 0)}</td>'
            f'<td>{percent(value["burden"])}</td></tr>'
        )
    table = (
        '<div class="table-wrap"><table id="q6-table"><thead><tr>'
        '<th scope="col">Campus area</th><th scope="col">Eligible sales</th>'
        '<th scope="col">Annual tax total</th><th scope="col">Sale-price total</th>'
        '<th scope="col">Tax burden</th></tr></thead><tbody>'
        + "".join(rows)
        + "</tbody></table></div>"
    )
    mobile_rows = []
    scale_max = max(highest * Decimal("1.1"), Decimal("0.5")).quantize(Decimal("0.5"), rounding=ROUND_CEILING)
    for name, value in ordered:
        width = max(0.0, min(100.0, float(value["burden"] / scale_max * 100)))
        mobile_rows.append(
            f'<div class="mobile-bar-row" role="listitem"><div class="mobile-bar-heading">'
            f'<span>{html.escape(name)}</span><strong>{percent(value["burden"])}</strong></div>'
            f'<span class="mobile-bar-track"><span class="mobile-bar-fill{" answer" if value["burden"] in (highest, lowest) else ""}" style="width:{width:.3f}%"></span></span></div>'
        )
    mobile_chart = (
        '<div class="responsive-mobile-chart mobile-bar-chart" role="list" aria-label="Annual property-tax burden by campus area">'
        '<p class="mobile-chart-axis-title">Annual property-tax burden (%)</p>'
        + "".join(mobile_rows)
        + "</div>"
    )
    return f'''<section class="card analysis" id="q6" aria-labelledby="q6-title">
  <div class="card-head">
    <p class="eyebrow">Q6</p>
    <h2 id="q6-title">Annual property-tax burden by campus area</h2>
    <p class="answer">{answer}</p>
    <p class="hint">All rows meeting the fixed rules are included: sale price from $10,000 through $5,000,000, inclusive; annual tax greater than zero and strictly below 10% of sale price. Burden = total annual tax ÷ total sale price for the same eligible sales.</p>
  </div>
  <div class="chart-scroll"><figure><div class="desktop-chart">{svg_q6(ordered, highest)}</div>{mobile_chart}</figure></div>
  {table}
</section>'''


def select_options(name: str, values: list[str], selected: str) -> str:
    return "".join(
        f'<option value="{html.escape(value, quote=True)}"{" selected" if value == selected else ""}>{html.escape(value)}</option>'
        for value in values
    )


def interactive_shell(meta: dict[str, object]) -> str:
    city_options = meta["cities"]
    city_keys = [c["label"] for c in city_options]
    universities = meta["universities"]
    bedroom_values = [str(value) for value in meta["bedrooms"]]
    years = [str(value) for value in meta["years"]]
    q7_beds = "3" if "3" in bedroom_values else bedroom_values[0]
    q9_city = "Davis, CA" if "Davis, CA" in city_keys else city_keys[0]
    q9_year = "2025" if "2025" in years else years[-1]
    q10_university = str(meta["q10_default_university"])
    return f'''<section class="card analysis" id="q7" aria-labelledby="q7-title">
  <div class="card-head">
    <p class="eyebrow">Q7</p><h2 id="q7-title">Lowest median sale price for an exact bedroom count</h2>
    <p class="hint">Valid-price sales ($10,000–$5,000,000, inclusive) with exactly the selected number of bedrooms.</p>
    <div class="question-controls"><label for="q7-beds">Exact bedrooms<select id="q7-beds">{select_options("beds", bedroom_values, q7_beds)}</select></label></div>
    <p class="answer interactive-answer" id="q7-answer" aria-live="polite">Calculating results…</p>
  </div>
  <div class="chart-scroll"><figure><div class="desktop-chart"><svg id="q7-chart" viewBox="0 0 1120 560" role="img" aria-label="Median sale price by city for selected bedroom count"></svg></div><div id="q7-mobile-chart" class="responsive-mobile-chart mobile-bar-chart" role="list" aria-live="polite"></div></figure></div>
  <div class="table-wrap" id="q7-table"></div>
</section>

<section class="card analysis" id="q8" aria-labelledby="q8-title">
  <div class="card-head">
    <p class="eyebrow">Q8</p><h2 id="q8-title">Shortest median days on market within a price range</h2>
    <p class="hint">Valid-price sales with both list_date and contract_date. Prices are limited to $10,000–$5,000,000, and entered endpoints are inclusive.</p>
    <div class="question-controls">
      <label for="q8-min">Minimum price ($)<input id="q8-min" type="number" min="10000" max="5000000" step="1000" value="10000" inputmode="numeric"></label>
      <label for="q8-max">Maximum price ($)<input id="q8-max" type="number" min="10000" max="5000000" step="1000" value="5000000" inputmode="numeric"></label>
    </div>
    <p class="answer interactive-answer" id="q8-answer" aria-live="polite">Calculating results…</p>
  </div>
  <div class="chart-scroll no-scroll-chart"><div id="q8-chart" class="dotplot" role="group" aria-label="Median days on market dot plot by city"></div></div>
  <div class="table-wrap" id="q8-table"></div>
</section>

<section class="card analysis" id="q9" aria-labelledby="q9-title">
  <div class="card-head">
    <p class="eyebrow">Q9</p><h2 id="q9-title">Monthly sales for a selected city and year</h2>
    <p class="hint">All records with a sale_date are counted; no sale-price filter is applied. Months without recorded sales remain visible as zero.</p>
    <div class="question-controls">
      <label for="q9-city">City<select id="q9-city">{select_options("city", city_keys, q9_city)}</select></label>
      <label for="q9-year">Sale year<select id="q9-year">{select_options("year", years, q9_year)}</select></label>
    </div>
    <p class="answer interactive-answer" id="q9-answer" aria-live="polite">Calculating results…</p>
  </div>
  <div class="chart-scroll no-scroll-chart"><div id="q9-chart" class="monthly-chart" role="group" aria-label="Monthly sale counts for selected city and year"></div></div>
  <div class="table-wrap" id="q9-table"></div>
</section>

<section class="card analysis" id="q10" aria-labelledby="q10-title">
  <div class="card-head">
    <p class="eyebrow">Q10</p><h2 id="q10-title">Distance to campus for a buyer’s budget</h2>
    <p class="hint">Valid-price sales in the selected campus area, at or below the budget and with at least the selected bedroom count. Budget and bedroom limits are inclusive.</p>
    <div class="question-controls">
      <label for="q10-campus">Campus area<select id="q10-campus">{select_options("campus", universities, q10_university)}</select></label>
      <label for="q10-budget">Maximum budget ($)<input id="q10-budget" type="number" min="0" max="5000000" step="10000" value="500000" inputmode="numeric"></label>
      <label for="q10-beds">Minimum bedrooms<select id="q10-beds">{select_options("bedrooms", bedroom_values, "3" if "3" in bedroom_values else bedroom_values[0])}</select></label>
    </div>
    <p class="answer interactive-answer" id="q10-answer" aria-live="polite">Calculating results…</p>
  </div>
  <div class="chart-scroll no-scroll-chart"><div id="q10-chart" class="histogram-chart" role="group" aria-label="Distance-to-campus histogram for matching sales"></div></div>
  <div class="table-wrap" id="q10-table"></div>
</section>'''


def read_source() -> tuple[list[dict[str, str]], dict[str, object]]:
    with CSV_PATH.open(newline="", encoding="utf-8-sig") as source:
        rows = list(csv.DictReader(source))
    ids = [row["listing_id"] for row in rows]
    if len(ids) != len(set(ids)):
        raise ValueError("listing_id must be unique; duplicate records found")
    city_keys = sorted({(row["city"], row["state"]) for row in rows})
    universities = sorted({row["university"] for row in rows})
    if len(rows) != 35_442 or len(city_keys) != 18 or len(universities) != 11:
        raise ValueError(f"Unexpected source shape: {len(rows)} rows, {len(city_keys)} cities, {len(universities)} campuses")
    valid = [row for row in rows if LOW <= int(row["sale_price"]) <= HIGH]
    if sum(int(row["sale_price"]) == LOW for row in valid) != 4:
        raise AssertionError("All $10,000 endpoint sales should be valid")
    if sum(int(row["sale_price"]) == HIGH for row in valid) != 2:
        raise AssertionError("All $5,000,000 endpoint sales should be valid")

    q6: dict[str, dict[str, object]] = defaultdict(lambda: {"count": 0, "tax": Decimal(0), "price": 0})
    for row in rows:
        price = int(row["sale_price"])
        tax_text = row["tax_annual_amount"].strip()
        if not LOW <= price <= HIGH or not tax_text:
            continue
        tax = Decimal(tax_text)
        if tax <= 0 or tax >= Decimal(price) * Decimal("0.10"):
            continue
        group = q6[row["university"]]
        group["count"] += 1
        group["tax"] += tax
        group["price"] += price
    for university in universities:
        value = q6[university]
        value["burden"] = value["tax"] / Decimal(value["price"]) * Decimal(100)
    if len(q6) != 11 or sum(value["count"] for value in q6.values()) != 34_683:
        raise AssertionError("Q6 eligibility totals changed; inspect price and tax filters")

    city_values = [{"city": city, "state": state, "label": f"{city}, {state}"} for city, state in city_keys]
    city_index = {key: i for i, key in enumerate(city_keys)}
    university_index = {name: i for i, name in enumerate(universities)}
    bedroom_values = sorted({int(row["beds"]) for row in rows if row["beds"].strip()})
    years = sorted({int(row["sale_date"][:4]) for row in rows if row["sale_date"]})
    records = []
    q10_counts: dict[str, int] = defaultdict(int)
    for row in rows:
        price = int(row["sale_price"])
        beds = int(row["beds"]) if row["beds"].strip() else None
        if LOW <= price <= HIGH and price <= 500_000 and beds is not None and beds >= 3:
            q10_counts[row["university"]] += 1
        records.append([
            row["listing_id"],
            city_index[(row["city"], row["state"])],
            university_index[row["university"]],
            price,
            beds,
            day(row["list_date"]),
            day(row["contract_date"]),
            day(row["sale_date"]),
            float(row["miles_to_campus"]) if row["miles_to_campus"].strip() else None,
        ])
    default_university = max(universities, key=lambda name: (q10_counts[name], name))
    meta = {
        "cities": city_values,
        "universities": universities,
        "bedrooms": bedroom_values,
        "years": years,
        "q10_default_university": default_university,
        "records": records,
    }
    return rows, {"q6": q6, "meta": meta, "valid_count": len(valid)}


def build() -> None:
    _, computed = read_source()
    page = HTML_PATH.read_text(encoding="utf-8")
    if page.count(START) != 1 or page.count(END) != 1:
        raise ValueError("index.html must contain exactly one Q6–Q10 marker pair")
    js = JS_PATH.read_text(encoding="utf-8").strip()
    meta = computed["meta"]
    payload = json.dumps(meta, separators=(",", ":"), ensure_ascii=False)
    generated = (
        q6_section(computed["q6"])
        + "\n\n"
        + interactive_shell(meta)
        + '\n\n<script id="q6-q10-data" type="application/json">'
        + payload
        + "</script>\n<script>\n"
        + js
        + "\n</script>"
    )
    start = page.index(START) + len(START)
    end = page.index(END)
    page = page[:start] + "\n\n" + generated + "\n\n" + page[end:]
    if len({row[0] for row in meta["records"]}) != 35_442:
        raise AssertionError("The embedded data must preserve unique listing_id keys")
    if 'fetch(' in js or '<script src=' in page:
        raise AssertionError("Q7–Q10 must use the embedded records and inline script")
    HTML_PATH.write_text(page, encoding="utf-8")
    highest = max(value["burden"] for value in computed["q6"].values())
    lowest = min(value["burden"] for value in computed["q6"].values())
    print(
        f"Built Q6–Q10 from {len(meta['records']):,} unique listing_id records; "
        f"Q6={len(computed['q6'])} campuses / 34,683 eligible sales; "
        f"Q7–Q10 embed {len(payload):,} bytes of source fields; "
        f"Q6 burden range {percent(lowest)}–{percent(highest)}."
    )


if __name__ == "__main__":
    build()
