const $ = (id) => document.getElementById(id);
const setText = (id, value) => { const el = $(id); if (el) el.textContent = value; };
const setHTML = (id, value) => { const el = $(id); if (el) el.innerHTML = value; };
const NO_SLOT = "__NO_MENTIONED_SLOT__";
const state = { data: [], departments: new Set(), slots: new Set(), subSlots: new Set(), types: new Set(), search: "", deptSearch: "", sort: "department" };
const dayNames = {Mon:"Mon",Tue:"Tue",Wed:"Wed",Thu:"Thu",Fri:"Fri",Sat:"Sat",Sun:"Sun"};
const slotOrder = (a,b) => {
  const rank = s => /^\d+$/.test(s) ? Number(s) : s === "L" ? 13 : s === "X" ? 14 : 15;
  return rank(a)-rank(b);
};
const MEET_RE = /(Mon|Tue|Wed|Thu|Fri|Sat|Sun)-([A-Za-z0-9]+)-(\d{2}:\d{2}):\d{2}-(\d{2}:\d{2}):\d{2}/g;
function subSlots(raw) {
  const s = String(raw || ""); const out = new Set(); let m;
  MEET_RE.lastIndex = 0;
  while ((m = MEET_RE.exec(s)) !== null) out.add(m[2].toUpperCase());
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
const subSlotOrder = (a,b) => slotOrder(groupOf(a), groupOf(b)) || a.localeCompare(b, undefined, {numeric:true});
function parseMeetings(raw) {
  const s = String(raw || "");
  const re = new RegExp(MEET_RE.source, "g");
  const out = []; let m;
  while ((m = re.exec(s)) !== null) out.push(`${dayNames[m[1]]} · ${m[2]} · ${m[3]}–${m[4]}`);
  return [...new Set(out)];
}
function allCourses() {
  return Object.entries(state.data).flatMap(([department, courses]) =>
    (Array.isArray(courses) ? courses : []).map((course, index) => ({...course, department, _key:`${department}-${course.serial_no}-${course.code}-${index}`}))
  );
}
function uniqueValues(items, key) { return [...new Set(items.map(x => x[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b)); }
function renderFilters() {
  const courses = allCourses();
  const depts = Object.keys(state.data).sort((a,b)=>a.localeCompare(b));
  setHTML("department-list", depts.map(d => `<label class="check-item" data-dept="${escapeHtml(d.toLowerCase())}"><input type="checkbox" data-department="${escapeHtml(d)}" ${state.departments.has(d)?"checked":""}><span>${escapeHtml(d)}</span><span class="item-count">${(state.data[d]||[]).length}</span></label>`).join(""));
  const slots = [...new Set(courses.map(c=>slotCode(c.slot)).filter(Boolean))].sort(slotOrder);
  const slotButtons = [...slots.map(s=>({value:s,label:s})), {value:NO_SLOT,label:"No mentioned slot"}];
  const subCounts = new Map();
  courses.forEach(c => subSlots(c.slot).forEach(x => subCounts.set(x, (subCounts.get(x)||0)+1)));
  const subs = [...subCounts.keys()].sort(subSlotOrder);
  const visibleSubs = state.slots.size ? subs.filter(x => state.slots.has(groupOf(x)) || state.subSlots.has(x)) : subs;
  const groups = [...new Set(visibleSubs.map(groupOf))];
  setHTML("subslot-list", groups.map(g => `<div class="subslot-row"><span class="subslot-label">${escapeHtml(g)}</span>${visibleSubs.filter(x=>groupOf(x)===g).map(x=>`<button type="button" class="slot-option subslot-option ${state.subSlots.has(x)?"active":""}" data-subslot="${escapeHtml(x)}" aria-pressed="${state.subSlots.has(x)}" title="${subCounts.get(x)} entries">${escapeHtml(x)}</button>`).join("")}</div>`).join(""));
  setHTML("slot-list", slotButtons.map(({value,label})=>`<button type="button" class="slot-option ${state.slots.has(value)?"active":""}" data-slot="${value}" aria-pressed="${state.slots.has(value)}">${label}</button>`).join(""));
  const types = uniqueValues(courses,"course_type");
  setHTML("type-list", types.map(t=>`<label class="check-item"><input type="checkbox" data-type="${escapeHtml(t)}" ${state.types.has(t)?"checked":""}><span>${escapeHtml(t)}</span></label>`).join(""));
  updateFilterCounts();
}
function updateFilterCounts() {
  setText("dept-count", `${state.departments.size} selected`);
  setText("slot-count", state.slots.size ? `${state.slots.size} selected` : "All slots");
  setText("subslot-count", state.subSlots.size ? `${state.subSlots.size} selected` : "Any");
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function filteredCourses() {
  const q = state.search.trim().toLowerCase();
  return allCourses().filter(c => {
    if (state.departments.size && !state.departments.has(c.department)) return false;
    if (state.subSlots.size) {
      if (!subSlots(c.slot).some(x => state.subSlots.has(x))) return false;
    } else if (state.slots.size) {
      const courseSlot = slotCode(c.slot);
      if (courseSlot ? !state.slots.has(courseSlot) : !state.slots.has(NO_SLOT)) return false;
    }
    if (state.types.size && !state.types.has(c.course_type)) return false;
    if (q && ![c.code,c.name,c.instructor,c.department,c.course_type,c.slot].join(" ").toLowerCase().includes(q)) return false;
    return true;
  }).sort((a,b) => {
    const k=state.sort;
    return String(a[k]||"").localeCompare(String(b[k]||""),undefined,{numeric:true}) || String(a.code||"").localeCompare(String(b.code||""),undefined,{numeric:true});
  });
}
function renderResults() {
  const rows = filteredCourses();
  setText("result-summary", `${rows.length} of ${allCourses().length} course entries`);
  setText("showing-count", `Showing ${rows.length} entries`);
  setHTML("course-rows", rows.slice(0,500).map(c => {
    const slot=slotCode(c.slot), meetings=parseMeetings(c.slot);
    return `<tr>
      <td><div class="course-code">${escapeHtml(c.code||"—")}</div><div class="course-name">${escapeHtml(c.name||"Untitled course")}</div><div class="instructor">${escapeHtml(c.instructor||"Instructor not listed")}</div></td>
      <td><div class="dept-name">${escapeHtml(c.department)}</div></td>
      <td><span class="type-pill">${escapeHtml(c.course_type||"Unspecified")}</span><div class="instructor">${escapeHtml(c.type||"")}</div></td>
      <td>${slot?`<span class="slot-pill">${escapeHtml(slot)}</span>`:""}${meetings.length?meetings.map(m=>`<div class="meeting">${escapeHtml(m)}</div>`).join(""):`<span class="no-slot">${c.slot?"Timing details unavailable":"No slot assigned"}</span>`}</td>
      <td>${c.link?`<a class="open-link" href="${escapeHtml(c.link)}" target="_blank" rel="noopener noreferrer" title="Open course details" aria-label="Open ${escapeHtml(c.code)} details">↗</a>`:""}</td>
    </tr>`;
  }).join(""));
  if ($("empty-state")) $("empty-state").hidden = rows.length !== 0;
  if ($("course-rows")?.parentElement) $("course-rows").parentElement.hidden = rows.length === 0;
  setHTML("active-filters", [
    ...[...state.departments].map(x=>`<span class="filter-chip">${escapeHtml(x)}</span>`),
    ...[...state.slots].map(x=>`<span class="filter-chip">${x===NO_SLOT?"No mentioned slot":`Slot ${escapeHtml(x)}`}</span>`),
    ...[...state.subSlots].sort(subSlotOrder).map(x=>`<span class="filter-chip">${escapeHtml(x)}</span>`),
    ...[...state.types].map(x=>`<span class="filter-chip">${escapeHtml(x)}</span>`)
  ].join(""));
}
function render() { updateFilterCounts(); renderResults(); }
function reset() {
  state.departments.clear(); state.slots.clear(); state.subSlots.clear(); state.types.clear(); state.search="";
  if ($("course-search")) $("course-search").value=""; renderFilters(); render();
}
async function loadData() {
  if ($("error-state")) $("error-state").hidden=true;
  if ($("course-rows")?.parentElement) $("course-rows").parentElement.hidden=false;
  setText("result-summary", "Loading catalogue…");
  try {
    const response=await fetch("./all_courses.json",{cache:"no-store"});
    if(!response.ok) throw new Error(`HTTP ${response.status} while fetching all_courses.json`);
    const json=await response.json();
    if(!json || Array.isArray(json) || typeof json!=="object") throw new Error("The JSON should be an object whose keys are department names.");
    state.data=json;
    renderFilters(); render();
  } catch(err) {
    if ($("course-rows")?.parentElement) $("course-rows").parentElement.hidden=true;
    if ($("empty-state")) $("empty-state").hidden=true;
    if ($("error-state")) $("error-state").hidden=false;
    setText("error-message", `${err.message}. Keep all_courses.json in the same folder as index.html and open the site through a web server (GitHub Pages works).`);
    if (!$("error-message")) console.error("Course Finder error:", err);
  }
}
$("department-list")?.addEventListener("change",e=>{const d=e.target.dataset.department;if(!d)return;e.target.checked?state.departments.add(d):state.departments.delete(d);render();});
$("slot-list")?.addEventListener("click",e=>{const s=e.target.dataset.slot;if(!s)return;state.slots.has(s)?state.slots.delete(s):state.slots.add(s);renderFilters();render();});
$("subslot-list")?.addEventListener("click",e=>{const s=e.target.dataset.subslot;if(!s)return;state.subSlots.has(s)?state.subSlots.delete(s):state.subSlots.add(s);renderFilters();render();});
$("clear-subslots")?.addEventListener("click",()=>{state.subSlots.clear();renderFilters();render();});
$("type-list")?.addEventListener("change",e=>{const t=e.target.dataset.type;if(!t)return;e.target.checked?state.types.add(t):state.types.delete(t);render();});
$("course-search")?.addEventListener("input",e=>{state.search=e.target.value;renderResults();});
$("dept-search")?.addEventListener("input",e=>{const q=e.target.value.toLowerCase();document.querySelectorAll("#department-list .check-item").forEach(el=>el.hidden=!el.dataset.dept.includes(q));});
$("select-depts")?.addEventListener("click",()=>{state.departments=new Set(Object.keys(state.data));renderFilters();render();});
$("clear-depts")?.addEventListener("click",()=>{state.departments.clear();renderFilters();render();});
$("sort-select")?.addEventListener("change",e=>{state.sort=e.target.value;renderResults();});
$("reset-btn")?.addEventListener("click",reset); $("empty-reset")?.addEventListener("click",reset);
$("retry-btn")?.addEventListener("click",loadData);
loadData();
