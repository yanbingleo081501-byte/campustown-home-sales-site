#!/usr/bin/env python3
"""Regenerate the static Q1–Q5 analyses in index.html from the source CSV."""

from __future__ import annotations

import csv
import html
import re
from collections import defaultdict
from datetime import date
from fractions import Fraction
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CSV_PATH = ROOT / "data" / "college_town_home_sales.csv"
HTML_PATH = ROOT / "index.html"
START = "<!-- BEGIN GENERATED Q1-Q5 -->"
END = "<!-- END GENERATED Q1-Q5 -->"
LOW_PRICE = 10_000
HIGH_PRICE = 5_000_000


def load_records() -> list[dict[str, str]]:
    by_id: dict[str, dict[str, str]] = {}
    with CSV_PATH.open(newline="", encoding="utf-8-sig") as source:
        for row in csv.DictReader(source):
            listing_id = row["listing_id"]
            if listing_id in by_id:
                raise ValueError(f"Duplicate listing_id: {listing_id}")
            by_id[listing_id] = row
    return list(by_id.values())


def median(values: list[int]) -> Fraction:
    ordered = sorted(values)
    if not ordered:
        raise ValueError("Cannot calculate a median from an empty group")
    mid = len(ordered) // 2
    if len(ordered) % 2:
        return Fraction(ordered[mid])
    return Fraction(ordered[mid - 1] + ordered[mid], 2)


def round_half_up(value: Fraction) -> int:
    """Round a nonnegative fraction to an integer, with .5 rounded upward."""
    if value < 0:
        return -round_half_up(-value)
    return (2 * value.numerator + value.denominator) // (2 * value.denominator)


def fixed(value: Fraction, places: int = 2) -> str:
    """Format a fraction with decimal half-up rounding, without float math."""
    scale = 10**places
    scaled = round_half_up(value * scale)
    whole, remainder = divmod(scaled, scale)
    if places == 0:
        return f"{whole:,}"
    return f"{whole:,}.{remainder:0{places}d}"


def dollars(value: Fraction, places: int = 0) -> str:
    sign = "−" if value < 0 else ""
    return f"{sign}${fixed(abs(value), places)}"


def percent(value: Fraction, places: int = 2, signed: bool = True) -> str:
    sign = "+" if signed and value > 0 else ("−" if value < 0 else "")
    return f"{sign}{fixed(abs(value), places)}%"


def number(value: Fraction, places: int = 2) -> str:
    return fixed(value, places)


def grouped(records: list[dict[str, str]], keys: tuple[str, ...]) -> dict[tuple[str, ...], list[dict[str, str]]]:
    result: dict[tuple[str, ...], list[dict[str, str]]] = defaultdict(list)
    for record in records:
        result[tuple(record[key] for key in keys)].append(record)
    return result


def competition_ranks(values: dict[tuple[str, ...], Fraction]) -> dict[tuple[str, ...], int]:
    ordered = sorted(values, key=lambda key: (-values[key], key))
    ranks: dict[tuple[str, ...], int] = {}
    previous: Fraction | None = None
    rank = 0
    for position, key in enumerate(ordered, 1):
        current = values[key]
        if current != previous:
            rank = position
            previous = current
        ranks[key] = rank
    return ranks


def city_label(key: tuple[str, ...]) -> str:
    return f"{html.escape(key[0])}, {html.escape(key[1])}"


def university_label(name: str) -> str:
    return html.escape(name)


def svg_start(chart_id: str, title: str, description: str, width: int, height: int) -> str:
    title_id = f"{chart_id}-title"
    desc_id = f"{chart_id}-desc"
    return (
        f'<svg id="{chart_id}" viewBox="0 0 {width} {height}" role="img" '
        f'aria-labelledby="{title_id} {desc_id}">\n'
        f'  <title id="{title_id}">{html.escape(title)}</title>\n'
        f'  <desc id="{desc_id}">{html.escape(description)}</desc>\n'
    )


def chart_ticks(x0: float, x1: float, y_top: int, y_bottom: int, values: list[Fraction], labels: list[str]) -> str:
    chunks = []
    span = x1 - x0
    lo, hi = values[0], values[-1]
    for value, label in zip(values, labels):
        x = x0 + float((value - lo) / (hi - lo)) * span if hi != lo else x0
        chunks.append(
            f'<line class="gridline" x1="{x:.2f}" y1="{y_top}" x2="{x:.2f}" y2="{y_bottom}" />'
            f'<text class="axis-label" x="{x:.2f}" y="{y_bottom + 21}" text-anchor="middle">{label}</text>'
        )
    return "\n".join(chunks)


def table(headers: list[str], rows: list[list[str]], highlight: set[int] | None = None, table_id: str | None = None) -> str:
    highlight = highlight or set()
    table_attr = f' id="{table_id}"' if table_id else ""
    head = "".join(f'<th scope="col">{h}</th>' for h in headers)
    body = []
    for index, cells in enumerate(rows):
        row_class = ' class="highlight-row"' if index in highlight else ""
        body.append("<tr" + row_class + ">" + "".join(f'<td data-label="{html.escape(headers[cell_index], quote=True)}">{cell}</td>' for cell_index, cell in enumerate(cells)) + "</tr>")
    return (
        f'<div class="table-wrap"><table{table_attr}><thead><tr>{head}</tr></thead>'
        f'<tbody>{"".join(body)}</tbody></table></div>'
    )


def section(section_id: str, title: str, answer: str, note: str, chart: str, table_html: str, legend: str = "") -> str:
    legend_markup = f"    {legend}\n" if legend else ""
    return f'''<section class="card analysis" id="{section_id}" aria-labelledby="{section_id}-title">
  <div class="card-head">
    <p class="eyebrow">{section_id.upper()}</p>
    <h2 id="{section_id}-title">{title}</h2>
    <p class="answer">{answer}</p>
    <p class="hint">{note}</p>
{legend_markup}  </div>
  <div class="chart-scroll"><figure>{chart}</figure></div>
  {table_html}
</section>'''


