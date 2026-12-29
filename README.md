# Columbia Heights Neighborhood Profile

Who lives in Columbia Heights, what they earn, what it costs to live here, and what has changed. Static files for GitHub Pages.

- **Figures:** `scripts/refresh.js` saves `data/profile.json`. The "Census figures" action runs it every day and adds anything newer than what is saved:
  - the neighborhood, Ward 1 and DC, from the five-year American Community Survey (data.census.gov, margins of error included)
  - DC and its Central area, from the one-year survey, beside the year before
  - DC's population each July 1 and what changed, from the Population Estimates Program (www2.census.gov)
  - yearly prices for inflation (Bureau of Labor Statistics)
- Each part is kept on its own. If a source is down or a figure looks wrong, the saved one stays and the next day's run tries again. After two weeks without a clean run, the action fails and GitHub emails the owner.
- To read everything again, run the action by hand and tick "Read everything again."
- Without the saved file, the page adds up what it can from Open Data DC in the visitor's browser.
- **What is measured:** `js/config.js`. Fields are found by the Census Bureau's wording, not by code number.
- **Page:** `index.html`, `js/app.js`, `css/app.css`.

## Kept by hand
- `next` in `js/config.js`: the date of the next neighborhood survey release. The page stops mentioning it once the date passes.
- After the 2030 Census, tracts and the Central area will be redrawn, so `places`, `blocks` and the block shares will need a new look.

## How the neighborhood is added up
A tract counts in proportion to the people (or occupied homes) that the 2020 Census found in the blocks inside ANC 1A. The 2015–2019 tables use 2010 tracts and 2010 blocks. Counts for 2010 and 2020 come from the blocks themselves.
A measure the Census Bureau withholds for any tract here is left out, never counted as zero.
On December 29, 2026, all 171 saved figures matched Open Data DC's copy of the same tables.
