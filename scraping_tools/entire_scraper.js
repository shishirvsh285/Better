
(async () => {
    // 1. Extract departments
    // Find the ASC frame that holds the department list instead of assuming
    // it is always window.frames[2]. Falls back to the top page itself.
    const allDocs = [document];
    for (let f = 0; f < window.frames.length; f++) {
        try { allDocs.push(window.frames[f].document); } catch (e) { /* cross-origin frame */ }
    }
    const doc = allDocs.find(d =>
        [...d.querySelectorAll('.table tr')].some(tr => tr.querySelectorAll('td').length === 3 && tr.querySelector('td a'))
    );
    if (!doc) {
        console.error('Department table not found. Open the ASC "Running courses" page first.');
        return;
    }
    const rows = doc.querySelectorAll('.table tr');

    const departments = [];

    rows.forEach(tr => {
        const tds = tr.querySelectorAll('td');

        if (tds.length !== 3) return;

        const link = tds[0].querySelector('a');
        if (!link) return;

        departments.push({
            name: tds[1].innerText.trim(),
            href: link.href,
            count: tds[2].innerText.trim()
        });
    });

    console.log(`Found ${departments.length} departments.`);

    // 2. Helper to download JSON
    function downloadJSON(data, filename) {
        const blob = new Blob(
            [JSON.stringify(data, null, 2)],
            { type: 'application/json' }
        );

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');

        a.href = url;
        a.download = filename;
        a.click();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // 3. Scrape courses department by department
    const allCourses = {};

    for (let i = 0; i < departments.length; i++) {
        const dept = departments[i];

        try {
            console.log(`Scraping ${dept.name} (${i + 1}/${departments.length})`);

            // Fetch department page using your logged-in session
            const response = await fetch(dept.href, {
                credentials: 'same-origin'
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const html = await response.text();
            const parsedDoc = new DOMParser().parseFromString(
                html,
                'text/html'
            );

            // Same table and column structure as course_scraper.js
            const courseRows = parsedDoc
                .querySelectorAll('table')[1]
                ?.querySelectorAll('tbody tr');

            if (!courseRows) {
                throw new Error('Course table not found');
            }

            const courses = [];

            courseRows.forEach(tr => {
                const tds = tr.querySelectorAll('td');

                if (tds.length !== 13) return;

                const link = tds[2].querySelector('a');
                if (!link) return;

                courses.push({
                    serial_no: tds[0].innerText.trim(),
                    type: tds[1].innerText.trim(),
                    code: link.innerText.trim(),
                    link: link.href,
                    name: tds[3].innerText.trim(),
                    course_type: tds[4].innerText.trim(),
                    instructor: tds[6].innerText.trim(),
                    slot: tds[8].innerText.trim()
                });
            });

            allCourses[dept.name] = courses;

            // 4. Download individual department JSON
            const filename = dept.name
                .replace(/[^a-z0-9]+/gi, '_')
                .replace(/^_|_$/g, '')
                .toLowerCase();

            downloadJSON(courses, `${filename}.json`);

            console.log(`  Found ${courses.length} rows.`);

            // Small delay between downloads/requests
            await new Promise(resolve => setTimeout(resolve, 500));

        } catch (error) {
            console.error(`Failed: ${dept.name}`, error);
        }
    }

    // 5. Download a combined JSON as well
    downloadJSON(allCourses, 'all_courses.json');

    console.log('Scraping complete!');
    console.log('Results:', allCourses);

})();
