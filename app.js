const $ = (id) => document.getElementById(id);
const setText = (id, value) => { const el = $(id); if (el) el.textContent = value; };
const setHTML = (id, value) => { const el = $(id); if (el) el.innerHTML = value; };
const NO_SLOT = "__NO_MENTIONED_SLOT__";
const PAGE_SIZE = 200;
const KINDS = [{ value: "timetable", label: "Lectures and labs" }, { value: "tutorial", label: "Tutorials" }];
const state = { data: {}, courses: [], departments: new Set(), slots: new Set(), subSlots: new Set(), types: new Set(), kinds: new Set(KINDS.map(k => k.value)), search: "", sort: "department", limit: PAGE_SIZE };
const grading = { loaded: false, failed: false, info: null, courses: {} };
const drawer = { course: null, year: null, division: "all", yearPicked: false };

const dayNames = { Mon: "Mon", Tue: "Tue", Wed: "Wed", Thu: "Thu", Fri: "Fri", Sat: "Sat", Sun: "Sun" };
const slotOrder = (a, b) => {
  const rank = s => /^\d+$/.test(s) ? Number(s) : s === "L" ? 13 : s === "X" ? 14 : 15;
  return rank(a) - rank(b);
};
const MEET_RE = /(Mon|Tue|Wed|Thu|Fri|Sat|Sun)-([A-Za-z0-9]+)-(\d{2}:\d{2}):\d{2}-(\d{2}:\d{2}):\d{2}/g;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function subSlots(raw) {
  const s = String(raw || ""); const out = new Set(); let m;
  const re = new RegExp(MEET_RE.source, "g");
  while ((m = re.exec(s)) !== null) out.add(m[2].toUpperCase());
  return [...out];
}
function groupOf(sub) { const m = String(sub).match(/^(\d+|L|X)/i); return m ? m[1].toUpperCase() : ""; }
function slotCode(raw) {
  const s = String(raw || "").trim();
  const m = s.match(/^(\d+|L|X)(?=\s|Mon|Tue|Wed|Thu|Fri|Sat|Sun|$)/i);
  if (m) return m[1].toUpperCase();
  const subs = subSlots(s);
  return subs.length ? groupOf(subs[0]) : "";
}
const subSlotOrder = (a, b) => slotOrder(groupOf(a), groupOf(b)) || a.localeCompare(b, undefined, { numeric: true });
function parseMeetings(raw) {
  const s = String(raw || "");
  const re = new RegExp(MEET_RE.source, "g");
  const out = []; let m;
  while ((m = re.exec(s)) !== null) out.push(`${dayNames[m[1]]} · ${m[2]} · ${m[3]}–${m[4]}`);
  return [...new Set(out)];
}
// ASC writes people as "I - Name" glued together, e.g. "A - Rohit GuptaI - Rohit Nanavati".
// "I" rows are the instructors. Other role letters (A, C) are kept as "also listed".
function parsePeople(raw) {
  const s = String(raw || "").trim();
  if (!s || s === "-") return { main: [], others: [] };
  const people = [];
  const re = /(I|A|C) - (.*?)(?=(?:I|A|C) - |$)/g; let m;
  while ((m = re.exec(s)) !== null) { const name = m[2].replace(/\s+/g, " ").trim(); if (name) people.push({ role: m[1], name }); }
  if (!people.length) return { main: [s], others: [] };
  const uniq = arr => [...new Set(arr)];
  const main = uniq(people.filter(p => p.role === "I").map(p => p.name));
  const others = uniq(people.filter(p => p.role !== "I").map(p => p.name)).filter(n => !main.includes(n));
  return main.length ? { main, others } : { main: others, others: [] };
}
const normCode = code => String(code || "").replace(/\s+/g, "").toUpperCase();

