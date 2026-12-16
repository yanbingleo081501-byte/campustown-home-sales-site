/* Dependency-free interaction checks for the generated inline Q7–Q10 script. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("index.html", "utf8");
const jsonMatch = html.match(/<script id="q6-q10-data" type="application\/json">([\s\S]*?)<\/script>/);
const q6DataEnd = jsonMatch ? html.indexOf("</script>", jsonMatch.index) + "</script>".length : -1;
const jsMatch = q6DataEnd >= 0 ? html.slice(q6DataEnd).match(/<script>\s*([\s\S]*?)<\/script>/) : null;
assert.ok(jsonMatch && jsMatch, "inline data and interaction script must be present");
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
assert.match(html, /id="q8-chart" class="dotplot"/);
assert.match(html, /id="q10-chart" class="histogram-chart"/);
assert.match(css, /\.no-scroll-chart\s*\{\s*overflow:\s*visible/);
assert.match(css, /\.dotplot\s*\{[^}]*min-width:\s*0/s);
assert.match(css, /\.histogram-chart\s*\{[^}]*min-width:\s*0/s);
assert.match(css, /@media\s*\(max-width:\s*600px\)/);
assert.match(css, /\.monthly-chart\s*\{[^}]*min-width:\s*0/s);
const data = JSON.parse(jsonMatch[1]);
const q6Start = html.indexOf('<section class="card analysis" id="q6"');
const q6End = html.indexOf("</section>", q6Start);
const q6Html = html.slice(q6Start, q6End);
assert.equal((q6Html.match(/<rect class="bar/g) || []).length, 11, "Q6 chart should show all 11 campuses");
assert.equal((q6Html.match(/<tr(?:\s|>)/g) || []).length - 1, 11, "Q6 table should show 11 campus rows");
const recordedControls = new Set();

class Element {
  constructor(value = "") {
    this.value = value;
    this.className = "";
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.style = { setProperty(name, value) { this[name] = value; } };
    this.classList = { add: () => {} };
    this._textContent = "";
    this._innerHTML = "";
  }
  get textContent() { return this._textContent; }
  set textContent(value) { this._textContent = String(value); this._innerHTML = ""; }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(value) { this._innerHTML = String(value); this._textContent = ""; }
  setAttribute(name, value) { this.attributes[name] = value; }
  appendChild(element) { this.children.push(element); return element; }
  replaceChildren(...elements) { this.children = elements; }
  addEventListener(type, listener) { this.listeners[type] = listener; }
  dispatch(type) { assert.ok(this.listeners[type], `missing ${type} listener`); this.listeners[type](); }
}

const defaults = {
  "q7-beds": "3",
  "q8-min": "10000",
  "q8-max": "5000000",
  "q9-city": "Davis, CA",
  "q9-year": "2025",
  "q10-campus": "University of Florida",
  "q10-budget": "500000",
  "q10-beds": "3",
};
const nodes = new Map(Object.entries(defaults).map(([id, value]) => [id, new Element(value)]));
for (const id of [
  "q6-q10-data", "q7-answer", "q7-chart", "q7-table", "q8-answer", "q8-chart", "q8-table",
  "q9-answer", "q9-chart", "q9-table", "q10-answer", "q10-chart", "q10-table",
]) nodes.set(id, new Element());
nodes.get("q6-q10-data").textContent = jsonMatch[1];
const document = {
  getElementById(id) {
    recordedControls.add(id);
    if (!nodes.has(id)) nodes.set(id, new Element());
    return nodes.get(id);
  },
  createElement: () => new Element(),
};
const context = { document, Intl, Date, Number, Set, Map, Math, Error, JSON };
vm.runInNewContext(jsMatch[1], context, { timeout: 10_000 });

function answer(id) {
  const element = nodes.get(id);
  return element.innerHTML || element.textContent;
}
function tableBodyRows(id) {
  return nodes.get(id).children[0].children[1].children;
}
function q8ChartRows(target = nodes) {
  return target.get("q8-chart").children[2].children;
}
function histogramParts(target = nodes) {
  const chart = target.get("q10-chart");
  if (chart.children[0]?.className === "histogram-empty") return { empty: chart.children[0] };
  const plot = chart.children[2].children[0];
  return { plot, bins: plot.children[0].children, medianLine: plot.children[1] };
}
function monthCells(target = nodes) {
  const chart = target.get("q9-chart");
  const plot = chart.children[2].children[0];
  return plot.children.filter((child) => child.attributes["data-month"]);
}
function median(values) {
  const ordered = [...values].sort((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2;
}
const usd = (value) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
const oneDecimal = (value) => new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
const twoDecimals = (value) => new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
const validPrice = (row) => row[3] >= 10000 && row[3] <= 5000000;

const initial = {
  q7: answer("q7-answer"), q8: answer("q8-answer"), q9: answer("q9-answer"), q10: answer("q10-answer"),
};
assert.equal(tableBodyRows("q7-table").length, 18, "Q7 should show all 18 cities");
assert.equal(tableBodyRows("q8-table").length, 18, "Q8 should show all 18 cities");
assert.equal(nodes.get("q8-chart").children[0].textContent, "Median days on market (days)", "Q8 should label its x-axis");
assert.equal(q8ChartRows().length, 18, "Q8 dot plot should show all 18 cities");
assert.equal(tableBodyRows("q9-table").length, 12, "Q9 should show all 12 months");
assert.equal(monthCells().length, 12, "Q9 chart should show all 12 months");
assert.match(initial.q7, /3 bedrooms/);
assert.match(initial.q8, /Shortest median/);
assert.match(initial.q9, /2025/);
assert.match(initial.q10, /matching sales/);
const q7InitialGroups = new Map();
for (const row of data.records.filter((row) => validPrice(row) && row[4] === 3)) {
  const label = data.cities[row[1]].label;
  if (!q7InitialGroups.has(label)) q7InitialGroups.set(label, []);
  q7InitialGroups.get(label).push(row[3]);
}
const q7Lowest = Math.min(...[...q7InitialGroups.values()].map(median));
assert.ok(initial.q7.includes(usd(q7Lowest)), "Q7 answer should report the independently computed lowest median");
for (const [city, prices] of q7InitialGroups) {
  assert.ok(initial.q7.includes(city) || median(prices) !== q7Lowest, "Q7 answer should list every tied lowest city");
}
const q8InitialGroups = new Map();
for (const row of data.records.filter((row) => validPrice(row) && row[5] !== null && row[6] !== null)) {
  const label = data.cities[row[1]].label;
  if (!q8InitialGroups.has(label)) q8InitialGroups.set(label, []);
  q8InitialGroups.get(label).push(row[6] - row[5]);
}
const q8Lowest = Math.min(...[...q8InitialGroups.values()].map(median));
assert.ok(initial.q8.includes(`${oneDecimal(q8Lowest)} days`), "Q8 answer should match an independent days-on-market median");
for (const [city, days] of q8InitialGroups) {
  assert.ok(initial.q8.includes(city) || median(days) !== q8Lowest, "Q8 answer should list every tied shortest city");
}
const initialDotRows = q8ChartRows();
const initialDotMedians = initialDotRows.map((row) => row.attributes["data-median"] === "" ? null : Number(row.attributes["data-median"]));
const initialDotValues = initialDotMedians.filter((value) => value !== null);
assert.deepEqual(initialDotValues, [...initialDotValues].sort((a, b) => a - b), "Q8 cities should sort from shortest to longest median");
const q8AxisMax = Number(nodes.get("q8-chart").attributes["data-axis-max"]);
for (const row of initialDotRows) {
  const value = row.attributes["data-median"] === "" ? null : Number(row.attributes["data-median"]);
  const dot = row.children[1].children.find((child) => child.className.includes("dotplot-dot"));
  assert.equal(Boolean(dot), value !== null, "Q8 no-match rows must not draw a zero-value dot");
  if (value !== null) {
    assert.ok(Math.abs(Number.parseFloat(dot.style.left) - value / q8AxisMax * 100) < 1e-9, "Q8 dot position should match its median");
  }
  if (value === q8Lowest) assert.ok(row.className.includes("is-shortest"), "Q8 should highlight every shortest-median tie");
}
const q9InitialCounts = Array(12).fill(0);
const davisIndex = data.cities.findIndex((city) => city.label === "Davis, CA");
for (const row of data.records) {
  if (row[1] !== davisIndex || row[7] === null) continue;
  const date = new Date(row[7] * 86_400_000);
  if (date.getUTCFullYear() === 2025) q9InitialCounts[date.getUTCMonth()] += 1;
}
assert.equal(tableBodyRows("q9-table").reduce((sum, row) => sum + Number(row.children[1].textContent.replaceAll(",", "")), 0), q9InitialCounts.reduce((sum, count) => sum + count, 0), "Q9 must count all sale_date records without a price filter");
const q9Maximum = Math.max(...q9InitialCounts);
assert.ok(initial.q9.includes(String(q9Maximum)), "Q9 answer should state the top monthly count");
const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
for (const [index, count] of q9InitialCounts.entries()) {
  if (count === q9Maximum) assert.ok(initial.q9.includes(monthNames[index]), "Q9 answer should list all tied top months");
}

// Second Q7 setting uses the rare exact count; zero-match cities must remain visible.
nodes.get("q7-beds").value = "34";
nodes.get("q7-beds").dispatch("change");
assert.notEqual(answer("q7-answer"), initial.q7, "Q7 answer should update after changing bedrooms");
assert.equal(tableBodyRows("q7-table").length, 18);
assert.ok(tableBodyRows("q7-table").filter((row) => row.children[1].textContent === "0").length > 0, "Q7 must show zero-match cities");
assert.ok(nodes.get("q7-chart").innerHTML.includes("No matches"), "Q7 chart must label zero-match cities");
const q7RareRows = data.records.filter((row) => validPrice(row) && row[4] === 34);
assert.ok(answer("q7-answer").includes(usd(median(q7RareRows.map((row) => row[3])))), "Q7 second setting should use an exact bedroom match");

// The source has no $10,000 sale with both dates, so use a single explicit fixture to
// exercise the lower Q8 endpoint; then verify the real $5,000,000 endpoint record.
const fixture = ["q8-boundary-fixture", 0, 0, 10000, 3, 100, 105, 120, 0.5];
data.records.push(fixture);
nodes.get("q6-q10-data").textContent = JSON.stringify(data);
// The running page has already parsed its own payload; reload its script in a fresh DOM
// with the fixture included so the same production filtering code is evaluated.
const fixtureNodes = new Map(Object.entries(defaults).map(([id, value]) => [id, new Element(value)]));
for (const id of ["q6-q10-data", "q7-answer", "q7-chart", "q7-table", "q8-answer", "q8-chart", "q8-table", "q9-answer", "q9-chart", "q9-table", "q10-answer", "q10-chart", "q10-table"]) fixtureNodes.set(id, new Element());
fixtureNodes.get("q6-q10-data").textContent = JSON.stringify(data);
const fixtureDocument = {
  getElementById(id) { if (!fixtureNodes.has(id)) fixtureNodes.set(id, new Element()); return fixtureNodes.get(id); },
  createElement: () => new Element(),
};
vm.runInNewContext(jsMatch[1], { document: fixtureDocument, Intl, Date, Number, Set, Map, Math, Error, JSON }, { timeout: 10_000 });
fixtureNodes.get("q8-min").value = "10000";
fixtureNodes.get("q8-max").value = "10000";
fixtureNodes.get("q8-max").dispatch("input");
assert.match(fixtureNodes.get("q8-answer").innerHTML, /\(1 sale\)/);
assert.match(fixtureNodes.get("q8-answer").innerHTML, /\$10,000/);
const q8LowerPlot = q8ChartRows(fixtureNodes);
assert.equal(q8LowerPlot.filter((row) => row.attributes["data-median"] !== "").length, 1, "Q8 lower endpoint should produce one plotted city median");
assert.equal(Number(q8LowerPlot.find((row) => row.attributes["data-median"] !== "").attributes["data-median"]), 5, "Q8 lower endpoint dot should match the written median");
fixtureNodes.get("q8-min").value = "5000000";
fixtureNodes.get("q8-max").value = "5000000";
fixtureNodes.get("q8-max").dispatch("input");
assert.match(fixtureNodes.get("q8-answer").innerHTML, /\(1 sale\)/);
assert.match(fixtureNodes.get("q8-answer").innerHTML, /\$5,000,000/);
const q8UpperPlot = q8ChartRows(fixtureNodes);
assert.equal(q8UpperPlot.filter((row) => row.attributes["data-median"] !== "").length, 1, "Q8 upper endpoint should update the dot plot");
assert.notEqual(q8UpperPlot.find((row) => row.attributes["data-median"] !== "").attributes["data-median"], q8LowerPlot.find((row) => row.attributes["data-median"] !== "").attributes["data-median"], "Q8 chart points should update with the price inputs");
assert.ok(q8UpperPlot.filter((row) => row.attributes["data-median"] === "").every((row) => !row.children[1].children.some((child) => child.className.includes("dotplot-dot"))), "Q8 no-match cities must have no zero-position dot");
fixtureNodes.get("q8-min").value = "500000";
fixtureNodes.get("q8-max").value = "10000";
fixtureNodes.get("q8-max").dispatch("input");
assert.match(fixtureNodes.get("q8-answer").textContent, /Invalid price range/);
assert.ok(q8ChartRows(fixtureNodes).every((row) => row.attributes["data-median"] === ""), "Q8 invalid ranges should show no plotted values");

// Change both Q9 selectors and confirm the month chart/table update, including empty state.
nodes.get("q9-year").value = "2024";
nodes.get("q9-year").dispatch("change");
assert.notEqual(answer("q9-answer"), initial.q9, "Q9 answer should update after changing year");
assert.equal(tableBodyRows("q9-table").length, 12);
assert.equal(monthCells().length, 12);
assert.deepEqual(monthCells().map((cell) => cell.attributes["data-month"]), monthNames, "Q9 chart should label January through December in order");
const q9SecondTotal = data.records.filter((row) => row[1] === davisIndex && row[7] !== null && new Date(row[7] * 86_400_000).getUTCFullYear() === 2024).length;
assert.equal(tableBodyRows("q9-table").reduce((sum, row) => sum + Number(row.children[1].textContent.replaceAll(",", "")), 0), q9SecondTotal, "Q9 second year should update its monthly counts");
nodes.get("q9-year").value = "2099";
nodes.get("q9-year").dispatch("change");
assert.match(answer("q9-answer"), /No sales/);
assert.equal(tableBodyRows("q9-table").length, 12);

// Check Q10 inclusive cutoff at both user limits, and a second campus/bedroom setting.
const flIndex = data.universities.indexOf("University of Florida");
const defaultQ10Matches = data.records.filter((row) => row[2] === flIndex && row[3] >= 10000 && row[3] <= 500000 && row[4] !== null && row[4] >= 3);
assert.ok(defaultQ10Matches.some((row) => row[3] === 500000 && row[4] === 3), "Q10 data should include sales exactly at budget and bedroom cutoffs");
assert.equal(Number(tableBodyRows("q10-table")[0].children[3].textContent.replaceAll(",", "")), defaultQ10Matches.length);
const q10Distances = defaultQ10Matches.map((row) => row[8]).filter(Number.isFinite);
const q10Median = median(q10Distances);
assert.ok(initial.q10.includes(twoDecimals(q10Median)), "Q10 answer should show the independently computed median miles");
const initialHistogram = histogramParts();
assert.equal(initialHistogram.plot.children.length > 0, true);
assert.equal(nodes.get("q10-chart").children[0].textContent, "Number of sales", "Q10 should label its y-axis");
assert.equal(nodes.get("q10-chart").children[2].children[2].textContent, "Distance to campus (miles)", "Q10 should label its x-axis");
assert.equal(initialHistogram.bins.length, 16, "Q10 should use sixteen one-mile bins for the dataset distance range");
assert.equal(initialHistogram.bins.reduce((sum, bin) => sum + Number(bin.attributes["data-bin-count"]), 0), q10Distances.length, "Q10 histogram bins should sum to usable distance count");
assert.equal(Number(tableBodyRows("q10-table")[0].children[4].textContent.replaceAll(",", "")), q10Distances.length, "Q10 usable distance count should remain separate in the summary table");
assert.equal(Number(initialHistogram.plot.attributes["data-median"]), q10Median, "Q10 histogram should plot the exact calculated median");
assert.ok(initialHistogram.medianLine.children[0].textContent.includes(`${twoDecimals(q10Median)} miles`), "Q10 median reference line should display the written median in miles");
assert.ok(Math.abs(Number(initialHistogram.medianLine.attributes["data-position"]) - q10Median / Number(initialHistogram.plot.attributes["data-domain-max"]) * 100) < 1e-9, "Q10 median line should use the calculated median position");
const initialHistogramBins = initialHistogram.bins.map((bin) => bin.attributes["data-bin-count"]).join(",");
nodes.get("q10-budget").value = "0";
nodes.get("q10-budget").dispatch("input");
assert.equal(histogramParts().empty.textContent, "No usable distances match these filters.", "Q10 should show an empty state when no distances match");
nodes.get("q10-campus").value = "University of California, Davis";
nodes.get("q10-beds").value = "4";
nodes.get("q10-budget").value = "800000";
nodes.get("q10-campus").dispatch("change");
assert.notEqual(answer("q10-answer"), initial.q10, "Q10 answer should update after changing its controls");
assert.match(answer("q10-answer"), /at least 4 bedrooms/);
const davisIndexInCampus = data.universities.indexOf("University of California, Davis");
const q10SecondMatches = data.records.filter((row) => row[2] === davisIndexInCampus && validPrice(row) && row[3] <= 800000 && row[4] !== null && row[4] >= 4);
assert.equal(Number(tableBodyRows("q10-table")[0].children[3].textContent.replaceAll(",", "")), q10SecondMatches.length, "Q10 changed campus and bedroom settings should update qualifying sales");
const q10SecondDistances = q10SecondMatches.map((row) => row[8]).filter((distance) => Number.isFinite(distance) && distance >= 0);
const q10SecondMedian = median(q10SecondDistances);
const updatedHistogram = histogramParts();
assert.notEqual(updatedHistogram.bins.map((bin) => bin.attributes["data-bin-count"]).join(","), initialHistogramBins, "Q10 histogram bins should update after changing controls");
assert.equal(updatedHistogram.bins.reduce((sum, bin) => sum + Number(bin.attributes["data-bin-count"]), 0), q10SecondDistances.length, "Updated Q10 bins should sum to usable distances");
assert.equal(Number(updatedHistogram.plot.attributes["data-median"]), q10SecondMedian, "Updated Q10 median line should use the new median");
assert.ok(answer("q10-answer").includes(twoDecimals(q10SecondMedian)), "Updated Q10 chart median should agree with its written answer");

assert.ok(![...recordedControls].some((id) => /^q[1-6]-(?:chart|table|answer)$/.test(id)), "interactive controls must not access or mutate Q1–Q6 results");
console.log("Verified: Q7 exact-bedroom rerender and zero-match rows; Q8 sorted dot plot, median answer agreement, input updates, ties, no-match rows and inclusive $10,000/$5,000,000 endpoints; Q9 12-month chart/table, year update and empty state; Q10 responsive histogram, median-line agreement, input updates, empty state and bin totals. Q1–Q6 were not accessed by interactive handlers.");
