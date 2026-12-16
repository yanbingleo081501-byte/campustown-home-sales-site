(() => {
  "use strict";

  const META = JSON.parse(document.getElementById("explore-data").textContent);
  const RECORDS = META.records;
  const CITIES = META.cities;
  const STATES = META.states;
  const YEARS = META.years;
  const BEDS = META.bedrooms;
  const AREA_MAX = META.areaMax;
  const LOW_PRICE = 10000;
  const HIGH_PRICE = 5000000;
  const FIELD = { id: 0, city: 1, date: 2, price: 3, beds: 4, area: 5, garage: 6, lat: 7, lon: 8 };
  const DEFAULTS = {
    city: "", state: "", year: "", beds: "", priceMin: LOW_PRICE, priceMax: HIGH_PRICE,
    areaMin: 0, areaMax: AREA_MAX, garage: "", compareA: "Davis, CA", compareB: "Urbana, IL", theme: "light"
  };
  let state = { ...DEFAULTS };
  let sortKey = "date";
  let sortDirection = "desc";
  let extraPage = 1;
  let extraOpen = false;
  let lastMatches = [];

  const $ = (id) => document.getElementById(id);
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (value) => Number.isFinite(value) ? "$" + Math.round(value).toLocaleString("en-US") : "—";
  const median = (values) => {
    if (!values.length) return null;
    const sorted = values.slice().sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  };
  const clamp = (value, min, max) => Math.min(max, Math.max(min, Number.isFinite(Number(value)) ? Number(value) : min));
  const cityName = (row) => CITIES[row[FIELD.city]];
  const stateForCity = (label) => label.slice(-2);
  const rowCity = (row) => CITIES[row[FIELD.city]];
  const rowState = (row) => rowCity(row).slice(-2);
  const CITY_CENTERS = (() => {
    const buckets = CITIES.map(() => []);
    for (const row of RECORDS) if (Number.isFinite(row[FIELD.lat]) && Number.isFinite(row[FIELD.lon])) buckets[row[FIELD.city]].push(row);
    return CITIES.map((city, index) => {
      const rows = buckets[index];
      return { city, coords: rows, lat: median(rows.map((r) => r[FIELD.lat])), lon: median(rows.map((r) => r[FIELD.lon])) };
    });
  })();

  function readShareState() {
    try {
      const fromHash = new URLSearchParams(location.hash.slice(1)).get("explore");
      const fromQuery = new URLSearchParams(location.search).get("explore");
      const saved = JSON.parse(fromHash || fromQuery || "null");
      if (saved && typeof saved === "object") {
        for (const key of Object.keys(DEFAULTS)) if (saved[key] !== undefined) state[key] = saved[key];
        if (saved.sortKey) sortKey = saved.sortKey;
        if (saved.sortDirection === "asc" || saved.sortDirection === "desc") sortDirection = saved.sortDirection;
      }
    } catch (_) { /* Invalid or stale share URLs use the defaults. */ }
    if (!CITIES.includes(state.city)) state.city = "";
    if (!STATES.includes(state.state)) state.state = "";
    if (!YEARS.map(String).includes(String(state.year))) state.year = "";
    if (!BEDS.includes(Number(state.beds))) state.beds = "";
    if (!["", "1", "0", "unknown"].includes(String(state.garage))) state.garage = "";
    if (!CITIES.includes(state.compareA)) state.compareA = DEFAULTS.compareA;
    if (!CITIES.includes(state.compareB)) state.compareB = DEFAULTS.compareB;
    state.priceMin = clamp(state.priceMin, LOW_PRICE, HIGH_PRICE);
    state.priceMax = clamp(state.priceMax, LOW_PRICE, HIGH_PRICE);
    if (state.priceMin > state.priceMax) state.priceMax = state.priceMin;
    state.areaMin = clamp(state.areaMin, 0, AREA_MAX);
    state.areaMax = clamp(state.areaMax, 0, AREA_MAX);
    if (state.areaMin > state.areaMax) state.areaMax = state.areaMin;
    state.theme = state.theme === "dark" ? "dark" : "light";
    if (!(sortKey in SORT_FIELDS)) sortKey = "date";
  }

  const SORT_FIELDS = {
    id: "Listing ID", city: "City and state", date: "Sale date", price: "Sale price",
    beds: "Bedrooms", area: "Living area", garage: "Garage"
  };

  function updateShareUrl() {
    const share = { ...state, sortKey, sortDirection };
    const params = new URLSearchParams();
    params.set("explore", JSON.stringify(share));
    const next = location.pathname + location.search + "#" + params.toString();
    try { history.replaceState(null, "", next); }
    catch (_) { location.hash = params.toString(); }
  }

  function setTheme(theme, shouldSave = true) {
    state.theme = theme;
    document.body.dataset.theme = theme;
    const button = $("explore-theme");
    button.textContent = theme === "dark" ? "Light mode" : "Dark mode";
    button.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
    if (shouldSave) updateShareUrl();
  }

  function populateControls() {
    $("explore-city").innerHTML = '<option value="">All cities</option>' + CITIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    $("explore-state").innerHTML = '<option value="">All states</option>' + STATES.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");
    $("explore-year").innerHTML = '<option value="">All years</option>' + YEARS.map((y) => `<option value="${y}">${y}</option>`).join("");
    $("explore-beds").innerHTML = '<option value="">Any bedrooms</option>' + BEDS.map((b) => `<option value="${b}">${b}</option>`).join("");
    for (const id of ["explore-compare-a", "explore-compare-b"]) $(id).innerHTML = CITIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    syncControls();
  }

  function syncControls() {
    $("explore-city").value = state.city;
    $("explore-state").value = state.state;
    $("explore-year").value = String(state.year);
    $("explore-beds").value = String(state.beds);
    $("explore-price-min").value = state.priceMin;
    $("explore-price-max").value = state.priceMax;
    $("explore-area-min").value = state.areaMin;
    $("explore-area-max").value = state.areaMax;
    $("explore-area-min-range").value = state.areaMin;
    $("explore-area-max-range").value = state.areaMax;
    $("explore-garage").value = String(state.garage);
    $("explore-compare-a").value = state.compareA;
    $("explore-compare-b").value = state.compareB;
    const start = AREA_MAX ? state.areaMin / AREA_MAX * 100 : 0;
    const end = AREA_MAX ? state.areaMax / AREA_MAX * 100 : 100;
    $("explore-area-range").style.setProperty("--range-start", `${start}%`);
    $("explore-area-range").style.setProperty("--range-end", `${end}%`);
  }

  function recordMatches(row, includeLocation = true, forcedCity = "") {
    const city = rowCity(row);
    const price = row[FIELD.price];
    const area = row[FIELD.area];
    const garage = row[FIELD.garage];
    if (price < state.priceMin || price > state.priceMax) return false;
    if (area == null || area < state.areaMin || area > state.areaMax) return false;
    if (state.year && (row[FIELD.date] === "" || row[FIELD.date].slice(0, 4) !== String(state.year))) return false;
    if (state.beds !== "" && row[FIELD.beds] !== Number(state.beds)) return false;
    if (state.garage === "unknown" ? garage != null : state.garage !== "" && garage !== Number(state.garage)) return false;
    if (forcedCity && city !== forcedCity) return false;
    if (includeLocation && state.city && city !== state.city) return false;
    if (includeLocation && state.state && rowState(row) !== state.state) return false;
    return true;
  }

  function sortedRows(rows) {
    const index = FIELD[sortKey];
    return rows.sort((a, b) => {
      let av = a[index], bv = b[index];
      if (sortKey === "city") { av = rowCity(a); bv = rowCity(b); }
      if (sortKey === "garage") { av = av == null ? "Unknown" : av === 1 ? "Yes" : "No"; bv = bv == null ? "Unknown" : bv === 1 ? "Yes" : "No"; }
      if (sortKey === "date" && (!!av !== !!bv)) return av ? -1 : 1;
      if (av == null || bv == null || av === "" || bv === "") {
        const cmpEmpty = av == null || av === "" ? (bv == null || bv === "" ? 0 : 1) : -1;
        if (cmpEmpty) return cmpEmpty;
      }
      let cmp = typeof av === "string" ? av.localeCompare(bv) : Number(av) - Number(bv);
      if (!cmp) cmp = a[FIELD.id].localeCompare(b[FIELD.id]);
      return cmp * (sortDirection === "asc" ? 1 : -1);
    });
  }

  function renderMap() {
    const svg = $("explore-map");
    const ns = "http://www.w3.org/2000/svg";
    const el = (tag, attrs = {}) => { const n = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
    svg.replaceChildren();
    const project = (lon, lat) => [52 + (lon + 126) / 61 * 736, 25 + (50 - lat) / 28 * 320];
    const boundary = [[-125,48.5],[-123,42],[-124,41],[-123,39],[-120,38],[-122,37],[-120,35],[-117,33],[-114,32],[-111,31],[-108,31.3],[-106,31.8],[-103,29.8],[-100,29],[-97,26],[-96,28],[-92,29],[-90,29],[-88,30],[-85,30],[-82,25],[-80,25],[-80.3,27],[-80,30],[-78,34],[-75,35],[-76,37],[-75,39],[-74,40],[-72,41],[-71,42],[-69,43],[-70,45],[-72,45],[-74,45],[-75,44],[-77,44],[-79,43],[-82,42],[-84,46],[-89,47],[-92,46],[-94,49],[-104,49],[-111,49],[-117,49],[-124,48.5]];
    const path = boundary.map((p, i) => { const [x,y] = project(p[0],p[1]); return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`; }).join(" ") + " Z";
    svg.append(el("path", { d: path, class: "map-land" }));
    for (const lat of [30, 35, 40, 45]) {
      const [, y] = project(-126, lat); svg.append(el("line", { x1: 52, x2: 788, y1: y, y2: y, class: "map-grid-line" }));
      const label = el("text", { x: 4, y: y + 4, class: "map-grid-label" }); label.textContent = `${lat}°N`; svg.append(label);
    }
    for (const lon of [-120, -110, -100, -90, -80, -70]) {
      const [x] = project(lon, 25); svg.append(el("line", { x1: x, x2: x, y1: 25, y2: 345, class: "map-grid-line" }));
      const label = el("text", { x, y: 378, class: "map-grid-label", "text-anchor": "middle" }); label.textContent = `${Math.abs(lon)}°W`; svg.append(label);
    }
    const locations = CITY_CENTERS;
    locations.forEach((loc, idx) => {
      if (loc.lat == null || loc.lon == null) return;
      const [x,y] = project(loc.lon, loc.lat);
      const group = el("g", { class: "map-marker", role: "button", tabindex: "0", "data-city": loc.city, "aria-label": `${loc.city}; median coordinates ${loc.lat.toFixed(4)} latitude, ${loc.lon.toFixed(4)} longitude; activate to filter by this city`, "aria-pressed": String(state.city === loc.city) });
      const title = el("title"); title.textContent = `${loc.city}: median coordinates ${loc.lat.toFixed(4)}, ${loc.lon.toFixed(4)}; ${loc.coords.length.toLocaleString()} sales with coordinates`;
      group.append(title, el("circle", { cx: x, cy: y, r: 8 }));
      const text = el("text", { x, y: y+2.7, "text-anchor": "middle" }); text.textContent = String(idx+1);
      group.append(text);
      const activate = () => selectMapCity(loc.city);
      group.addEventListener("click", activate);
      group.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); activate(); } });
      svg.append(group);
    });
    $("map-legend").innerHTML = locations.map((loc,idx) => `<button type="button" class="map-legend-item" data-city="${escapeHtml(loc.city)}" aria-pressed="${state.city===loc.city}"><span class="map-legend-number">${idx+1}</span><span>${escapeHtml(loc.city)}</span></button>`).join("");
    $("map-legend").querySelectorAll("[data-city]").forEach((button) => button.addEventListener("click", () => selectMapCity(button.dataset.city)));
  }

  function selectMapCity(city) {
    state.city = state.city === city ? "" : city;
    state.state = state.city ? stateForCity(state.city) : "";
    resetResults(); syncControls(); renderAll();
  }

  function renderCityChart(rows) {
    const groups = new Map();
    for (const row of rows) {
      const name = rowCity(row);
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(row[FIELD.price]);
    }
    let choices = state.city ? [state.city] : state.state ? CITIES.filter((c) => stateForCity(c) === state.state) : CITIES;
    const values = choices.map((city) => ({ city, median: median(groups.get(city) || []), count: (groups.get(city) || []).length }));
    values.sort((a,b) => (b.median ?? -Infinity) - (a.median ?? -Infinity) || a.city.localeCompare(b.city));
    const max = Math.max(...values.map((x) => x.median || 0), 1);
    $("explore-chart-count").textContent = `${values.length} ${values.length === 1 ? "city" : "cities"}`;
    $("explore-city-chart").innerHTML = values.map((item) => `<div class="explore-city-row" role="listitem" aria-label="${escapeHtml(item.city)}: ${item.median == null ? "no matching sales" : `${money(item.median)} median from ${item.count.toLocaleString()} sales`}"><span class="explore-city-name">${escapeHtml(item.city)}</span>${item.median == null ? '<span class="explore-city-empty">No matching sales</span>' : `<span class="explore-city-track"><span class="explore-city-bar" style="display:block;width:${item.median/max*100}%"></span></span><span class="explore-city-value">${money(item.median)}</span>`}</div>`).join("");
  }

  function renderComparison() {
    const picks = [state.compareA, state.compareB];
    const stats = picks.map((city) => {
      const matches = RECORDS.filter((row) => recordMatches(row, false, city));
      return { city, count: matches.length, median: median(matches.map((row) => row[FIELD.price])) };
    });
    $("explore-comparison").innerHTML = stats.map((item) => `<article class="comparison-card"><h4>${escapeHtml(item.city)}</h4><div class="comparison-stats"><div><strong>${money(item.median)}</strong><span>Median sale price</span></div><div><strong>${item.count.toLocaleString()}</strong><span>Matching sales</span></div></div></article>`).join("");
  }

  function sortDisplay() { return `${SORT_FIELDS[sortKey]}, ${sortDirection === "asc" ? "ascending" : "descending"}`; }
  const labels = { id: "Listing ID", city: "City and state", date: "Sale date", price: "Sale price", beds: "Bedrooms", area: "Living area", garage: "Garage" };
  function cellValue(row, key) {
    if (key === "city") return rowCity(row);
    if (key === "date") return row[FIELD.date] || "No date";
    if (key === "price") return money(row[FIELD.price]);
    if (key === "beds") return row[FIELD.beds];
    if (key === "area") return row[FIELD.area] == null ? "Unknown" : `${row[FIELD.area].toLocaleString()} sq ft`;
    if (key === "garage") return row[FIELD.garage] == null ? "Unknown" : row[FIELD.garage] === 1 ? "Yes" : "No";
    return row[FIELD.id];
  }

  function renderResults(rows) {
    const n = rows.length;
    extraPage = Math.max(1, Math.min(extraPage, Math.max(1, Math.ceil(n/10)-1)));
    const visibleEnd = extraOpen ? Math.min(n, (extraPage+1)*10) : Math.min(n,10);
    $("explore-results-count").textContent = n ? `Showing 1–${visibleEnd.toLocaleString()} of ${n.toLocaleString()} matching ${n === 1 ? "sale" : "sales"}` : "Showing 0 matching sales";
    if (!n) { $("explore-results-content").innerHTML = '<p class="explore-empty">No matching sales. Adjust or reset the filters to see results.</p>'; return; }
    const headers = Object.entries(labels).map(([key,label]) => `<th scope="col" aria-sort="${sortKey===key ? (sortDirection==="asc" ? "ascending" : "descending") : "none"}"><button type="button" data-sort="${key}" aria-label="Sort by ${label}${sortKey===key ? `, currently ${sortDirection==="asc" ? "ascending" : "descending"}` : ""}"><span>${label}</span><span class="sort-icon" aria-hidden="true"></span></button></th>`).join("");
    const rowHtml = (row) => Object.keys(labels).map((key) => `<td data-label="${labels[key]}">${escapeHtml(cellValue(row,key))}</td>`).join("");
    const pageStart = extraOpen ? extraPage*10 : 0;
    const pageRows = extraOpen ? rows.slice(pageStart, Math.min(n,(extraPage+1)*10)) : [];
    const totalPages = Math.ceil(n/10);
    const currentExtra = Math.min(extraPage, Math.max(1,totalPages-1));
    const additional = totalPages > 1 ? `<details class="explore-more" id="explore-more" ${extraOpen?"open":""}><summary>Show more results</summary><div class="explore-pagination" aria-label="Additional results pages"><button class="page-button" type="button" data-page="first" ${currentExtra<=1?"disabled":""}>First</button><button class="page-button" type="button" data-page="prev" ${currentExtra<=1?"disabled":""}>Previous</button><span>Page ${currentExtra+1} of ${totalPages}</span><button class="page-button" type="button" data-page="next" ${currentExtra>=totalPages-1?"disabled":""}>Next</button><button class="page-button" type="button" data-page="last" ${currentExtra>=totalPages-1?"disabled":""}>Last</button><span>Showing ${pageStart+1}–${pageStart+pageRows.length} of ${n.toLocaleString()}</span></div><div class="explore-table-wrap"><table class="explore-table"><thead><tr>${headers}</tr></thead><tbody>${pageRows.map((row)=>`<tr data-listing-id="${escapeHtml(row[FIELD.id])}">${rowHtml(row)}</tr>`).join("")}</tbody></table></div></details>` : '<details class="explore-more"><summary>Show more results</summary><p class="panel-note">All matching sales fit in the first 10 rows.</p></details>';
    $("explore-results-content").innerHTML = `<div class="results-toolbar"><label>Sort by<select id="explore-sort">${Object.entries(labels).map(([key,label])=>`<option value="${key}" ${sortKey===key?"selected":""}>${label}</option>`).join("")}</select></label><button type="button" class="page-button" id="explore-sort-direction">${sortDirection==="asc"?"Ascending ↑":"Descending ↓"}</button><span class="sort-state" aria-live="polite">Active sort: ${escapeHtml(sortDisplay())}</span></div><div class="explore-table-wrap"><table class="explore-table"><thead><tr>${headers}</tr></thead><tbody>${rows.slice(0,10).map((row)=>`<tr data-listing-id="${escapeHtml(row[FIELD.id])}">${rowHtml(row)}</tr>`).join("")}</tbody></table></div>${additional}`;
    const detail = $("explore-more");
    if (detail) detail.addEventListener("toggle", () => {
      if (detail.open !== extraOpen) { extraOpen = detail.open; renderResults(lastMatches); updateShareUrl(); }
    });
  }

  function resetResults() { extraPage = 1; extraOpen = false; }
  function renderAll(shouldUpdateUrl = true) {
    syncControls();
    const rows = RECORDS.filter((row) => recordMatches(row));
    lastMatches = sortedRows(rows);
    const prices = lastMatches.map((r) => r[FIELD.price]);
    const cities = new Set(lastMatches.map(rowCity));
    $("explore-count").textContent = lastMatches.length.toLocaleString();
    $("explore-median").textContent = money(median(prices));
    $("explore-location-count").textContent = cities.size.toLocaleString();
    const undated = !state.year ? lastMatches.filter((r) => !r[FIELD.date]).length : 0;
    $("explore-scope").textContent = `After price, bedroom, area, garage${state.city || state.state ? ", and location" : ""}${state.year ? `, and ${state.year}` : ""} filters${undated ? `; includes ${undated} without a sale date` : ""}.`;
    $("map-active-label").textContent = state.city || (state.state ? `${state.state} selected` : "All locations");
    renderCityChart(lastMatches);
    renderComparison();
    renderResults(lastMatches);
    renderMap();
    setTheme(state.theme, false);
    if (shouldUpdateUrl) updateShareUrl();
  }

  function bindControls() {
    $("explore-city").addEventListener("change", (event) => { state.city = event.target.value; state.state = state.city ? stateForCity(state.city) : ""; resetResults(); renderAll(); });
    $("explore-state").addEventListener("change", (event) => { state.state = event.target.value; state.city = ""; resetResults(); renderAll(); });
    $("explore-year").addEventListener("change", (event) => { state.year = event.target.value; resetResults(); renderAll(); });
    $("explore-beds").addEventListener("change", (event) => { state.beds = event.target.value; resetResults(); renderAll(); });
    $("explore-garage").addEventListener("change", (event) => { state.garage = event.target.value; resetResults(); renderAll(); });
    $("explore-price-min").addEventListener("change", (event) => changePrice("min", event.target.value));
    $("explore-price-max").addEventListener("change", (event) => changePrice("max", event.target.value));
    for (const [id, side] of [["explore-area-min-range","min"],["explore-area-max-range","max"]]) $(id).addEventListener("input", (event) => changeArea(side,event.target.value));
    for (const [id, side] of [["explore-area-min","min"],["explore-area-max","max"]]) $(id).addEventListener("change", (event) => changeArea(side,event.target.value));
    $("explore-compare-a").addEventListener("change", (event) => { state.compareA=event.target.value; renderComparison(); updateShareUrl(); });
    $("explore-compare-b").addEventListener("change", (event) => { state.compareB=event.target.value; renderComparison(); updateShareUrl(); });
    $("explore-theme").addEventListener("click", () => setTheme(state.theme === "dark" ? "light" : "dark"));
    $("explore-reset").addEventListener("click", () => { state = { ...DEFAULTS }; sortKey="date"; sortDirection="desc"; resetResults(); syncControls(); renderAll(); });
    $("explore-copy").addEventListener("click", copyShareLink);
    $("explore-results-content").addEventListener("click", (event) => {
      const sort = event.target.closest("[data-sort]");
      if (sort) {
        const key=sort.dataset.sort;
        sortDirection = sortKey===key ? (sortDirection==="asc"?"desc":"asc") : (key==="date"?"desc":"asc");
        sortKey=key; resetResults(); renderAll(); return;
      }
      const page = event.target.closest("[data-page]");
      if (page) {
        const maxPage=Math.max(1,Math.ceil(lastMatches.length/10)-1);
        if (page.dataset.page==="first") extraPage=1;
        if (page.dataset.page==="prev") extraPage=Math.max(1,extraPage-1);
        if (page.dataset.page==="next") extraPage=Math.min(maxPage,extraPage+1);
        if (page.dataset.page==="last") extraPage=maxPage;
        extraOpen=true; renderResults(lastMatches); updateShareUrl(); return;
      }
      if (event.target.closest("#explore-sort-direction")) {
        sortDirection=sortDirection==="asc"?"desc":"asc"; resetResults(); renderAll();
      }
    });
    $("explore-results-content").addEventListener("change", (event) => {
      if (event.target.id==="explore-sort") {
        sortKey=event.target.value;
        sortDirection=sortKey==="date"?"desc":"asc";
        resetResults(); renderAll();
      }
    });
  }

  function changePrice(side, value) {
    const key=side==="min"?"priceMin":"priceMax";
    state[key]=Math.round(clamp(value,LOW_PRICE,HIGH_PRICE));
    if(state.priceMin>state.priceMax){ if(side==="min")state.priceMax=state.priceMin;else state.priceMin=state.priceMax; }
    resetResults(); renderAll();
  }
  function changeArea(side,value) {
    const key=side==="min"?"areaMin":"areaMax";
    state[key]=Math.round(clamp(value,0,AREA_MAX));
    if(state.areaMin>state.areaMax){ if(side==="min")state.areaMax=state.areaMin;else state.areaMin=state.areaMax; }
    resetResults(); renderAll();
  }

  async function copyShareLink() {
    const status=$("explore-share-status");
    try {
      await navigator.clipboard.writeText(location.href);
      status.textContent="Share link copied.";
    } catch (_) {
      const box=document.createElement("textarea"); box.value=location.href; box.style.position="fixed"; box.style.opacity="0"; document.body.append(box); box.select();
      const copied=document.execCommand("copy"); box.remove();
      status.textContent=copied?"Share link copied.":"Copy this link from your browser address bar.";
    }
  }

  function start() {
    readShareState();
    populateControls();
    bindControls();
    setTheme(state.theme,false);
    renderAll(false);
  }
  function bindVisualTooltips() {
    const tooltip = document.createElement("div");
    tooltip.className = "visual-tooltip";
    tooltip.id = "visual-chart-tooltip";
    tooltip.setAttribute("role", "tooltip");
    tooltip.hidden = true;
    document.body.appendChild(tooltip);
    let active = null;

    function findMessage(node) {
      if (node && node.nodeType !== 1) node = node.parentElement;
      if (!node || !node.closest) return null;
      const target = node.closest('[title], rect, circle, line, path, .histogram-bin, .month-cell, .dotplot-dot, .mobile-rank-dot, .mobile-dot');
      if (!target) return null;
      let message = target.getAttribute("data-visual-tooltip") || target.getAttribute("title");
      if (message) {
        target.setAttribute("data-visual-tooltip", message);
        target.removeAttribute("title");
      }
      const svgTitle = Array.from(target.children || []).find((child) => child.localName === "title");
      if (!message && svgTitle) message = svgTitle.textContent.trim();
      if (svgTitle) {
        target.setAttribute("data-visual-tooltip", message);
        svgTitle.remove();
      }
      if (!message) return null;
      if (!target.hasAttribute("aria-label")) target.setAttribute("aria-label", message);
      target.setAttribute("aria-describedby", tooltip.id);
      return { target, message };
    }

    function place(x, y) {
      tooltip.hidden = false;
      const rect = tooltip.getBoundingClientRect();
      const left = x + rect.width + 16 > window.innerWidth ? Math.max(8, x - rect.width - 12) : x + 12;
      const top = y + rect.height + 16 > window.innerHeight ? Math.max(8, y - rect.height - 12) : y + 12;
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
    }

    document.addEventListener("pointerover", (event) => {
      const found = findMessage(event.target);
      if (!found) return;
      active = found.target;
      tooltip.textContent = found.message;
      place(event.clientX, event.clientY);
    });
    document.addEventListener("pointermove", (event) => {
      if (active) place(event.clientX, event.clientY);
    });
    document.addEventListener("pointerout", (event) => {
      if (active && (!event.relatedTarget || !active.contains(event.relatedTarget))) {
        active = null;
        tooltip.hidden = true;
      }
    });
    document.addEventListener("focusin", (event) => {
      const found = findMessage(event.target);
      if (!found) return;
      active = found.target;
      tooltip.textContent = found.message;
      const rect = found.target.getBoundingClientRect();
      place(rect.left + rect.width / 2, rect.top + rect.height / 2);
    });
    document.addEventListener("focusout", (event) => {
      if (active && (!event.relatedTarget || !active.contains(event.relatedTarget))) {
        active = null;
        tooltip.hidden = true;
      }
    });
    window.addEventListener("blur", () => { active = null; tooltip.hidden = true; });
  }
  bindVisualTooltips();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();
