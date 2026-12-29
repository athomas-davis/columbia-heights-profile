# Columbia Heights Neighborhood Profile

Who lives in Columbia Heights, what they earn, what it costs to live here, and what has changed. Static files for GitHub Pages.

- **Figures:** `scripts/refresh.js` adds them up from Open Data DC and saves `data/profile.json`. The "Census figures" action runs it on the 5th of each month, and saves only when something is new. Without that file, the page adds them up in the visitor's browser.
- **What is measured:** `js/config.js`. Fields are found by the Census Bureau's wording, not by code number.
- **Page:** `index.html`, `js/app.js`, `css/app.css`.

## Once a year, when DC posts new survey years
1. The action prints a warning that margins of error are missing.
2. Work them out from data.census.gov (DP02 to DP05 for each tract) and add a set to `margins` in `js/config.js`. Until then the page shows no margins.
3. Add the new year to `cpi` in the same file.

## How the neighborhood is added up
A tract counts in proportion to the people (or occupied homes) that the 2020 Census found in the blocks inside ANC 1A. The 2015–2019 tables use 2010 tracts and 2010 blocks. Counts for 2010 and 2020 come from the blocks themselves.
On December 28, 2026, 40 or so measures matched figures worked out separately from data.census.gov.