def mobile_bar_chart(rows: list[tuple[str, str, float, bool]], axis_title: str, axis_max: float) -> str:
    items = []
    for label, display, value, highlighted in rows:
        width = max(0.0, min(100.0, value / axis_max * 100 if axis_max else 0.0))
        klass = "mobile-bar-fill answer" if highlighted else "mobile-bar-fill"
        items.append(
            f'<div class="mobile-bar-row" role="listitem"><div class="mobile-bar-heading">'
            f'<span>{html.escape(label)}</span><strong>{html.escape(display)}</strong></div>'
            f'<span class="mobile-bar-track"><span class="{klass}" style="width:{width:.3f}%"></span></span></div>'
        )
    return (
        f'<div class="responsive-mobile-chart mobile-bar-chart" role="list" aria-label="{html.escape(axis_title)} by category">'
        f'<p class="mobile-chart-axis-title">{html.escape(axis_title)}</p>{"".join(items)}</div>'
    )


def mobile_diverging_chart(rows: list[tuple[str, str, float, bool]], axis_title: str, axis_extent: float) -> str:
    items = []
    for label, display, value, highlighted in rows:
        width = max(0.0, min(50.0, abs(value) / axis_extent * 50 if axis_extent else 0.0))
        left = 50 - width if value < 0 else 50
        klass = "mobile-diverging-fill answer" if highlighted else "mobile-diverging-fill"
        items.append(
            f'<div class="mobile-diverging-row" role="listitem"><div class="mobile-bar-heading">'
            f'<span>{html.escape(label)}</span><strong>{html.escape(display)}</strong></div>'
            f'<span class="mobile-diverging-track"><span class="mobile-zero" aria-hidden="true"></span>'
            f'<span class="{klass}" style="left:{left:.3f}%;width:{width:.3f}%"></span></span></div>'
        )
    return (
        f'<div class="responsive-mobile-chart mobile-diverging-chart" role="list" aria-label="{html.escape(axis_title)} by category">'
        f'<p class="mobile-chart-axis-title">{html.escape(axis_title)} · zero centered</p>{"".join(items)}</div>'
    )


def mobile_dumbbell_chart(rows: list[tuple[str, int, int]], axis_title: str) -> str:
    ticks = ''.join(
        f'<span class="mobile-rank-tick" style="left:{(rank - 1) / 17 * 100:.3f}%">{rank}</span>'
        for rank in range(1, 19)
    )
    items = []
    for label, old, new in rows:
        old_pos, new_pos = (old - 1) / 17 * 100, (new - 1) / 17 * 100
        left, width = min(old_pos, new_pos), abs(new_pos - old_pos)
        line = f'<i class="mobile-rank-line" style="left:{left:.3f}%;width:{width:.3f}%"></i>' if old != new else ''
        items.append(
            f'<div class="mobile-rank-row" role="listitem" aria-label="{html.escape(label)}: all records rank {old}, valid-price rank {new}">'
            f'<span class="mobile-rank-city">{html.escape(label)}</span><span class="mobile-rank-track">{line}'
            f'<i class="mobile-rank-dot old" style="left:{old_pos:.3f}%" title="All records: rank {old}" tabindex="0" aria-label="All records: rank {old}"></i>'
            f'<i class="mobile-rank-dot valid" style="left:{new_pos:.3f}%" title="Valid prices: rank {new}" tabindex="0" aria-label="Valid prices: rank {new}"></i>'
            f'</span><strong class="mobile-rank-values">{old} → {new}</strong></div>'
        )
    return (
        f'<div class="responsive-mobile-chart mobile-rank-chart" role="list" aria-label="{html.escape(axis_title)} by city">'
        f'<p class="mobile-chart-axis-title">{html.escape(axis_title)}</p>'
        f'<div class="mobile-rank-axis"><span></span><span class="mobile-rank-axis-track">{ticks}</span><span></span></div>'
        f'{"".join(items)}</div>'
    )


def mobile_dot_chart(rows: list[tuple[str, str, float, int, bool]], axis_title: str, axis_max: float) -> str:
    ticks = ''.join(
        f'<span class="mobile-dot-tick" style="left:{tick * 25}%">{tick * axis_max / 4:g}</span>'
        for tick in range(5)
    )
    items = []
    for label, display, value, count, highlighted in rows:
        position = max(0.0, min(100.0, value / axis_max * 100 if axis_max else 0.0))
        klass = "mobile-dot answer" if highlighted else "mobile-dot"
        items.append(
            f'<div class="mobile-dot-row" role="listitem"><div class="mobile-dot-heading">'
            f'<span>{html.escape(label)}</span><strong>{html.escape(display)}</strong></div>'
            f'<span class="mobile-dot-track"><span class="{klass}" style="left:{position:.3f}%" title="{html.escape(label)}: {html.escape(display)}" tabindex="0" aria-label="{html.escape(label)}: {html.escape(display)}"></span>'
            f'</span><small>{count:,} sales with both dates</small></div>'
        )
    return (
        f'<div class="responsive-mobile-chart mobile-dot-chart" role="list" aria-label="{html.escape(axis_title)} by campus area">'
        f'<p class="mobile-chart-axis-title">{html.escape(axis_title)}</p><div class="mobile-dot-axis">{ticks}</div>{"".join(items)}</div>'
    )


def responsive_chart(svg: str, mobile: str) -> str:
    return f'<div class="desktop-chart">{svg}</div>{mobile}'


