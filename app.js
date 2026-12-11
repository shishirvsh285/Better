const $ = (id) => document.getElementById(id);
const state = { data: [], departments: new Set(), slots: new Set(), types: new Set(), search: "", deptSearch: "", sort: "department" };
const dayNames = {Mon:"Mon",Tue:"Tue",Wed:"Wed",Thu:"Thu",Fri:"Fri",Sat:"Sat",Sun:"Sun"};
const slotOrder = (a,b) => {
  const rank = s => /^\d+$/.test(s) ? Number(s) : s === "L" ? 13 : s === "X" ? 14 : 15;
  return rank(a)-rank(b);
};
function slotCode(raw) {
  const s = String(raw || "").trim();
  const m = s.match(/^(\d+|L|X)/i);
  return m ? m[1].toUpperCase() : "";
}
function parseMeetings(raw) {
  const s = String(raw || "");
  const re = /(Mon|Tue|Wed|Thu|Fri|Sat|Sun)-([A-Za-z0-9]+)-(\d{2}:\d{2}):\d{2}-(\d{2}:\d{2}):\d{2}/g;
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
  $("department-list").innerHTML = depts.map(d => `<label class="check-item" data-dept="${escapeHtml(d.toLowerCase())}"><input type="checkbox" data-department="${escapeHtml(d)}" ${state.departments.has(d)?"checked":""}><span>${escapeHtml(d)}</span><span class="item-count">${(state.data[d]||[]).length}</span></label>`).join("");
  const slots = [...new Set(courses.map(c=>slotCode(c.slot)).filter(Boolean))].sort(slotOrder);
  $("slot-list").innerHTML = slots.map(s=>`<button type="button" class="slot-option ${state.slots.has(s)?"active":""}" data-slot="${s}" aria-pressed="${state.slots.has(s)}">${s}</button>`).join("");
  const types = uniqueValues(courses,"course_type");
  $("type-list").innerHTML = types.map(t=>`<label class="check-item"><input type="checkbox" data-type="${escapeHtml(t)}" ${state.types.has(t)?"checked":""}><span>${escapeHtml(t)}</span></label>`).join("");
  updateFilterCounts();
}
function updateFilterCounts() {
  $("dept-count").textContent = `${state.departments.size} selected`;
  $("slot-count").textContent = state.slots.size ? `${state.slots.size} selected` : "All slots";
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function filteredCourses() {
  const q = state.search.trim().toLowerCase();
  return allCourses().filter(c => {
    if (state.departments.size && !state.departments.has(c.department)) return false;
    if (state.slots.size && !state.slots.has(slotCode(c.slot))) return false;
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
  $("result-summary").textContent = `${rows.length} of ${allCourses().length} course entries`;
  $("showing-count").textContent = `Showing ${rows.length} entries`;
  $("course-rows").innerHTML = rows.slice(0,500).map(c => {
    const slot=slotCode(c.slot), meetings=parseMeetings(c.slot);
    return `<tr>
      <td><div class="course-code">${escapeHtml(c.code||"—")}</div><div class="course-name">${escapeHtml(c.name||"Untitled course")}</div><div class="instructor">${escapeHtml(c.instructor||"Instructor not listed")}</div></td>
      <td><div class="dept-name">${escapeHtml(c.department)}</div></td>
      <td><span class="type-pill">${escapeHtml(c.course_type||"Unspecified")}</span><div class="instructor">${escapeHtml(c.type||"")}</div></td>
      <td>${slot?`<span class="slot-pill">${escapeHtml(slot)}</span>`:""}${meetings.length?meetings.map(m=>`<div class="meeting">${escapeHtml(m)}</div>`).join(""):`<span class="no-slot">${c.slot?"Timing details unavailable":"No slot assigned"}</span>`}</td>
      <td>${c.link?`<a class="open-link" href="${escapeHtml(c.link)}" target="_blank" rel="noopener noreferrer" title="Open course details" aria-label="Open ${escapeHtml(c.code)} details">↗</a>`:""}</td>
    </tr>`;
  }).join("");
  $("empty-state").hidden = rows.length !== 0;
  $("course-rows").parentElement.hidden = rows.length === 0;
  $("active-filters").innerHTML = [
    ...[...state.departments].map(x=>`<span class="filter-chip">${escapeHtml(x)}</span>`),
    ...[...state.slots].map(x=>`<span class="filter-chip">Slot ${escapeHtml(x)}</span>`),
    ...[...state.types].map(x=>`<span class="filter-chip">${escapeHtml(x)}</span>`)
  ].join("");
}
function renderStats() {
  $("total-stat").textContent=allCourses().length.toLocaleString("en-IN");
  $("dept-stat").textContent=Object.keys(state.data).length;
  $("slot-stat").textContent=new Set(allCourses().map(c=>slotCode(c.slot)).filter(Boolean)).size;
}
function render() { updateFilterCounts(); renderResults(); }
function reset() {
  state.departments.clear(); state.slots.clear(); state.types.clear(); state.search="";
  $("course-search").value=""; renderFilters(); render();
}
async function loadData() {
  $("error-state").hidden=true;
  $("course-rows").parentElement.hidden=false;
  $("result-summary").textContent="Loading catalogue…";
  try {
    const response=await fetch("./all_courses.json",{cache:"no-store"});
    if(!response.ok) throw new Error(`HTTP ${response.status} while fetching all_courses.json`);
    const json=await response.json();
    if(!json || Array.isArray(json) || typeof json!=="object") throw new Error("The JSON should be an object whose keys are department names.");
    state.data=json;
    renderFilters(); renderStats(); render();
  } catch(err) {
    $("course-rows").parentElement.hidden=true; $("empty-state").hidden=true;
    $("error-state").hidden=false; $("error-message").textContent=`${err.message}. Keep all_courses.json in the same folder as index.html and open the site through a web server (GitHub Pages works).`;
  }
}
$("department-list").addEventListener("change",e=>{const d=e.target.dataset.department;if(!d)return;e.target.checked?state.departments.add(d):state.departments.delete(d);render();});
$("slot-list").addEventListener("click",e=>{const s=e.target.dataset.slot;if(!s)return;state.slots.has(s)?state.slots.delete(s):state.slots.add(s);renderFilters();render();});
$("type-list").addEventListener("change",e=>{const t=e.target.dataset.type;if(!t)return;e.target.checked?state.types.add(t):state.types.delete(t);render();});
$("course-search").addEventListener("input",e=>{state.search=e.target.value;renderResults();});
$("dept-search").addEventListener("input",e=>{const q=e.target.value.toLowerCase();document.querySelectorAll("#department-list .check-item").forEach(el=>el.hidden=!el.dataset.dept.includes(q));});
$("select-depts").addEventListener("click",()=>{state.departments=new Set(Object.keys(state.data));renderFilters();render();});
$("clear-depts").addEventListener("click",()=>{state.departments.clear();renderFilters();render();});
$("sort-select").addEventListener("change",e=>{state.sort=e.target.value;renderResults();});
$("reset-btn").addEventListener("click",reset); $("empty-reset").addEventListener("click",reset);
$("retry-btn").addEventListener("click",loadData);
loadData();
