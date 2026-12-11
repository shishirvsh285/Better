// Builds grading_stats.json from ResoBin.
//
// How to use:
// 1. Log in to https://resobin.gymkhana.iitb.ac.in in your browser.
// 2. Open the browser console on any ResoBin page.
// 3. Paste this whole file and press Enter.
// 4. When it finishes, it downloads grading_stats.json. Replace the one in the repo root with it.
//
// It reads the course codes from all_courses.json in the repo, asks ResoBin for each
// course's grading stats, and keeps only the semesters listed in SEMESTERS below.
// Year and semester numbers are exactly the ones ResoBin shows in its "Gradings" tab.

(async () => {
    const COURSES_URL = 'https://raw.githubusercontent.com/shishirvsh285/Better/main/all_courses.json';
    const SEMESTERS = [
        { year: 2025, semester: 2 },
        { year: 2024, semester: 2 },
        { year: 2023, semester: 2 },
    ];
    const PARALLEL = 6;

    const catalogue = await fetch(COURSES_URL).then(r => r.json());
    const codes = [...new Set(
        Object.values(catalogue).flat()
            .map(c => String(c.code || '').replace(/\s+/g, '').toUpperCase())
            .filter(Boolean)
    )];
    console.log(`Fetching grading stats for ${codes.length} course codes…`);

    const wanted = new Set(SEMESTERS.map(s => `${s.year}-${s.semester}`));
    const courses = {};
    const failed = [];
    let next = 0, done = 0;

    async function worker() {
        while (next < codes.length) {
            const code = codes[next++];
            for (let attempt = 0; attempt < 3; attempt++) {
                try {
                    const r = await fetch(`/api/courses/${encodeURIComponent(code)}/grading-stats-nested`, { credentials: 'include' });
                    if (r.status === 404) break;
                    if (!r.ok) throw new Error(`HTTP ${r.status}`);
                    const rows = await r.json();
                    for (const row of rows) {
                        if (!wanted.has(`${row.year}-${row.semester}`)) continue;
                        const divisions = {};
                        for (const [name, g] of Object.entries(row.grading_data || {})) {
                            const grades = {};
                            for (const [k, v] of Object.entries(g)) if (k !== 'Total' && v) grades[k] = v;
                            const sum = Object.values(grades).reduce((a, b) => a + b, 0);
                            divisions[name] = { grades, total: g.Total ?? sum };
                        }
                        (courses[code] ||= {})[row.year] = { students: row.total_students, divisions };
                    }
                    break;
                } catch (err) {
                    if (attempt === 2) failed.push(code);
                    else await new Promise(res => setTimeout(res, 800));
                }
            }
            if (++done % 100 === 0) console.log(`  ${done}/${codes.length}`);
        }
    }
    await Promise.all(Array.from({ length: PARALLEL }, worker));

    const out = {
        source: 'ResoBin (resobin.gymkhana.iitb.ac.in), /api/courses/<code>/grading-stats-nested',
        fetched: new Date().toISOString().slice(0, 10),
        semesters: SEMESTERS,
        note: "Year and semester labels are exactly as ResoBin shows them. A course missing from 'courses', or a year missing under a course, means ResoBin has no grading data for it.",
        courses,
    };
    const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'grading_stats.json';
    a.click();
    console.log(`Done. ${Object.keys(courses).length} courses have data.` + (failed.length ? ` Failed: ${failed.join(', ')}` : ''));
})();