def build_page(records: list[dict[str, str]]) -> tuple[str, dict[str, object]]:
    valid = [r for r in records if LOW_PRICE <= int(r["sale_price"]) <= HIGH_PRICE]
    lower_boundary = sum(int(r["sale_price"]) == LOW_PRICE for r in records)
    upper_boundary = sum(int(r["sale_price"]) == HIGH_PRICE for r in records)
    included_lower = sum(int(r["sale_price"]) == LOW_PRICE for r in valid)
    included_upper = sum(int(r["sale_price"]) == HIGH_PRICE for r in valid)
    below_lower = sum(int(r["sale_price"]) < LOW_PRICE for r in records)
    above_upper = sum(int(r["sale_price"]) > HIGH_PRICE for r in records)
    if (included_lower, included_upper) != (lower_boundary, upper_boundary):
        raise AssertionError("The inclusive valid-price boundary rule did not retain both endpoints")
    all_city = grouped(records, ("city", "state"))
    valid_city = grouped(valid, ("city", "state"))
    valid_by_university = grouped(valid, ("university",))
    if len(all_city) != 18 or len(valid_city) != 18:
        raise ValueError(f"Expected 18 cities; got {len(all_city)} all-record and {len(valid_city)} valid-price groups")
    if len(valid_by_university) != 11:
        raise ValueError(f"Expected 11 campus areas; got {len(valid_by_university)}")

    # Q1: valid-price city medians.
    q1 = {
        key: {"count": len(rows), "median": median([int(r["sale_price"]) for r in rows])}
        for key, rows in valid_city.items()
    }
    q1_order = sorted(q1, key=lambda key: (-q1[key]["median"], key))
    q1_high = q1[q1_order[0]]["median"]
    q1_high_keys = {key for key in q1_order if q1[key]["median"] == q1_high}
    valid_total = len(valid)

    # Q2: all records, including prices outside the standard valid range.
    q2 = {}
    for key, rows in all_city.items():
        prices = [int(r["sale_price"]) for r in rows]
        mean = Fraction(sum(prices), len(prices))
        med = median(prices)
        q2[key] = {
            "count": len(rows),
            "mean": mean,
            "median": med,
            "gap": (mean - med) / med * 100,
            "under_10k": sum(price < LOW_PRICE for price in prices),
            "over_5m": sum(price > HIGH_PRICE for price in prices),
            "maximum": max(prices),
        }
    q2_order = sorted(q2, key=lambda key: (-q2[key]["gap"], key))
    q2_high = q2[q2_order[0]]["gap"]
    q2_high_keys = {key for key in q2_order if q2[key]["gap"] == q2_high}

    # Q3: exact means and competition ranks, once with all records and once filtered.
    q3_all_means = {
        key: Fraction(sum(int(r["sale_price"]) for r in rows), len(rows))
        for key, rows in all_city.items()
    }
    q3_valid_means = {
        key: Fraction(sum(int(r["sale_price"]) for r in rows), len(rows))
        for key, rows in valid_city.items()
    }
    q3_all_ranks = competition_ranks(q3_all_means)
    q3_valid_ranks = competition_ranks(q3_valid_means)
    q3_order = sorted(q3_all_means, key=lambda key: (q3_all_ranks[key], key))
    q3_moved = [key for key in q3_order if q3_all_ranks[key] != q3_valid_ranks[key]]

    # Q4: valid-price sale medians by campus area and sale_date year.
    q4_prices: dict[str, dict[int, list[int]]] = defaultdict(lambda: {2024: [], 2025: []})
    for record in valid:
        sale_date = record["sale_date"]
        if sale_date:
            parsed = date.fromisoformat(sale_date)
            if parsed.year in (2024, 2025):
                q4_prices[record["university"]][parsed.year].append(int(record["sale_price"]))
    q4 = {}
    for (university,), _ in valid_by_university.items():
        years = q4_prices[university]
        if not years[2024] or not years[2025]:
            raise ValueError(f"Missing 2024 or 2025 valid-price sales for {university}")
        med_2024 = median(years[2024])
        med_2025 = median(years[2025])
        q4[university] = {
            "count_2024": len(years[2024]),
            "median_2024": med_2024,
            "count_2025": len(years[2025]),
            "median_2025": med_2025,
            "change": (med_2025 - med_2024) / med_2024 * 100,
        }
    q4_order = sorted(q4, key=lambda u: (-q4[u]["change"], u))
    q4_max = max(q4[u]["change"] for u in q4)
    q4_max_keys = {u for u in q4 if q4[u]["change"] == q4_max}
    q4_decreased = [u for u in q4_order if q4[u]["change"] < 0]

    # Q5: valid-price days on market, using contract_date minus list_date.
    q5_days: dict[str, list[int]] = defaultdict(list)
    for record in valid:
        if record["list_date"] and record["contract_date"]:
            listed = date.fromisoformat(record["list_date"])
            contracted = date.fromisoformat(record["contract_date"])
            q5_days[record["university"]].append((contracted - listed).days)
    q5 = {university: {"count": len(days), "median": median(days)} for university, days in q5_days.items()}
    if len(q5) != 11:
        raise ValueError(f"Expected 11 campus areas for days on market; got {len(q5)}")
    q5_order = sorted(q5, key=lambda u: (q5[u]["median"], u))
    q5_fast = q5[q5_order[0]]["median"]
    q5_slow = q5[q5_order[-1]]["median"]
    q5_fast_keys = {u for u in q5_order if q5[u]["median"] == q5_fast}
    q5_slow_keys = {u for u in q5_order if q5[u]["median"] == q5_slow}
    q5_total_dates = sum(len(days) for days in q5_days.values())

    # Summaries are derived from the same full-precision results used by charts and tables.
    q1_high_names = ", ".join(city_label(key) for key in q1_order if key in q1_high_keys)
    q1_answer = f"Highest median: <strong>{q1_high_names}</strong> at <strong>{dollars(q1_high)}</strong>."
    q1_rows = [[city_label(key), f"{q1[key]['count']:,}", dollars(q1[key]["median"])] for key in q1_order]
    q1_high_indices = {i for i, key in enumerate(q1_order) if key in q1_high_keys}
    q1_top = 1_000_000
    q1_svg = [svg_start("q1-chart", "Median sale price by city", "Horizontal bars show city medians for valid-price sales, highest to lowest.", 1120, 560)]
    q1_svg.append('<g class="chart-data">')
    q1_svg.append(chart_ticks(250, 1000, 35, 35 + 25 * len(q1_order), [Fraction(0), Fraction(250_000), Fraction(500_000), Fraction(750_000), Fraction(q1_top)], ["$0", "$250k", "$500k", "$750k", "$1m"]))
    q1_svg.append(f'<text class="axis-title" x="625" y="542" text-anchor="middle">Median sale price (USD)</text><text class="axis-title" x="16" y="260" text-anchor="middle" transform="rotate(-90 16 260)">City</text>')
    for i, key in enumerate(q1_order):
        y = 42 + i * 25
        width = float(q1[key]["median"]) / q1_top * 750
        klass = "bar highlighted" if key in q1_high_keys else "bar"
        q1_svg.append(f'<text class="bar-label" x="238" y="{y+13}" text-anchor="end">{city_label(key)}</text><rect class="{klass}" x="250" y="{y}" width="{width:.3f}" height="16" rx="4" tabindex="0" aria-label="{city_label(key)}: median {dollars(q1[key]["median"])}"><title>{city_label(key)}: {dollars(q1[key]["median"])}</title></rect><text class="bar-value" x="{min(250+width+7,1012):.2f}" y="{y+13}">{dollars(q1[key]["median"])}</text>')
    q1_svg.append("</g></svg>")
    q1_mobile = mobile_bar_chart(
        [(city_label(key), dollars(q1[key]["median"]), float(q1[key]["median"]), key in q1_high_keys) for key in q1_order],
        "Median sale price (USD)", float(q1_top),
    )
    q1_section = section(
        "q1", "Median sale price by city", q1_answer,
        f"{len(q1_order)} cities · {valid_total:,} sales priced from $10,000 through $5,000,000, inclusive · whole-dollar display.",
        responsive_chart("\n".join(q1_svg), q1_mobile),
        table(["City", "Valid-price sales", "Median sale price"], q1_rows, q1_high_indices, "q1-table"),
    )

    q2_high_names = ", ".join(city_label(key) for key in q2_order if key in q2_high_keys)
    q2_top = q2[q2_order[0]]
    q2_details = "; ".join(
        f"<strong>{city_label(key)}</strong>: mean <strong>{dollars(q2[key]['mean'], 2)}</strong>, "
        f"median <strong>{dollars(q2[key]['median'], 2)}</strong>, gap <strong>{percent(q2[key]['gap'])}</strong>"
        for key in q2_order if key in q2_high_keys
    )
    q2_answer = (
        f"Largest gap: {q2_details}. "
        f"It has {q2_top['under_10k']} sale{'s' if q2_top['under_10k'] != 1 else ''} below $10,000 and "
        f"{q2_top['over_5m']} above $5,000,000; its highest recorded price is {dollars(Fraction(q2_top['maximum']))}. "
        "Those extreme high prices pull the mean upward much more than the median."
    )
    q2_rows = [[city_label(key), f"{q2[key]['count']:,}", dollars(q2[key]["mean"], 2), dollars(q2[key]["median"], 2), percent(q2[key]["gap"])] for key in q2_order]
    q2_high_indices = {i for i, key in enumerate(q2_order) if key in q2_high_keys}
    q2_max_tick = Fraction(((int(float(q2_high) * 1.15) + 9) // 10) * 10)
    q2_svg = [svg_start("q2-chart", "Mean versus median price gap by city", "Horizontal bars show (mean minus median) divided by median as a percentage, using every sale record.", 1120, 560)]
    q2_svg.append('<g class="chart-data">')
    q2_ticks = [q2_max_tick * i / 4 for i in range(5)]
    q2_svg.append(chart_ticks(250, 1000, 35, 35 + 25 * len(q2_order), q2_ticks, [f"{fixed(t,0)}%" for t in q2_ticks]))
    q2_svg.append(f'<text class="axis-title" x="625" y="542" text-anchor="middle">Mean-versus-median gap (%)</text><text class="axis-title" x="16" y="260" text-anchor="middle" transform="rotate(-90 16 260)">City</text>')
    for i, key in enumerate(q2_order):
        y = 42 + i * 25
        width = float(q2[key]["gap"] / q2_max_tick) * 750
        klass = "bar highlighted" if key in q2_high_keys else "bar"
        q2_svg.append(f'<text class="bar-label" x="238" y="{y+13}" text-anchor="end">{city_label(key)}</text><rect class="{klass}" x="250" y="{y}" width="{width:.3f}" height="16" rx="4" tabindex="0" aria-label="{city_label(key)}: mean-versus-median gap {percent(q2[key]["gap"])}"><title>{city_label(key)}: {percent(q2[key]["gap"])}</title></rect><text class="bar-value" x="{min(250+width+7,1012):.2f}" y="{y+13}">{percent(q2[key]["gap"])}</text>')
    q2_svg.append("</g></svg>")
    q2_mobile = mobile_bar_chart(
        [(city_label(key), percent(q2[key]["gap"]), float(q2[key]["gap"]), key in q2_high_keys) for key in q2_order],
        "Mean-versus-median gap (%)", float(q2_max_tick),
    )
    q2_section = section(
        "q2", "Largest mean-versus-median price gap", q2_answer,
        "All records are included here, including prices outside the $10,000–$5,000,000 range. Gap = (mean − median) / median × 100, calculated at full precision.",
        responsive_chart("\n".join(q2_svg), q2_mobile),
        table(["City", "All sales", "Mean sale price", "Median sale price", "Gap"], q2_rows, q2_high_indices, "q2-table"),
    )

    moved_phrases = []
    for key in q3_moved:
        old, new = q3_all_ranks[key], q3_valid_ranks[key]
        direction = "up" if new < old else "down"
        moved_phrases.append(f"{city_label(key)} moved {direction} from {old} to {new} ({abs(old-new)} position{'s' if abs(old-new) != 1 else ''})")
    q3_movement = "; ".join(moved_phrases) if moved_phrases else "No cities changed rank."
    q3_answer = f"{q3_movement}."
    q3_rows = []
    for key in q3_order:
        changed = q3_all_ranks[key] != q3_valid_ranks[key]
        move = f"{q3_all_ranks[key]} → {q3_valid_ranks[key]}" if changed else "—"
        q3_rows.append([
            city_label(key), f"{len(all_city[key]):,}", dollars(q3_all_means[key], 2), str(q3_all_ranks[key]),
            f"{len(valid_city[key]):,}", dollars(q3_valid_means[key], 2), str(q3_valid_ranks[key]), move,
        ])
    q3_changed_indices = {i for i, key in enumerate(q3_order) if q3_all_ranks[key] != q3_valid_ranks[key]}
    q3_svg = [svg_start("q3-chart", "City mean-price ranking changes", "Dumbbell chart comparing each city's all-record rank with its rank after applying the valid-price range; rank 1 is highest.", 1120, 590)]
    q3_svg.append('<g class="chart-data">')
    x0, x1, q3_top, q3_row = 275, 1020, 45, 26
    for rank in range(1, 19):
        x = x0 + (rank - 1) * (x1 - x0) / 17
        q3_svg.append(f'<line class="gridline" x1="{x:.2f}" y1="34" x2="{x:.2f}" y2="{q3_top+q3_row*len(q3_order)-9}"/><text class="axis-label" x="{x:.2f}" y="{q3_top+q3_row*len(q3_order)+12}" text-anchor="middle">{rank}</text>')
    q3_svg.append(f'<text class="axis-title" x="647" y="558" text-anchor="middle">Mean sale-price rank (1 = highest)</text><text class="axis-title" x="16" y="280" text-anchor="middle" transform="rotate(-90 16 280)">City</text>')
    for i, key in enumerate(q3_order):
        y = q3_top + i * q3_row
        old, new = q3_all_ranks[key], q3_valid_ranks[key]
        old_x = x0 + (old - 1) * (x1 - x0) / 17
        new_x = x0 + (new - 1) * (x1 - x0) / 17
        line = f'<line class="dumbbell-line" x1="{old_x:.2f}" y1="{y+8}" x2="{new_x:.2f}" y2="{y+8}" />' if old != new else ""
        q3_svg.append(f'<text class="bar-label" x="263" y="{y+12}" text-anchor="end">{city_label(key)}</text>{line}<circle class="rank-old" cx="{old_x:.2f}" cy="{y+8}" r="5" tabindex="0" aria-label="{city_label(key)}, all records: rank {old}"><title>All records: rank {old}</title></circle><circle class="rank-valid" cx="{new_x:.2f}" cy="{y+8}" r="5" tabindex="0" aria-label="{city_label(key)}, valid prices: rank {new}"><title>Valid prices: rank {new}</title></circle>')
    q3_svg.append("</g></svg>")
    q3_mobile = mobile_dumbbell_chart(
        [(city_label(key), q3_all_ranks[key], q3_valid_ranks[key]) for key in q3_order],
        "Mean sale-price rank (1 = highest)",
    )
    q3_legend = '<p class="legend"><span class="legend-item"><i class="legend-dot old"></i>All records</span><span class="legend-item"><i class="legend-dot valid"></i>Valid prices ($10,000–$5,000,000)</span><span class="legend-item">Rank 1 is the highest mean</span></p>'
    q3_section = section(
        "q3", "Changes in city rankings by mean sale price", q3_answer,
        "The first ranking uses all records; the second uses the inclusive $10,000–$5,000,000 range. Means and ranks are calculated before display rounding; tied means share a competition rank.",
        responsive_chart("\n".join(q3_svg), q3_mobile),
        table(["City", "All sales", "All-record mean", "All rank", "Valid sales", "Valid-price mean", "Valid rank", "Rank change"], q3_rows, q3_changed_indices, "q3-table"),
        q3_legend,
    )

    q4_increase_names = ", ".join(university_label(u) for u in q4_order if u in q4_max_keys)
    q4_decrease_text = ", ".join(f"{university_label(u)} ({percent(q4[u]['change'])})" for u in q4_order if u in q4_decreased)
    q4_increase_details = "; ".join(
        f"<strong>{university_label(u)}</strong>, from {dollars(q4[u]['median_2024'])} in 2024 "
        f"to {dollars(q4[u]['median_2025'])} in 2025 ({percent(q4[u]['change'])})"
        for u in q4_order if u in q4_max_keys
    )
    q4_answer = (
        f"Largest increase: {q4_increase_details}. "
        f"Areas that decreased: {q4_decrease_text}."
    )
    q4_rows = [[
        university_label(u), f"{q4[u]['count_2024']:,}", dollars(q4[u]['median_2024']),
        f"{q4[u]['count_2025']:,}", dollars(q4[u]['median_2025']), percent(q4[u]['change'])
    ] for u in q4_order]
    q4_high_indices = {i for i, u in enumerate(q4_order) if u in q4_max_keys}
    q4_low = min(q4[u]["change"] for u in q4)
    extent = max(abs(q4_low), abs(q4_max))
    step = Fraction(5)
    axis_extent = Fraction(((int(float(extent) / float(step)) + 1) * 5))
    q4_ticks = [-axis_extent, -axis_extent / 2, Fraction(0), axis_extent / 2, axis_extent]
    q4_svg = [svg_start("q4-chart", "Change in campus-area median sale price, 2024 to 2025", "Diverging bar chart of percentage changes in valid-price median sale prices from 2024 to 2025, centered on zero.", 1220, 430)]
    q4_svg.append('<g class="chart-data">')
    plot_left, plot_right, zero = 445, 1130, 787.5
    y_top, y_bottom = 34, 34 + 31 * len(q4_order)
    for tick in q4_ticks:
        x = zero + float(tick / axis_extent) * ((plot_right - plot_left) / 2)
        q4_svg.append(f'<line class="gridline" x1="{x:.2f}" y1="{y_top}" x2="{x:.2f}" y2="{y_bottom}"/><text class="axis-label" x="{x:.2f}" y="{y_bottom+20}" text-anchor="middle">{percent(tick, 0, signed=False)}</text>')
    q4_svg.append(f'<text class="axis-title" x="787" y="418" text-anchor="middle">Change in median sale price (%)</text><text class="axis-title" x="15" y="210" text-anchor="middle" transform="rotate(-90 15 210)">Campus area</text>')
    for i, u in enumerate(q4_order):
        y = 43 + i * 31
        change = q4[u]["change"]
        width = float(abs(change) / axis_extent) * ((plot_right - plot_left) / 2)
        x = zero - width if change < 0 else zero
        klass = "bar decline" if change < 0 else ("bar highlighted" if u in q4_max_keys else "bar")
        q4_svg.append(f'<text class="bar-label" x="430" y="{y+13}" text-anchor="end">{university_label(u)}</text><rect class="{klass}" x="{x:.2f}" y="{y}" width="{width:.2f}" height="18" rx="4" tabindex="0" aria-label="{university_label(u)}: {percent(change)}"><title>{university_label(u)}: {percent(change)}</title></rect><text class="bar-value" x="{x + width + 7 if change >= 0 else x - 7:.2f}" y="{y+13}" text-anchor="{"start" if change >= 0 else "end"}">{percent(change)}</text>')
    q4_svg.append(f'<line class="zero-line" x1="{zero}" y1="{y_top}" x2="{zero}" y2="{y_bottom}"/></g></svg>')
    q4_mobile = mobile_diverging_chart(
        [(university_label(u), percent(q4[u]["change"]), float(q4[u]["change"]), u in q4_max_keys) for u in q4_order],
        "Change in median sale price (%)", float(axis_extent),
    )
    q4_section = section(
        "q4", "Change in median sale price from 2024 to 2025", q4_answer,
        "Valid-price sales only; year is taken from sale_date. Medians are calculated at full precision; table dollar amounts are rounded to whole dollars.",
        responsive_chart("\n".join(q4_svg), q4_mobile),
        table(["Campus area", "2024 sales", "2024 median", "2025 sales", "2025 median", "Change"], q4_rows, q4_high_indices, "q4-table"),
    )

    fastest_names = ", ".join(university_label(u) for u in q5_order if u in q5_fast_keys)
    slowest_names = ", ".join(university_label(u) for u in q5_order if u in q5_slow_keys)
    q5_answer = f"Fastest: <strong>{fastest_names}</strong> at {number(q5_fast, 1)} days. Slowest: <strong>{slowest_names}</strong> at {number(q5_slow, 1)} days."
    q5_rows = [[university_label(u), f"{q5[u]['count']:,}", f"{number(q5[u]['median'], 1)} days"] for u in q5_order]
    q5_extreme_indices = {i for i, u in enumerate(q5_order) if u in q5_fast_keys or u in q5_slow_keys}
    q5_max = max(q5[u]["median"] for u in q5)
    q5_axis_max = Fraction(((int(float(q5_max) / 5) + 1) * 5))
    q5_ticks = [q5_axis_max * i / 5 for i in range(6)]
    q5_svg = [svg_start("q5-chart", "Median days on market by campus area", "Dot plot of median days from listing to contract for valid-price sales with both dates.", 1220, 430)]
    q5_svg.append('<g class="chart-data">')
    q5_x0, q5_x1 = 445, 1130
    y_top, y_bottom = 34, 34 + 31 * len(q5_order)
    for tick in q5_ticks:
        x = q5_x0 + float(tick / q5_axis_max) * (q5_x1-q5_x0)
        q5_svg.append(f'<line class="gridline" x1="{x:.2f}" y1="{y_top}" x2="{x:.2f}" y2="{y_bottom}"/><text class="axis-label" x="{x:.2f}" y="{y_bottom+20}" text-anchor="middle">{number(tick, 0)}</text>')
    q5_svg.append(f'<text class="axis-title" x="787" y="418" text-anchor="middle">Median days on market (days)</text><text class="axis-title" x="15" y="210" text-anchor="middle" transform="rotate(-90 15 210)">Campus area</text>')
    for i, u in enumerate(q5_order):
        y = 43 + i * 31
        x = q5_x0 + float(q5[u]["median"] / q5_axis_max) * (q5_x1-q5_x0)
        extreme = u in q5_fast_keys or u in q5_slow_keys
        klass = "dot extreme-dot" if extreme else "dot"
        q5_svg.append(f'<text class="bar-label" x="430" y="{y+13}" text-anchor="end">{university_label(u)}</text><circle class="{klass}" cx="{x:.2f}" cy="{y+9}" r="6" tabindex="0" aria-label="{university_label(u)}: median {number(q5[u]["median"],1)} days; {q5[u]["count"]:,} sales"><title>{university_label(u)}: median {number(q5[u]["median"],1)} days; n={q5[u]["count"]:,}</title></circle><text class="bar-value" x="{x+10:.2f}" y="{y+13}">{number(q5[u]["median"],1)} d</text>')
    q5_svg.append("</g></svg>")
    q5_mobile = mobile_dot_chart(
        [(university_label(u), f'{number(q5[u]["median"], 1)} days', float(q5[u]["median"]), q5[u]["count"], u in q5_fast_keys or u in q5_slow_keys) for u in q5_order],
        "Median days on market (days)", float(q5_axis_max),
    )
    q5_section = section(
        "q5", "Median days on market by campus area", q5_answer,
        "Valid-price sales with both list_date and contract_date. Days are contract_date minus list_date; missing dates are excluded.",
        responsive_chart("\n".join(q5_svg), q5_mobile),
        table(["Campus area", "Sales with both dates", "Median days on market"], q5_rows, q5_extreme_indices, "q5-table"),
    )

    return "\n\n".join([q1_section, q2_section, q3_section, q4_section, q5_section]), {
        "source_rows": len(records), "valid_rows": valid_total, "cities": len(all_city),
        "campuses_q4": len(q4), "campuses_q5": len(q5), "q1": q1, "q2": q2,
        "q3_all_ranks": q3_all_ranks, "q3_valid_ranks": q3_valid_ranks,
        "q3_moved": q3_moved, "q4": q4, "q5": q5,
        "q1_high_keys": q1_high_keys, "q2_high_keys": q2_high_keys,
        "q4_max_keys": q4_max_keys, "q4_decreased": q4_decreased,
        "q5_fast_keys": q5_fast_keys, "q5_slow_keys": q5_slow_keys, "q5_total_dates": q5_total_dates,
        "lower_boundary": lower_boundary, "upper_boundary": upper_boundary,
        "below_lower": below_lower, "above_upper": above_upper,
    }


def verify_generated(page: str, stats: dict[str, object]) -> None:
    from html.parser import HTMLParser

    class Counts(HTMLParser):
        def __init__(self) -> None:
            super().__init__()
            self.section: str | None = None
            self.svg_id: str | None = None
            self.tbody_depth = 0
            self.rows: dict[str, int] = defaultdict(int)
            self.table_id: str | None = None
            self.in_table_body = False
            self.current_row: list[str] | None = None
            self.current_cell: list[str] | None = None
            self.table_rows: dict[str, list[list[str]]] = defaultdict(list)
            self.current_svg_text: str | None = None
            self.svg_text_parts: list[str] = []
            self.chart_labels: dict[str, list[str]] = defaultdict(list)
            self.chart_values: dict[str, list[str]] = defaultdict(list)
            self.current_svg_title = False
            self.svg_title_parts: list[str] = []
            self.chart_titles: dict[str, list[str]] = defaultdict(list)
            self.bars: dict[str, int] = defaultdict(int)
            self.dots: dict[str, int] = defaultdict(int)
            self.labels: dict[str, int] = defaultdict(int)
            self.script_count = 0

        def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
            a = dict(attrs)
            if tag == "table":
                self.table_id = a.get("id")
            elif tag == "tbody":
                self.in_table_body = True
            elif tag == "tr" and self.table_id and self.in_table_body:
                self.current_row = []
            elif tag == "td" and self.current_row is not None:
                self.current_cell = []
            if tag == "section" and a.get("id") in {"q1", "q2", "q3", "q4", "q5"}:
                self.section = str(a["id"])
            elif tag == "svg":
                self.svg_id = a.get("id")
            elif tag == "script" and self.section:
                self.script_count += 1
            elif tag == "tr" and self.section and self.tbody_depth:
                self.rows[self.section] += 1
            elif tag == "tbody":
                self.tbody_depth += 1
            elif tag == "rect" and self.svg_id and self.section:
                klass = (a.get("class") or "").split()
                if self.section in {"q1", "q2", "q4"} and "bar" in klass:
                    self.bars[self.section] += 1
            elif tag == "circle" and self.svg_id and self.section:
                self.dots[self.section] += 1
            elif tag == "text" and self.svg_id and self.section:
                klass = (a.get("class") or "").split()
                if "bar-label" in klass:
                    self.labels[self.section] += 1
                    self.current_svg_text = "label"
                    self.svg_text_parts = []
                elif "bar-value" in klass:
                    self.current_svg_text = "value"
                    self.svg_text_parts = []
            elif tag == "title" and self.svg_id and self.section and "id" not in a:
                self.current_svg_title = True
                self.svg_title_parts = []

        def handle_endtag(self, tag: str) -> None:
            if tag == "td" and self.current_cell is not None and self.current_row is not None:
                self.current_row.append("".join(self.current_cell).strip())
                self.current_cell = None
            elif tag == "tr" and self.current_row is not None and self.table_id:
                self.table_rows[self.table_id].append(self.current_row)
                self.current_row = None
            elif tag == "tbody" and self.tbody_depth:
                self.tbody_depth -= 1
                self.in_table_body = False
            elif tag == "table":
                self.table_id = None
            elif tag == "svg":
                self.svg_id = None
            elif tag == "section" and self.section:
                self.section = None
            elif tag == "text" and self.current_svg_text and self.section:
                captured = "".join(self.svg_text_parts).strip()
                if captured:
                    target = self.chart_labels if self.current_svg_text == "label" else self.chart_values
                    target[self.section].append(captured)
                self.current_svg_text = None
                self.svg_text_parts = []
            elif tag == "title" and self.current_svg_title and self.section:
                self.chart_titles[self.section].append("".join(self.svg_title_parts).strip())
                self.current_svg_title = False
                self.svg_title_parts = []

        def handle_data(self, data: str) -> None:
            if self.current_cell is not None:
                self.current_cell.append(data)
            if self.current_svg_text:
                self.svg_text_parts.append(data)
            if self.current_svg_title:
                self.svg_title_parts.append(data)

    counts = Counts()
    counts.feed(page)
    if counts.script_count:
        raise AssertionError("Q1–Q5 static page unexpectedly contains scripts")
    for q in ("q1", "q2", "q3"):
        if counts.rows[q] != 18:
            raise AssertionError(f"{q.upper()} has {counts.rows[q]} rows, expected 18")
    for q in ("q4", "q5"):
        if counts.rows[q] != 11:
            raise AssertionError(f"{q.upper()} has {counts.rows[q]} rows, expected 11")
    expected_labels = {"q1": 18, "q2": 18, "q3": 18, "q4": 11, "q5": 11}
    for q, expected in expected_labels.items():
        if counts.labels[q] != expected:
            raise AssertionError(f"{q.upper()} has {counts.labels[q]} chart labels, expected {expected}")
    for q in ("q1", "q2", "q4"):
        expected = 18 if q in {"q1", "q2"} else 11
        if counts.bars[q] != expected:
            raise AssertionError(f"{q.upper()} has {counts.bars[q]} bars, expected {expected}")
    if counts.dots["q3"] != 36:
        raise AssertionError(f"Q3 has {counts.dots['q3']} dumbbell endpoints, expected 36")
    if counts.dots["q5"] != 11:
        raise AssertionError(f"Q5 has {counts.dots['q5']} points, expected 11")
    if stats["source_rows"] != 35_442 or stats["cities"] != 18 or stats["campuses_q4"] != 11 or stats["campuses_q5"] != 11:
        raise AssertionError("Dataset row, city, or campus totals do not match the expected counts")
    if stats["valid_rows"] != stats["source_rows"] - stats["below_lower"] - stats["above_upper"]:
        raise AssertionError("Valid-price count does not match the inclusive price range")
    def cell_int(value: str) -> int:
        return int(re.sub(r"[^0-9]", "", value))
    q1_valid_total = sum(cell_int(row[1]) for row in counts.table_rows["q1-table"])
    q2_all_total = sum(cell_int(row[1]) for row in counts.table_rows["q2-table"])
    q3_all_total = sum(cell_int(row[1]) for row in counts.table_rows["q3-table"])
    q3_valid_total = sum(cell_int(row[4]) for row in counts.table_rows["q3-table"])
    if q1_valid_total != stats["valid_rows"] or q3_valid_total != stats["valid_rows"]:
        raise AssertionError("Q1 or Q3 valid-price table counts do not match the filtered CSV total")
    if q2_all_total != stats["source_rows"] or q3_all_total != stats["source_rows"]:
        raise AssertionError("Q2 or Q3 all-record table counts do not include every CSV record")
    if stats["q5_total_dates"] != sum(cell_int(row[1]) for row in counts.table_rows["q5-table"]):
        raise AssertionError("Q5 sample counts do not match valid-price records with both dates")

    table_to_chart = {"q1": "q1-table", "q2": "q2-table", "q3": "q3-table", "q4": "q4-table", "q5": "q5-table"}
    for q, table_id in table_to_chart.items():
        names = [row[0] for row in counts.table_rows[table_id]]
        if counts.chart_labels[q] != names:
            raise AssertionError(f"{q.upper()} chart category order differs from its table")
    if counts.chart_titles["q1"] != [f"{row[0]}: {row[2]}" for row in counts.table_rows["q1-table"]]:
        raise AssertionError("Q1 chart median labels differ from the summary table")
    if counts.chart_titles["q2"] != [f"{row[0]}: {row[4]}" for row in counts.table_rows["q2-table"]]:
        raise AssertionError("Q2 chart gap labels differ from the city table")
    q3_expected_titles = [title for row in counts.table_rows["q3-table"] for title in (f"All records: rank {row[3]}", f"Valid prices: rank {row[6]}")]
    if counts.chart_titles["q3"] != q3_expected_titles:
        raise AssertionError("Q3 dumbbell ranks differ from the city table")
    if counts.chart_titles["q4"] != [f"{row[0]}: {row[5]}" for row in counts.table_rows["q4-table"]]:
        raise AssertionError("Q4 chart changes differ from the campus table")
    q5_expected_titles = [f"{row[0]}: median {row[2].removesuffix(' days')} days; n={row[1]}" for row in counts.table_rows["q5-table"]]
    if counts.chart_titles["q5"] != q5_expected_titles:
        raise AssertionError("Q5 chart medians or sample counts differ from the campus table")

    def q_section(q: str) -> str:
        begin = page.index(f'<section class="card analysis" id="{q}"')
        finish = page.index("</section>", begin)
        return page[begin:finish]

    q1_order = sorted(stats["q1"], key=lambda key: (-stats["q1"][key]["median"], key))
    q1_top = stats["q1"][q1_order[0]]["median"]
    q1_top_keys = [key for key in q1_order if stats["q1"][key]["median"] == q1_top]
    q1_expected = "Highest median: " + ", ".join(f"<strong>{city_label(key)}</strong> at <strong>{dollars(q1_top)}</strong>" for key in q1_top_keys) + "."
    if q1_expected not in q_section("q1"):
        raise AssertionError("Q1 written answer does not match the highest chart/table median")
    q2_expected_keys = sorted(stats["q2"], key=lambda key: (-stats["q2"][key]["gap"], key))
    q2_top_gap = stats["q2"][q2_expected_keys[0]]["gap"]
    q2_top_keys = [key for key in q2_expected_keys if stats["q2"][key]["gap"] == q2_top_gap]
    q2_details = "; ".join(f"<strong>{city_label(key)}</strong>: mean <strong>{dollars(stats['q2'][key]['mean'], 2)}</strong>, median <strong>{dollars(stats['q2'][key]['median'], 2)}</strong>, gap <strong>{percent(stats['q2'][key]['gap'])}</strong>" for key in q2_top_keys)
    if f"Largest gap: {q2_details}." not in q_section("q2"):
        raise AssertionError("Q2 written answer does not match its highest gap chart/table row")
    q3_order = sorted(stats["q3_all_ranks"], key=lambda key: (stats["q3_all_ranks"][key], key))
    q3_moves = []
    for key in q3_order:
        old, new = stats["q3_all_ranks"][key], stats["q3_valid_ranks"][key]
        if old != new:
            direction = "up" if new < old else "down"
            positions = abs(old - new)
            q3_moves.append(f"{city_label(key)} moved {direction} from {old} to {new} ({positions} position{'s' if positions != 1 else ''})")
    if ("; ".join(q3_moves) if q3_moves else "No cities changed rank.") + "." not in q_section("q3"):
        raise AssertionError("Q3 written rank changes do not match the dumbbell chart/table")
    q4_changes = stats["q4"]
    q4_largest = max(item["change"] for item in q4_changes.values())
    q4_winners = [u for u, item in sorted(q4_changes.items()) if item["change"] == q4_largest]
    for u in q4_winners:
        expected = f"<strong>{university_label(u)}</strong>, from {dollars(q4_changes[u]['median_2024'])} in 2024 to {dollars(q4_changes[u]['median_2025'])} in 2025 ({percent(q4_largest)})"
        if expected not in q_section("q4"):
            raise AssertionError("Q4 written largest increase does not match its diverging bar/table")
    for u, item in q4_changes.items():
        if item["change"] < 0 and f"{university_label(u)} ({percent(item['change'])})" not in q_section("q4"):
            raise AssertionError("Q4 written decrease list does not match its diverging bar/table")
    q5_changes = stats["q5"]
    q5_fast = min(item["median"] for item in q5_changes.values())
    q5_slow = max(item["median"] for item in q5_changes.values())
    q5_fast_names = ", ".join(university_label(u) for u, item in sorted(q5_changes.items()) if item["median"] == q5_fast)
    q5_slow_names = ", ".join(university_label(u) for u, item in sorted(q5_changes.items()) if item["median"] == q5_slow)
    q5_expected = f"Fastest: <strong>{q5_fast_names}</strong> at {number(q5_fast, 1)} days. Slowest: <strong>{q5_slow_names}</strong> at {number(q5_slow, 1)} days."
    if q5_expected not in q_section("q5"):
        raise AssertionError("Q5 written fastest/slowest answer does not match the dot plot/table")


def main() -> None:
    records = load_records()
    generated, stats = build_page(records)
    page = HTML_PATH.read_text(encoding="utf-8")
    if page.count(START) != 1 or page.count(END) != 1:
        raise ValueError("index.html must contain exactly one generated-content marker pair")
    start = page.index(START) + len(START)
    end = page.index(END)
    page = page[:start] + "\n\n" + generated + "\n\n" + page[end:]
    verify_generated(page, stats)
    HTML_PATH.write_text(page, encoding="utf-8")
    print(
        f"Built and checked Q1–Q5 from {len(records):,} source records: "
        f"Q1–Q3={stats['cities']} cities, Q4–Q5=11 campus areas, "
        f"valid-price records={stats['valid_rows']:,}; excluded <${LOW_PRICE:,}={stats['below_lower']}, "
        f">${HIGH_PRICE:,}={stats['above_upper']}; included boundary sales "
        f"${LOW_PRICE:,}={stats['lower_boundary']}, ${HIGH_PRICE:,}={stats['upper_boundary']}; "
        f"Q5 both-date records={stats['q5_total_dates']:,}."
    )


if __name__ == "__main__":
    main()
