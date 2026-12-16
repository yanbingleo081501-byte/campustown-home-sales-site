(() => {
  "use strict";

  const embedded = JSON.parse(document.getElementById("q6-q10-data").textContent);
  const cityOptions = embedded.cities;
  const universities = embedded.universities;
  const allRecords = embedded.records.map((row) => ({
    id: row[0],
    cityIndex: row[1],
    campusIndex: row[2],
    price: row[3],
    beds: row[4],
    listDay: row[5],
    contractDay: row[6],
    saleDay: row[7],
    miles: row[8],
  }));
  const recordKeys = new Set();
  for (const record of allRecords) {
    if (recordKeys.has(record.id)) throw new Error(`Duplicate listing_id: ${record.id}`);
    recordKeys.add(record.id);
  }
  const maxDatasetDistance = Math.max(0, ...allRecords.map((record) => record.miles ?? 0));
  const histogramDomain = Math.max(1, Math.ceil(maxDatasetDistance));

  const MIN_PRICE = 10_000;
  const MAX_PRICE = 5_000_000;
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const validPrice = (record) => record.price >= MIN_PRICE && record.price <= MAX_PRICE;
  const median = (values) => {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  };
  const usd = (value) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
  const intFmt = (value) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
  const numberFmt = (value, places = 1) => new Intl.NumberFormat("en-US", { minimumFractionDigits: places, maximumFractionDigits: places }).format(value);
  const esc = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  const cityGroups = cityOptions.map((city, cityIndex) => ({ cityIndex, label: city.label, records: [] }));
  const groupCities = (records) => {
    const groups = cityGroups.map((group) => ({ cityIndex: group.cityIndex, label: group.label, records: [] }));
    const byIndex = new Map(groups.map((group) => [group.cityIndex, group]));
    for (const record of records) byIndex.get(record.cityIndex).records.push(record);
    return groups;
  };

  function renderTable(containerId, headers, rows, highlight = new Set()) {
    const container = document.getElementById(containerId);
    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    for (const header of headers) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = header;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    rows.forEach((values, index) => {
      const tr = document.createElement("tr");
      if (highlight.has(index)) tr.classList.add("highlight-row");
      for (const value of values) {
        const td = document.createElement("td");
        td.textContent = value;
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    container.replaceChildren(table);
  }

  function renderCityBars(svgId, title, orderedRows, metricKey, formatValue, highlighted, scaleStep) {
    const svg = document.getElementById(svgId);
    const mobileChart = document.getElementById("q7-mobile-chart");
    const width = 1120;
    const left = 280;
    const right = 1000;
    const rowHeight = 25;
    const top = 42;
    const bottom = 35 + rowHeight * orderedRows.length;
    const numeric = orderedRows.map((row) => row[metricKey]).filter((value) => value !== null);
    const maximum = numeric.length ? Math.max(...numeric) : 0;
    const scaleMax = Math.max(scaleStep, Math.ceil(maximum / scaleStep) * scaleStep);
    const parts = [
      `<title>${esc(title)}</title>`,
      `<desc>Horizontal chart with ${orderedRows.length} city rows. Cities without eligible sales are explicitly marked.</desc>`,
      `<text class="chart-visual-title" x="640" y="19" text-anchor="middle">${esc(title)}</text>`,
    ];
    for (let tick = 0; tick <= 4; tick += 1) {
      const value = scaleMax * tick / 4;
      const x = left + (right - left) * tick / 4;
      parts.push(`<line class="gridline" x1="${x.toFixed(2)}" y1="34" x2="${x.toFixed(2)}" y2="${bottom}"/><text class="axis-label" x="${x.toFixed(2)}" y="${bottom + 21}" text-anchor="middle">${esc(formatValue(value))}</text>`);
    }
    orderedRows.forEach((row, index) => {
      const y = top + index * rowHeight;
      const value = row[metricKey];
      const city = esc(row.label);
      const isHighlighted = highlighted.has(row.label);
      parts.push(`<text class="bar-label" x="268" y="${y + 13}" text-anchor="end">${city}</text>`);
      if (value === null) {
        parts.push(`<text class="bar-value" x="${left + 8}" y="${y + 13}">No matches</text>`);
      } else {
        const barWidth = value / scaleMax * (right - left);
        const klass = isHighlighted ? "bar highlighted" : "bar";
        parts.push(`<rect class="${klass}" x="${left}" y="${y}" width="${barWidth.toFixed(3)}" height="16" rx="4" tabindex="0" aria-label="${city}: ${esc(formatValue(value))}"><title>${city}: ${esc(formatValue(value))}</title></rect><text class="bar-value" x="${Math.min(left + barWidth + 8, 1020).toFixed(2)}" y="${y + 13}">${esc(formatValue(value))}</text>`);
      }
    });
    const xAxisTitle = svgId === "q7-chart" ? "Median sale price (USD)" : "Matching sales";
    const yCenter = Math.round((top + bottom) / 2);
    parts.push(`<line class="zero-line" x1="${left}" y1="34" x2="${left}" y2="${bottom}"/><text class="axis-title" x="640" y="${bottom + 48}" text-anchor="middle">${xAxisTitle}</text><text class="axis-title" x="14" y="${yCenter}" text-anchor="middle" transform="rotate(-90 14 ${yCenter})">City</text>`);
    svg.setAttribute("aria-label", title);
    svg.innerHTML = parts.join("");
    if (mobileChart && svgId === "q7-chart") {
      const axisTitle = document.createElement("p");
      axisTitle.className = "mobile-chart-axis-title";
      axisTitle.textContent = "Median sale price (USD)";
      const mobileRows = orderedRows.map((row) => {
        const item = document.createElement("div");
        item.className = `mobile-bar-row${highlighted.has(row.label) ? " answer" : ""}`;
        item.setAttribute("role", "listitem");
        item.setAttribute("aria-label", row.median === null ? `${row.label}: No matches` : `${row.label}: ${formatValue(row.median)}`);
        const heading = document.createElement("div");
        heading.className = "mobile-bar-heading";
        const city = document.createElement("span");
        city.textContent = row.label;
        const value = document.createElement("strong");
        value.textContent = row.median === null ? "No matches" : formatValue(row.median);
        heading.appendChild(city);
        heading.appendChild(value);
        item.appendChild(heading);
        if (row.median !== null) {
          const track = document.createElement("span");
          track.className = "mobile-bar-track";
          const fill = document.createElement("span");
          fill.className = `mobile-bar-fill${highlighted.has(row.label) ? " answer" : ""}`;
          fill.style.width = `${Math.max(0, Math.min(100, row.median / scaleMax * 100))}%`;
          track.appendChild(fill);
          item.appendChild(track);
        }
        return item;
      });
      mobileChart.setAttribute("aria-label", title);
      mobileChart.replaceChildren(axisTitle, ...mobileRows);
    }
  }

  function sortedCityRows(rows, metricKey, direction = "asc") {
    return [...rows].sort((a, b) => {
      if (a[metricKey] === null && b[metricKey] !== null) return 1;
      if (a[metricKey] !== null && b[metricKey] === null) return -1;
      if (a[metricKey] !== null && b[metricKey] !== null && a[metricKey] !== b[metricKey]) {
        return direction === "asc" ? a[metricKey] - b[metricKey] : b[metricKey] - a[metricKey];
      }
      return a.label.localeCompare(b.label);
    });
  }

  function renderCityMetricTable(containerId, rows, metricLabel, formatter, highlightSet) {
    const ordered = sortedCityRows(rows, "median");
    const highlightIndexes = new Set(ordered.flatMap((row, index) => highlightSet.has(row.label) ? [index] : []));
    renderTable(containerId, ["City", "Matching sales", metricLabel], ordered.map((row) => [
      row.label,
      intFmt(row.count),
      row.median === null ? "No matching sales" : formatter(row.median),
    ]), highlightIndexes);
    return ordered;
  }

  function updateQ7() {
    const beds = Number(document.getElementById("q7-beds").value);
    const groups = groupCities(allRecords.filter((record) => validPrice(record) && record.beds === beds));
    const rows = groups.map((group) => ({
      label: group.label,
      count: group.records.length,
      median: median(group.records.map((record) => record.price)),
    }));
    const available = rows.filter((row) => row.median !== null);
    const lowest = available.length ? Math.min(...available.map((row) => row.median)) : null;
    const winners = lowest === null ? [] : available.filter((row) => row.median === lowest);
    const winnerNames = winners.map((row) => `<strong>${esc(row.label)}</strong> (${intFmt(row.count)} sale${row.count === 1 ? "" : "s"})`).join(", ");
    document.getElementById("q7-answer").innerHTML = lowest === null
      ? `No valid-price sales have exactly ${intFmt(beds)} bedrooms; no city median can be compared.`
      : `Lowest median for exactly ${intFmt(beds)} bedrooms: ${winnerNames} at <strong>${usd(lowest)}</strong> per city.`;
    const highlighted = new Set(winners.map((row) => row.label));
    const ordered = renderCityMetricTable("q7-table", rows, "Median sale price", usd, highlighted);
    renderCityBars("q7-chart", `Median sale price by city for exactly ${beds} bedrooms`, ordered, "median", usd, highlighted, 250_000);
  }

  function updateQ8() {
    const minInput = document.getElementById("q8-min").value.trim();
    const maxInput = document.getElementById("q8-max").value.trim();
    const requestedMin = minInput === "" ? NaN : Number(minInput);
    const requestedMax = maxInput === "" ? NaN : Number(maxInput);
    const answer = document.getElementById("q8-answer");
    let invalidMessage = "";
    let low = NaN;
    let high = NaN;
    if (!Number.isFinite(requestedMin) || !Number.isFinite(requestedMax)) {
      invalidMessage = "Enter both minimum and maximum prices as numbers.";
    } else if (requestedMin > requestedMax) {
      invalidMessage = "Invalid price range: the minimum must be no greater than the maximum.";
    } else if (requestedMin > MAX_PRICE || requestedMax < MIN_PRICE) {
      invalidMessage = "This range does not overlap the allowed $10,000–$5,000,000 sale-price scope.";
    } else {
      low = Math.max(MIN_PRICE, requestedMin);
      high = Math.min(MAX_PRICE, requestedMax);
    }
    const matching = invalidMessage ? [] : allRecords.filter((record) =>
      validPrice(record) && record.price >= low && record.price <= high && record.listDay !== null && record.contractDay !== null
    ).map((record) => ({ ...record, days: record.contractDay - record.listDay }));
    const groups = groupCities(matching);
    const rows = groups.map((group) => ({
      label: group.label,
      count: group.records.length,
      median: median(group.records.map((record) => record.days)),
    }));
    const available = rows.filter((row) => row.median !== null);
    const shortest = available.length ? Math.min(...available.map((row) => row.median)) : null;
    const winners = shortest === null ? [] : available.filter((row) => row.median === shortest);
    const names = winners.map((row) => `<strong>${esc(row.label)}</strong> (${intFmt(row.count)} sale${row.count === 1 ? "" : "s"})`).join(", ");
    if (invalidMessage) {
      answer.textContent = invalidMessage;
    } else if (shortest === null) {
      answer.textContent = `No sales with both dates match ${usd(low)} through ${usd(high)}, inclusive.`;
    } else {
      answer.innerHTML = `Shortest median: ${names} at <strong>${numberFmt(shortest)} days</strong> per city. Price endpoints are included; the allowed price scope is $10,000–$5,000,000.`;
    }
    const highlighted = new Set(winners.map((row) => row.label));
    const ordered = renderCityMetricTable("q8-table", rows, "Median days on market", (value) => `${numberFmt(value)} days`, highlighted);
    renderDotPlot(ordered, highlighted);
  }

  function renderDotPlot(orderedRows, highlighted) {
    const container = document.getElementById("q8-chart");
    const maximum = Math.max(0, ...orderedRows.map((row) => row.median ?? 0));
    const scaleMax = Math.max(10, Math.ceil(maximum / 10) * 10);
    container.setAttribute("aria-label", "Horizontal dot plot. X-axis: Median days on market (days). Cities are sorted from shortest to longest median.");
    container.setAttribute("data-axis-max", String(scaleMax));

    const axisTitle = document.createElement("p");
    axisTitle.className = "dotplot-axis-title";
    axisTitle.textContent = "Median days on market (days)";
    const axisRow = document.createElement("div");
    axisRow.className = "dotplot-axis-row";
    axisRow.appendChild(document.createElement("span"));
    const axis = document.createElement("div");
    axis.className = "dotplot-axis";
    for (let tick = 0; tick <= 4; tick += 1) {
      const label = document.createElement("span");
      label.className = `dotplot-axis-tick ${tick === 0 ? "start" : tick === 4 ? "end" : "middle"}`;
      label.style.left = `${tick * 25}%`;
      label.textContent = numberFmt(scaleMax * tick / 4, 0);
      axis.appendChild(label);
    }
    axisRow.appendChild(axis);
    axisRow.appendChild(document.createElement("span"));

    const rows = document.createElement("div");
    rows.className = "dotplot-rows";
    rows.setAttribute("role", "list");
    orderedRows.forEach((row) => {
      const isShortest = highlighted.has(row.label);
      const item = document.createElement("div");
      item.className = `dotplot-row${isShortest ? " is-shortest" : ""}`;
      item.setAttribute("role", "listitem");
      item.setAttribute("data-city", row.label);
      item.setAttribute("data-median", row.median === null ? "" : String(row.median));
      item.setAttribute("aria-label", row.median === null
        ? `${row.label}: No matches`
        : `${row.label}: median ${numberFmt(row.median)} days${isShortest ? ", tied for shortest" : ""}`);
      const city = document.createElement("span");
      city.className = "dotplot-city";
      city.textContent = row.label;
      const track = document.createElement("span");
      track.className = "dotplot-track";
      for (let tick = 0; tick <= 4; tick += 1) {
        const gridline = document.createElement("span");
        gridline.className = "dotplot-gridline";
        gridline.style.left = `${tick * 25}%`;
        track.appendChild(gridline);
      }
      if (row.median !== null) {
        const dot = document.createElement("span");
        dot.className = `dotplot-dot${isShortest ? " is-shortest" : ""}`;
        dot.style.left = `${row.median / scaleMax * 100}%`;
        dot.setAttribute("data-median", String(row.median));
        dot.setAttribute("title", `${row.label}: median ${numberFmt(row.median)} days`);
        dot.setAttribute("tabindex", "0");
        dot.setAttribute("aria-label", `${row.label}: median ${numberFmt(row.median)} days`);
        track.appendChild(dot);
      }
      const value = document.createElement("span");
      value.className = "dotplot-value";
      value.textContent = row.median === null ? "No matches" : `${numberFmt(row.median)} days`;
      item.appendChild(city);
      item.appendChild(track);
      item.appendChild(value);
      rows.appendChild(item);
    });
    container.replaceChildren(axisTitle, axisRow, rows);
  }

  function updateQ9() {
    const cityLabel = document.getElementById("q9-city").value;
    const year = Number(document.getElementById("q9-year").value);
    const cityIndex = cityOptions.findIndex((city) => city.label === cityLabel);
    const counts = Array(12).fill(0);
    for (const record of allRecords) {
      if (record.cityIndex !== cityIndex || record.saleDay === null) continue;
      const saleDate = new Date(record.saleDay * 86_400_000);
      if (saleDate.getUTCFullYear() === year) counts[saleDate.getUTCMonth()] += 1;
    }
    const maximum = Math.max(...counts);
    const answer = document.getElementById("q9-answer");
    if (maximum === 0) {
      answer.textContent = `No sales with a sale_date match ${cityLabel} in ${year}. All 12 months show zero.`;
    } else {
      const months = counts.flatMap((count, index) => count === maximum ? [MONTHS[index]] : []);
      answer.innerHTML = `Most recorded sales: <strong>${months.map(esc).join(", ")}</strong> with <strong>${intFmt(maximum)}</strong> sale${maximum === 1 ? "" : "s"} in ${year}.`;
    }
    renderMonthlyChart(counts, cityLabel, year);
    const highlighted = new Set(maximum === 0 ? [] : counts.flatMap((count, index) => count === maximum ? [index] : []));
    renderTable("q9-table", ["Month", "Recorded sales"], MONTHS.map((month, index) => [month, intFmt(counts[index])]), highlighted);
  }

  function renderMonthlyChart(counts, city, year) {
    const chart = document.getElementById("q9-chart");
    const maximum = Math.max(...counts);
    const scaleMax = Math.max(4, Math.ceil(maximum / 4) * 4);
    const yTitle = document.createElement("div");
    yTitle.className = "monthly-y-title";
    yTitle.textContent = "Number of sales";
    const yTicks = document.createElement("div");
    yTicks.className = "monthly-y-ticks";
    for (let tick = 4; tick >= 0; tick -= 1) {
      const label = document.createElement("span");
      label.textContent = intFmt(scaleMax * tick / 4);
      yTicks.appendChild(label);
    }
    const main = document.createElement("div");
    main.className = "monthly-main";
    main.setAttribute("aria-label", `Monthly sales for ${city} in ${year}`);
    const plot = document.createElement("div");
    plot.className = "monthly-plot";
    plot.setAttribute("role", "group");
    plot.setAttribute("aria-label", `Twelve monthly bars for ${city} in ${year}, including months with zero sales`);
    for (let tick = 1; tick <= 4; tick += 1) {
      const gridline = document.createElement("span");
      gridline.className = "monthly-gridline";
      gridline.style.bottom = `${tick * 25}%`;
      gridline.setAttribute("aria-hidden", "true");
      plot.appendChild(gridline);
    }
    counts.forEach((count, index) => {
      const cell = document.createElement("div");
      cell.className = `month-cell${maximum > 0 && count === maximum ? " highlighted" : ""}${count === 0 ? " zero" : ""}`;
      cell.setAttribute("role", "img");
      cell.setAttribute("tabindex", "0");
      cell.setAttribute("aria-label", `${MONTHS[index]}: ${intFmt(count)} sales`);
      cell.setAttribute("title", `${MONTHS[index]}: ${intFmt(count)} sales`);
      cell.setAttribute("data-month", MONTHS[index]);
      cell.setAttribute("data-count", String(count));
      const bar = document.createElement("span");
      bar.className = "month-bar";
      const height = count / scaleMax * 210;
      bar.style.height = `${height.toFixed(2)}px`;
      const countLabel = document.createElement("span");
      countLabel.className = "month-count";
      countLabel.textContent = intFmt(count);
      countLabel.style.bottom = `${22 + height + 2}px`;
      const monthLabel = document.createElement("span");
      monthLabel.className = "month-label";
      monthLabel.textContent = MONTHS[index].slice(0, 3);
      cell.appendChild(bar);
      cell.appendChild(countLabel);
      cell.appendChild(monthLabel);
      plot.appendChild(cell);
    });
    const xTitle = document.createElement("p");
    xTitle.className = "monthly-x-title";
    xTitle.textContent = "Month";
    main.appendChild(plot);
    main.appendChild(xTitle);
    chart.setAttribute("aria-label", `Monthly sales for ${city} in ${year}`);
    chart.replaceChildren(yTitle, yTicks, main);
  }

  function updateQ10() {
    const campus = document.getElementById("q10-campus").value;
    const budgetText = document.getElementById("q10-budget").value.trim();
    const budget = budgetText === "" ? NaN : Number(budgetText);
    const minBeds = Number(document.getElementById("q10-beds").value);
    const answer = document.getElementById("q10-answer");
    if (!Number.isFinite(budget) || budget < 0) {
      answer.textContent = "Enter a nonnegative maximum budget to see matching sales.";
      renderQ10Chart(null, "No valid budget", []);
      renderTable("q10-table", ["Campus area", "Maximum budget", "Minimum bedrooms", "Matching sales", "Usable distances", "Median distance"], [[campus, "Invalid", intFmt(minBeds), "0", "0", "No matching sales"]]);
      return;
    }
    const campusIndex = universities.indexOf(campus);
    const matching = allRecords.filter((record) =>
      record.campusIndex === campusIndex && validPrice(record) && record.price <= budget && record.beds !== null && record.beds >= minBeds
    );
    const distances = matching.map((record) => record.miles).filter((distance) => Number.isFinite(distance) && distance >= 0);
    const distanceMedian = median(distances);
    const row = [campus, usd(budget), intFmt(minBeds), intFmt(matching.length), intFmt(distances.length), distanceMedian === null ? "No usable distances" : `${numberFmt(distanceMedian, 2)} miles`];
    if (matching.length === 0) {
      answer.textContent = `No sales match ${campus} at or below ${usd(budget)} with at least ${intFmt(minBeds)} bedrooms.`;
    } else if (distanceMedian === null) {
      answer.innerHTML = `<strong>${intFmt(matching.length)} matching sales</strong>; none has a usable campus distance, so no median distance can be calculated.`;
    } else {
      answer.innerHTML = `<strong>${intFmt(matching.length)} matching sales</strong> in ${esc(campus)} at or below ${usd(budget)} with at least ${intFmt(minBeds)} bedrooms. ${intFmt(distances.length)} have usable distances; their median is <strong>${numberFmt(distanceMedian, 2)} miles</strong>.`;
    }
    renderQ10Chart(distanceMedian, campus, distances);
    renderTable("q10-table", ["Campus area", "Maximum budget", "Minimum bedrooms", "Matching sales", "Usable distances", "Median distance"], [row]);
  }

  function renderQ10Chart(value, campus, distances) {
    const chart = document.getElementById("q10-chart");
    chart.setAttribute("aria-label", `Distance-to-campus histogram for matching sales in ${campus}`);
    chart.setAttribute("data-median", value === null ? "" : String(value));
    if (value === null || distances.length === 0) {
      const empty = document.createElement("p");
      empty.className = "histogram-empty";
      empty.style.gridColumn = "1 / -1";
      empty.setAttribute("role", "status");
      empty.textContent = "No usable distances match these filters.";
      chart.replaceChildren(empty);
      return;
    }

    const maximumDistance = histogramDomain;
    const bins = Array(maximumDistance).fill(0);
    for (const distance of distances) {
      const index = Math.min(Math.floor(distance), bins.length - 1);
      bins[index] += 1;
    }
    const maxBin = Math.max(...bins);
    const countAxisMax = Math.max(4, Math.ceil(maxBin / 4) * 4);
    if (bins.reduce((sum, count) => sum + count, 0) !== distances.length) {
      throw new Error("Q10 histogram bins do not include every usable distance");
    }

    const yTitle = document.createElement("div");
    yTitle.className = "histogram-y-title";
    yTitle.textContent = "Number of sales";
    const yTicks = document.createElement("div");
    yTicks.className = "histogram-y-ticks";
    for (let tick = 4; tick >= 0; tick -= 1) {
      const label = document.createElement("span");
      label.textContent = intFmt(countAxisMax * tick / 4);
      yTicks.appendChild(label);
    }

    const main = document.createElement("div");
    main.className = "histogram-main";
    const plot = document.createElement("div");
    plot.className = "histogram-plot";
    plot.setAttribute("role", "group");
    plot.setAttribute("aria-label", `${intFmt(distances.length)} usable distances in ${bins.length} one-mile bins; median ${numberFmt(value, 2)} miles`);
    plot.setAttribute("data-median", String(value));
    plot.setAttribute("data-bin-total", String(distances.length));
    plot.setAttribute("data-domain-max", String(maximumDistance));
    const bars = document.createElement("div");
    bars.className = "histogram-bars";
    if (bars.style && bars.style.setProperty) bars.style.setProperty("--bin-count", String(bins.length));
    bins.forEach((count, index) => {
      const bin = document.createElement("div");
      bin.className = "histogram-bin";
      bin.setAttribute("role", "img");
      bin.setAttribute("tabindex", "0");
      bin.setAttribute("data-bin-index", String(index));
      bin.setAttribute("data-bin-count", String(count));
      const upper = index === bins.length - 1 ? `${index + 1} miles, inclusive` : `under ${index + 1} miles`;
      const binDescription = `${index} to ${upper}: ${intFmt(count)} sales`;
      bin.setAttribute("aria-label", binDescription);
      bin.setAttribute("title", binDescription);
      const bar = document.createElement("div");
      bar.className = "histogram-bar";
      bar.style.height = `${count / countAxisMax * 100}%`;
      bin.appendChild(bar);
      if (count > 0) {
        const countLabel = document.createElement("span");
        countLabel.className = "histogram-count";
        countLabel.textContent = intFmt(count);
        countLabel.style.bottom = `${count / countAxisMax * 100}%`;
        bin.appendChild(countLabel);
      }
      const screenReaderLabel = document.createElement("span");
      screenReaderLabel.className = "sr-only";
      screenReaderLabel.textContent = `${index} to ${upper}: ${intFmt(count)} sales`;
      bin.appendChild(screenReaderLabel);
      bars.appendChild(bin);
    });
    const medianLine = document.createElement("div");
    medianLine.className = "histogram-median-line";
    medianLine.setAttribute("role", "img");
    medianLine.setAttribute("tabindex", "0");
    const medianPosition = value / maximumDistance * 100;
    medianLine.style.left = `${medianPosition}%`;
    medianLine.setAttribute("data-median", String(value));
    medianLine.setAttribute("data-position", String(value / maximumDistance * 100));
    medianLine.setAttribute("aria-label", `Median: ${numberFmt(value, 2)} miles`);
    const medianLabel = document.createElement("span");
    medianLabel.className = `histogram-median-label${medianPosition < 15 ? " align-start" : medianPosition > 85 ? " align-end" : ""}`;
    medianLabel.textContent = `Median: ${numberFmt(value, 2)} miles`;
    medianLine.appendChild(medianLabel);
    plot.appendChild(bars);
    plot.appendChild(medianLine);

    const xTicks = document.createElement("div");
    xTicks.className = "histogram-x-ticks";
    for (let tick = 0; tick <= 4; tick += 1) {
      const label = document.createElement("span");
      label.textContent = numberFmt(maximumDistance * tick / 4, 0);
      xTicks.appendChild(label);
    }
    const xTitle = document.createElement("p");
    xTitle.className = "histogram-x-title";
    xTitle.textContent = "Distance to campus (miles)";
    main.appendChild(plot);
    main.appendChild(xTicks);
    main.appendChild(xTitle);
    chart.replaceChildren(yTitle, yTicks, main);
  }

  document.getElementById("q7-beds").addEventListener("change", updateQ7);
  document.getElementById("q8-min").addEventListener("input", updateQ8);
  document.getElementById("q8-max").addEventListener("input", updateQ8);
  document.getElementById("q9-city").addEventListener("change", updateQ9);
  document.getElementById("q9-year").addEventListener("change", updateQ9);
  document.getElementById("q10-campus").addEventListener("change", updateQ10);
  document.getElementById("q10-budget").addEventListener("input", updateQ10);
  document.getElementById("q10-beds").addEventListener("change", updateQ10);

  updateQ7();
  updateQ8();
  updateQ9();
  updateQ10();
})();