function buildCourses() {
  state.courses = Object.entries(state.data).flatMap(([department, courses]) =>
    (Array.isArray(courses) ? courses : []).map((course, index) => {
      const people = parsePeople(course.instructor);
      const subs = subSlots(course.slot);
      return {
        ...course, department, people, subs,
        slotGroup: slotCode(course.slot),
        meetings: parseMeetings(course.slot),
        kind: String(course.type || "").toLowerCase() === "tutorial" ? "tutorial" : "timetable",
        codeKey: normCode(course.code),
        searchText: [course.code, course.name, people.main.join(" "), people.others.join(" "), department, course.course_type, course.slot].join(" ").toLowerCase(),
        _key: `${department}-${course.serial_no}-${course.code}-${index}`
      };
    })
  );
}
function uniqueValues(items, key) { return [...new Set(items.map(x => x[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b)); }

function renderFilters() {
  const courses = state.courses;
  const depts = Object.keys(state.data).sort((a, b) => a.localeCompare(b));
  setHTML("department-list", depts.map(d => `<label class="check-item" data-dept="${escapeHtml(d.toLowerCase())}"><input type="checkbox" data-department="${escapeHtml(d)}" ${state.departments.has(d) ? "checked" : ""}><span>${escapeHtml(d)}</span><span class="item-count">${(state.data[d] || []).length}</span></label>`).join(""));
  const deptQuery = ($("dept-search")?.value || "").toLowerCase();
  if (deptQuery) document.querySelectorAll("#department-list .check-item").forEach(el => el.hidden = !el.dataset.dept.includes(deptQuery));

  const slots = [...new Set(courses.map(c => c.slotGroup).filter(Boolean))].sort(slotOrder);
  const slotButtons = [...slots.map(s => ({ value: s, label: s })), { value: NO_SLOT, label: "No mentioned slot" }];
  setHTML("slot-list", slotButtons.map(({ value, label }) => `<button type="button" class="slot-option ${state.slots.has(value) ? "active" : ""}" data-slot="${escapeHtml(value)}" aria-pressed="${state.slots.has(value)}">${escapeHtml(label)}</button>`).join(""));

  const subCounts = new Map();
  courses.forEach(c => c.subs.forEach(x => subCounts.set(x, (subCounts.get(x) || 0) + 1)));
  const subs = [...subCounts.keys()].sort(subSlotOrder);
  const visibleSubs = state.slots.size ? subs.filter(x => state.slots.has(groupOf(x)) || state.subSlots.has(x)) : subs;
  const groups = [...new Set(visibleSubs.map(groupOf))];
  setHTML("subslot-list", groups.map(g => `<div class="subslot-row"><span class="subslot-label">${escapeHtml(g)}</span>${visibleSubs.filter(x => groupOf(x) === g).map(x => `<button type="button" class="slot-option subslot-option ${state.subSlots.has(x) ? "active" : ""}" data-subslot="${escapeHtml(x)}" aria-pressed="${state.subSlots.has(x)}" title="${subCounts.get(x)} entries">${escapeHtml(x)}</button>`).join("")}</div>`).join(""));

  const kindCounts = Object.fromEntries(KINDS.map(k => [k.value, courses.filter(c => c.kind === k.value).length]));
  setHTML("kind-list", KINDS.map(k => `<label class="check-item"><input type="checkbox" data-kind="${k.value}" ${state.kinds.has(k.value) ? "checked" : ""}><span>${k.label}</span><span class="item-count">${kindCounts[k.value]}</span></label>`).join(""));

  const types = uniqueValues(courses, "course_type");
  setHTML("type-list", types.map(t => `<label class="check-item"><input type="checkbox" data-type="${escapeHtml(t)}" ${state.types.has(t) ? "checked" : ""}><span>${escapeHtml(t)}</span></label>`).join(""));
  updateFilterCounts();
}
function updateFilterCounts() {
  setText("dept-count", `${state.departments.size} selected`);
  setText("slot-count", state.slots.size ? `${state.slots.size} selected` : "All slots");
  setText("subslot-count", state.subSlots.size ? `${state.subSlots.size} selected` : "Any");
}

function filteredCourses() {
  const q = state.search.trim().toLowerCase();
  const sortKey = state.sort;
  return state.courses.filter(c => {
    if (!state.kinds.has(c.kind)) return false;
    if (state.departments.size && !state.departments.has(c.department)) return false;
    if (state.subSlots.size) {
      if (!c.subs.some(x => state.subSlots.has(x))) return false;
    } else if (state.slots.size) {
      if (c.slotGroup ? !state.slots.has(c.slotGroup) : !state.slots.has(NO_SLOT)) return false;
    }
    if (state.types.size && !state.types.has(c.course_type)) return false;
    if (q && !c.searchText.includes(q)) return false;
    return true;
  }).sort((a, b) =>
    String(a[sortKey] || "").localeCompare(String(b[sortKey] || ""), undefined, { numeric: true }) ||
    String(a.code || "").localeCompare(String(b.code || ""), undefined, { numeric: true })
  );
}

let lastRows = [];
function renderResults() {
  const rows = filteredCourses();
  lastRows = rows;
  const shown = Math.min(rows.length, state.limit);
  setText("result-summary", `${rows.length} of ${state.courses.length} course entries`);
  setText("showing-count", rows.length ? `Showing ${shown} of ${rows.length} entries` : "");
  setHTML("course-rows", rows.slice(0, shown).map((c, i) => {
    const hasGrades = grading.loaded && grading.courses[c.codeKey];
    return `<tr class="course-row" tabindex="0" data-index="${i}" aria-label="Open ${escapeHtml(c.code)} details">
      <td><div class="course-code">${escapeHtml(c.code || "—")}${c.kind === "tutorial" ? `<span class="kind-tag">Tutorial</span>` : ""}${hasGrades ? `<span class="grade-tag" title="Past grading available">Grades</span>` : ""}</div><div class="course-name">${escapeHtml(c.name || "Untitled course")}</div><div class="instructor">${escapeHtml(c.people.main.join(", ") || "Instructor not listed")}</div></td>
      <td><div class="dept-name">${escapeHtml(c.department)}</div></td>
      <td><span class="type-pill">${escapeHtml(c.course_type || "Unspecified")}</span></td>
      <td>${c.slotGroup ? `<span class="slot-pill">${escapeHtml(c.slotGroup)}</span>` : ""}${c.meetings.length ? c.meetings.map(m => `<div class="meeting">${escapeHtml(m)}</div>`).join("") : `<span class="no-slot">${c.slot ? "Timing details unavailable" : "No slot assigned"}</span>`}</td>
      <td>${c.link ? `<a class="open-link" href="${escapeHtml(c.link)}" target="_blank" rel="noopener noreferrer" title="Open on ASC" aria-label="Open ${escapeHtml(c.code)} on ASC">↗</a>` : ""}</td>
    </tr>`;
  }).join(""));
  const more = $("more-wrap");
  if (more) {
    more.hidden = shown >= rows.length;
    const left = rows.length - shown;
    setText("more-btn", `Show ${Math.min(PAGE_SIZE, left)} more (${left} left)`);
  }
  if ($("empty-state")) $("empty-state").hidden = rows.length !== 0;
  if ($("course-rows")?.closest("table")) $("course-rows").closest("table").hidden = rows.length === 0;
  setHTML("active-filters", [
    ...[...state.departments].map(x => `<span class="filter-chip">${escapeHtml(x)}</span>`),
    ...[...state.slots].map(x => `<span class="filter-chip">${x === NO_SLOT ? "No mentioned slot" : `Slot ${escapeHtml(x)}`}</span>`),
    ...[...state.subSlots].sort(subSlotOrder).map(x => `<span class="filter-chip">${escapeHtml(x)}</span>`),
    ...KINDS.filter(k => !state.kinds.has(k.value)).map(k => `<span class="filter-chip">No ${k.label.toLowerCase()}</span>`),
    ...[...state.types].map(x => `<span class="filter-chip">${escapeHtml(x)}</span>`)
  ].join(""));
}
function render() { state.limit = PAGE_SIZE; updateFilterCounts(); renderResults(); }
function reset() {
  state.departments.clear(); state.slots.clear(); state.subSlots.clear(); state.types.clear();
  state.kinds = new Set(KINDS.map(k => k.value)); state.search = "";
  if ($("course-search")) $("course-search").value = "";
  if ($("dept-search")) $("dept-search").value = "";
  renderFilters(); render();
}

/* ---------- grading stats (from ResoBin) ---------- */
const LETTER = ["AP", "AA", "AB", "BB", "BC", "CC", "CD", "DD", "FF", "FR"];
const OTHER = ["PP", "NP", "II", "AU", "DX"];
const POINTS = { AP: 10, AA: 10, AB: 9, BB: 8, BC: 7, CC: 6, CD: 5, DD: 4, FF: 0, FR: 0 };
const OTHER_NAMES = { PP: "Pass", NP: "Not passed", II: "Incomplete", AU: "Audit", DX: "Deferred" };

async function loadGrading() {
  try {
    const r = await fetch("./grading_stats.json", { cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    grading.info = j; grading.courses = j.courses || {}; grading.loaded = true;
  } catch (err) {
    grading.failed = true; console.warn("Grading stats unavailable:", err);
  }
  if (state.courses.length) renderResults();
  if (drawer.course) { pickDefaultYear(); renderGrading(); }
}

// Open on the most recent semester that has data, unless the user already chose a tab.
function pickDefaultYear() {
  if (drawer.yearPicked || !drawer.course) return;
  const entry = grading.courses[drawer.course.codeKey] || {};
  const firstWithData = semesterList().find(s => hasData(entry[s.year]));
  drawer.year = String((firstWithData || semesterList()[0]).year);
}
// ResoBin sometimes returns a semester with 0 students and no grades. Treat that as no data.
function hasData(rec) {
  if (!rec) return false;
  const anyGrades = Object.values(rec.divisions || {}).some(d => Object.keys(d.grades || {}).length);
  return anyGrades || (rec.students || 0) > 0;
}
function semesterList() {
  return grading.info?.semesters?.length ? grading.info.semesters : [{ year: 2025, semester: 2 }, { year: 2024, semester: 2 }, { year: 2023, semester: 2 }];
}
function combine(entry, division) {
  const divs = entry.divisions || {};
  const names = division === "all" ? Object.keys(divs) : [division];
  const g = {}; let listedTotal = 0;
  names.forEach(n => { const d = divs[n]; if (!d) return; listedTotal += d.total || 0; Object.entries(d.grades || {}).forEach(([k, v]) => g[k] = (g[k] || 0) + v); });
  return { grades: g, listedTotal };
}

function openCourse(course) {
  drawer.course = course;
  drawer.division = "all";
  drawer.yearPicked = false;
  pickDefaultYear();
  setText("drawer-code", course.code || "");
  setText("drawer-title", course.name || "Untitled course");
  renderGrading();
  renderDetails();
  $("drawer").hidden = false; $("drawer-backdrop").hidden = false;
  document.body.classList.add("drawer-open");
  requestAnimationFrame(() => $("drawer").classList.add("open"));
  $("drawer-close").focus();
  try { history.replaceState(null, "", `#course=${encodeURIComponent(course.codeKey)}`); } catch (e) { /* ignore */ }
}
function closeCourse() {
  if (!drawer.course) return;
  const code = drawer.course._key;
  drawer.course = null;
  $("drawer").classList.remove("open");
  $("drawer").hidden = true; $("drawer-backdrop").hidden = true; $("chart-tip").hidden = true;
  document.body.classList.remove("drawer-open");
  try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* ignore */ }
  const row = [...document.querySelectorAll(".course-row")].find(r => lastRows[+r.dataset.index]?._key === code);
  row?.focus();
}

function renderGrading() {
  const course = drawer.course; if (!course) return;
  const entry = grading.courses[course.codeKey] || {};
  const sems = semesterList();
  setHTML("year-tabs", sems.map(s => {
    const has = hasData(entry[s.year]);
    const active = String(s.year) === drawer.year;
    return `<button type="button" role="tab" class="year-tab ${active ? "active" : ""} ${has ? "" : "empty"}" data-year="${s.year}" aria-selected="${active}">${s.year} · Sem ${s.semester}${has ? "" : `<span class="tab-sub">no data</span>`}</button>`;
  }).join(""));

  if (!grading.loaded) {
    setHTML("grading-body", grading.failed
      ? `<div class="grade-empty"><h3>Grading data didn’t load</h3><p>grading_stats.json is missing or broken. The rest of the site still works.</p></div>`
      : `<div class="grade-empty"><p>Loading grading data…</p></div>`);
    return;
  }
  const sem = sems.find(s => String(s.year) === drawer.year) || sems[0];
  const rec = hasData(entry[drawer.year]) ? entry[drawer.year] : null;
  if (!rec) {
    const anyData = sems.some(s => hasData(entry[s.year]));
    setHTML("grading-body", `<div class="grade-empty"><h3>No grading data for ${sem.year} · Sem ${sem.semester}</h3><p>${anyData
      ? "ResoBin has nothing for this semester. The course may not have run then, or the grades aren’t up yet."
      : "ResoBin has no Semester 2 grading for this course in these years. It may be new, or it may usually run in Semester 1."}</p>${resobinLink(course)}</div>`);
    return;
  }
  const divNames = Object.keys(rec.divisions || {}).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (drawer.division !== "all" && !divNames.includes(drawer.division)) drawer.division = "all";
  const { grades, listedTotal } = combine(rec, drawer.division);
  const graded = Object.values(grades).reduce((a, b) => a + b, 0);
  const letterN = LETTER.reduce((s, k) => s + (grades[k] || 0), 0);
  const avg = letterN ? LETTER.reduce((s, k) => s + (grades[k] || 0) * POINTS[k], 0) / letterN : null;
  const pct = n => graded ? `${Math.round(n / graded * 100)}%` : "—";
  const top = (grades.AP || 0) + (grades.AA || 0);
  const fail = (grades.FF || 0) + (grades.FR || 0);
  const students = drawer.division === "all" ? (rec.students || listedTotal) : listedTotal;

  const keys = [...LETTER.filter(k => grades[k] !== undefined || ["AA", "AB", "BB", "BC", "CC", "CD", "DD", "FF"].includes(k)), ...OTHER.filter(k => grades[k])];
  const max = Math.max(1, ...keys.map(k => grades[k] || 0));
  const divChips = divNames.length > 1
    ? `<div class="div-chips" role="group" aria-label="Division">${["all", ...divNames].map(d => `<button type="button" class="div-chip ${drawer.division === d ? "active" : ""}" data-division="${escapeHtml(d)}" aria-pressed="${drawer.division === d}">${d === "all" ? "All divisions" : escapeHtml(d)}</button>`).join("")}</div>`
    : "";
  const note = `<div class="grade-chart" role="img" aria-label="Grade distribution bar chart">${keys.map(k => {
        const v = grades[k] || 0;
        const h = v ? Math.max(3, Math.round(v / max * 100)) : 0;
        const other = OTHER.includes(k);
        return `<div class="bar-col" data-grade="${k}" data-count="${v}" data-pct="${pct(v)}" data-name="${other ? OTHER_NAMES[k] : k}"><div class="bar-track"><div class="bar ${other ? "bar-other" : ""}" style="height:${h}%"></div></div><div class="bar-label">${k}</div><div class="bar-count">${v}</div></div>`;
      }).join("")}</div>
      ${keys.some(k => OTHER.includes(k)) ? `<p class="chart-note"><span class="swatch other"></span>Grey bars are non-letter grades: ${keys.filter(k => OTHER.includes(k)).map(k => `${k} = ${OTHER_NAMES[k]}`).join(", ")}.</p>` : ""}`;

  if (graded === 0) {
    setHTML("grading-body", `<div class="grade-empty"><h3>${students} students, no grade breakdown</h3><p>ResoBin lists this semester but doesn’t give the grades.</p>${resobinLink(course)}</div>`);
    return;
  }
  setHTML("grading-body", `
    ${divChips}
    <div class="stat-row">
      <div class="stat"><div class="stat-value">${students}</div><div class="stat-label">Students</div></div>
      <div class="stat"><div class="stat-value">${avg === null ? "—" : avg.toFixed(2)}</div><div class="stat-label">Average grade point</div></div>
      <div class="stat"><div class="stat-value">${pct(top)}</div><div class="stat-label">AA or above</div></div>
      <div class="stat"><div class="stat-value">${pct(fail)}</div><div class="stat-label">FF or FR</div></div>
    </div>
    ${note}
    ${graded && listedTotal && listedTotal !== graded ? `<p class="chart-note">ResoBin gives a total of ${listedTotal}, but its grade list adds up to ${graded}. The percentages use ${graded}.</p>` : ""}
    <p class="source-note">Source: ResoBin, as of ${escapeHtml(grading.info?.fetched || "")}. Average counts letter grades only (AP and AA = 10 … DD = 4, FF and FR = 0). ${resobinLink(course)}</p>`);
}
function resobinLink(course) {
  return `<a class="inline-link" href="https://resobin.gymkhana.iitb.ac.in/courses/${encodeURIComponent(course.codeKey)}" target="_blank" rel="noopener noreferrer">Open on ResoBin ↗</a>`;
}
function renderDetails() {
  const c = drawer.course;
  const siblings = state.courses.filter(x => x.codeKey === c.codeKey && x._key !== c._key);
  const row = (label, value) => value ? `<div class="detail-row"><div class="detail-label">${label}</div><div class="detail-value">${value}</div></div>` : "";
  setHTML("drawer-details", `
    <h3>This semester</h3>
    ${row("Department", escapeHtml(c.department))}
    ${row("Type", `${escapeHtml(c.course_type || "Unspecified")}${c.kind === "tutorial" ? " · Tutorial" : ""}`)}
    ${row("Instructors", escapeHtml(c.people.main.join(", ") || "Not listed"))}
    ${row("Also listed", escapeHtml(c.people.others.join(", ")))}
    ${row("Slot", c.slotGroup ? `<span class="slot-pill">${escapeHtml(c.slotGroup)}</span>` : "No slot assigned")}
    ${row("Timings", c.meetings.length ? c.meetings.map(m => `<div>${escapeHtml(m)}</div>`).join("") : "")}
    ${siblings.length ? row("Other rows", [...siblings.reduce((m, s) => { const t = `${s.kind === "tutorial" ? "Tutorial" : s.course_type || "Entry"}${s.slotGroup ? ` · slot ${s.slotGroup}` : ""}`; m.set(t, (m.get(t) || 0) + 1); return m; }, new Map())].map(([t, n]) => escapeHtml(n > 1 ? `${t} (×${n})` : t)).join("<br>")) : ""}
    ${c.link ? `<a class="primary-button link-button" href="${escapeHtml(c.link)}" target="_blank" rel="noopener noreferrer">Open on ASC ↗</a>` : ""}`);
}

/* ---------- data load ---------- */
async function loadData() {
  if ($("error-state")) $("error-state").hidden = true;
  setText("result-summary", "Loading catalogue…");
  try {
    const response = await fetch("./all_courses.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status} while fetching all_courses.json`);
    const json = await response.json();
    if (!json || Array.isArray(json) || typeof json !== "object") throw new Error("The JSON should be an object whose keys are department names");
    state.data = json;
    buildCourses();
    renderFilters(); render();
    openFromHash();
  } catch (err) {
    if ($("course-rows")?.closest("table")) $("course-rows").closest("table").hidden = true;
    if ($("empty-state")) $("empty-state").hidden = true;
    if ($("more-wrap")) $("more-wrap").hidden = true;
    if ($("error-state")) $("error-state").hidden = false;
    setText("error-message", `${err.message}. Keep all_courses.json in the same folder as index.html and open the site through a web server (GitHub Pages works).`);
    console.error("Course Finder error:", err);
  }
}
function openFromHash() {
  const m = location.hash.match(/^#course=([^&]+)/);
  if (!m) return;
  const key = normCode(decodeURIComponent(m[1]));
  const c = state.courses.find(x => x.codeKey === key && x.kind === "timetable") || state.courses.find(x => x.codeKey === key);
  if (c) openCourse(c);
}

/* ---------- events ---------- */
$("department-list")?.addEventListener("change", e => { const d = e.target.dataset.department; if (!d) return; e.target.checked ? state.departments.add(d) : state.departments.delete(d); render(); });
$("slot-list")?.addEventListener("click", e => { const b = e.target.closest("[data-slot]"); if (!b) return; const s = b.dataset.slot; state.slots.has(s) ? state.slots.delete(s) : state.slots.add(s); renderFilters(); render(); });
$("subslot-list")?.addEventListener("click", e => { const b = e.target.closest("[data-subslot]"); if (!b) return; const s = b.dataset.subslot; state.subSlots.has(s) ? state.subSlots.delete(s) : state.subSlots.add(s); renderFilters(); render(); });
$("clear-subslots")?.addEventListener("click", () => { state.subSlots.clear(); renderFilters(); render(); });
$("kind-list")?.addEventListener("change", e => { const k = e.target.dataset.kind; if (!k) return; e.target.checked ? state.kinds.add(k) : state.kinds.delete(k); render(); });
$("type-list")?.addEventListener("change", e => { const t = e.target.dataset.type; if (!t) return; e.target.checked ? state.types.add(t) : state.types.delete(t); render(); });
$("course-search")?.addEventListener("input", e => { state.search = e.target.value; render(); });
$("dept-search")?.addEventListener("input", e => { const q = e.target.value.toLowerCase(); document.querySelectorAll("#department-list .check-item").forEach(el => el.hidden = !el.dataset.dept.includes(q)); });
$("select-depts")?.addEventListener("click", () => { state.departments = new Set(Object.keys(state.data)); renderFilters(); render(); });
$("clear-depts")?.addEventListener("click", () => { state.departments.clear(); renderFilters(); render(); });
$("sort-select")?.addEventListener("change", e => { state.sort = e.target.value; render(); });
$("reset-btn")?.addEventListener("click", reset); $("empty-reset")?.addEventListener("click", reset);
$("retry-btn")?.addEventListener("click", loadData);
$("more-btn")?.addEventListener("click", () => { state.limit += PAGE_SIZE; renderResults(); });

const rowFromEvent = e => { if (e.target.closest("a")) return null; const tr = e.target.closest(".course-row"); return tr ? lastRows[+tr.dataset.index] : null; };
$("course-rows")?.addEventListener("click", e => { const c = rowFromEvent(e); if (c) openCourse(c); });
$("course-rows")?.addEventListener("keydown", e => { if (e.key !== "Enter" && e.key !== " ") return; const c = rowFromEvent(e); if (c) { e.preventDefault(); openCourse(c); } });

$("drawer-close")?.addEventListener("click", closeCourse);
$("drawer-backdrop")?.addEventListener("click", closeCourse);
document.addEventListener("keydown", e => { if (e.key === "Escape") closeCourse(); });
$("year-tabs")?.addEventListener("click", e => { const b = e.target.closest("[data-year]"); if (!b) return; drawer.year = b.dataset.year; drawer.yearPicked = true; drawer.division = "all"; renderGrading(); });
$("year-tabs")?.addEventListener("keydown", e => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  const tabs = [...document.querySelectorAll(".year-tab")]; const i = tabs.findIndex(t => t.dataset.year === drawer.year);
  const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
  drawer.year = next.dataset.year; drawer.yearPicked = true; drawer.division = "all"; renderGrading(); document.querySelector(`.year-tab[data-year="${drawer.year}"]`)?.focus();
});
$("grading-body")?.addEventListener("click", e => { const b = e.target.closest("[data-division]"); if (!b) return; drawer.division = b.dataset.division; renderGrading(); });

// Chart tooltip: the whole column is the hit target, not just the bar.
const tip = $("chart-tip");
$("grading-body")?.addEventListener("pointermove", e => {
  const col = e.target.closest(".bar-col");
  if (!col || !tip) { if (tip) tip.hidden = true; return; }
  tip.innerHTML = `<strong>${escapeHtml(col.dataset.name)}</strong><span>${col.dataset.count} students · ${col.dataset.pct}</span>`;
  tip.hidden = false;
  const r = col.getBoundingClientRect();
  const bar = col.querySelector(".bar").getBoundingClientRect();
  const anchor = bar.height ? bar.top : bar.bottom; // sit just above the bar, not the whole column
  const x = Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2));
  tip.style.left = `${x}px`; tip.style.top = `${Math.max(8, anchor - tip.offsetHeight - 6)}px`;
});
$("grading-body")?.addEventListener("pointerleave", () => { if (tip) tip.hidden = true; });

window.addEventListener("hashchange", () => { if (state.courses.length && location.hash.startsWith("#course=")) openFromHash(); });

loadData();
loadGrading();
