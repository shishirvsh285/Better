# Course Explorer

A zero-build static course catalogue for GitHub Pages. It loads `all_courses.json` at runtime; the JSON is not embedded in the HTML or JavaScript.

## Files

- `index.html` — page structure
- `styles.css` — responsive styling
- `app.js` — loading, filtering, searching, and rendering
- `all_courses.json` — your course data

## Run locally

Browsers block `fetch()` from `file://` URLs. Start a local web server in this folder instead:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Publish with GitHub Pages

1. Create a GitHub repository.
2. Upload all four files (`index.html`, `styles.css`, `app.js`, `all_courses.json`) to the repository root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select your branch (usually `main`) and folder `/ (root)`, then save.
6. Wait for GitHub Pages to publish the site.

Keep the JSON filename exactly `all_courses.json` and in the same directory as `index.html`. If you put the site in a subfolder, keep the four files together there.

## Updating the catalogue

Replace `all_courses.json` with the new JSON file and push the change. The page fetches it when loaded. The fetch uses `cache: "no-store"` to reduce stale data during updates.

## Notes

- Department filters are multi-select. With no department selected, all departments are included.
- Slot filters are multi-select. With no slot selected, all slots (including courses without a slot) are included.
- Selecting a slot hides courses without a slot.
- Search checks course code, name, instructor, department, course type, and the raw slot string.
- Repeated entries are retained, since the same course code may have distinct timetable/tutorial records.
