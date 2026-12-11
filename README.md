# ASC Courses

A zero-build static course catalogue for GitHub Pages. It loads `all_courses.json` and `grading_stats.json` at runtime. Neither file is embedded in the HTML or JavaScript.

Click any course to open its details panel. The tabs at the top of the panel switch between semesters of past grading, taken from ResoBin.

## Files

- `index.html`: page structure
- `styles.css`: responsive styling
- `app.js`: loading, filtering, searching, rendering and the course panel
- `all_courses.json`: this semester's course list, scraped from ASC
- `grading_stats.json`: past grade distributions, scraped from ResoBin
- `scraping_tools/`: browser-console scripts that rebuild the two JSON files

## Run locally

Browsers block `fetch()` from `file://` URLs. Start a local web server in this folder instead:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Publish with GitHub Pages

1. Open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select your branch (usually `main`) and folder `/ (root)`, then save.

Keep `index.html`, `styles.css`, `app.js`, `all_courses.json` and `grading_stats.json` together in the same folder.

## Updating the course list

1. Log in to ASC and open the running courses page.
2. Paste `scraping_tools/common_full_scraper.js` into the browser console. It downloads `all_courses.json`. (`entire_scraper.js` does the same and also downloads one file per department.)
3. Replace `all_courses.json` in the repo and push.

## Updating the grading stats

1. Log in to ResoBin and open the browser console on any ResoBin page.
2. Paste `scraping_tools/grading_stats_scraper.js`. It reads the course codes from `all_courses.json` on GitHub, so push the course list first.
3. Replace `grading_stats.json` in the repo and push.

To change which semesters are shown, edit `SEMESTERS` at the top of that script. The panel builds its tabs from the list saved in the file. Year and semester numbers are the ones ResoBin uses in its own Gradings tab.

## Notes

- Department, slot and course-type filters are multi-select. With nothing selected, everything is included.
- Selecting a slot hides courses without a slot.
- "Entry kind" lets you hide tutorial rows, which ASC lists separately from the lecture rows.
- Search checks course code, name, instructors, department, course type and the raw slot string.
- Results load 200 at a time. Use "Show more" at the bottom for the rest.
- Repeated entries are kept, since the same course code can have separate lecture and tutorial rows.
- The average grade point counts letter grades only (AP and AA = 10 down to DD = 4, FF and FR = 0). Non-letter grades such as PP or AU are shown in grey and left out of the average.
- If a semester has no data on ResoBin, its tab says "no data". This usually means the course didn't run that semester, or the grades aren't up yet.
- A link such as `/#course=PH223` opens that course's panel directly.
